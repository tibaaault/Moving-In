// Fonction serveur des notifications de Moving In.
//
// Actions (POST, corps JSON) :
//   { action: 'cle' }                                   → clé publique VAPID
//   { action: 'envoyer', foyer_id, titre, texte, lien } → prévient l'autre membre
//   { action: 'test', foyer_id }                        → notification d'essai à soi
//   { action: 'rappels' }                               → rappels de visite (pg_cron)
//
// L'utilisateur est authentifié par son jeton Supabase (en-tête Authorization),
// et doit être membre du foyer visé. Les rappels, appelés chaque heure par
// pg_cron, le sont par un jeton gardé dans Vault (en-tête X-Rappels).
// Les abonnements et les clés VAPID sont lus avec la clé service : ils ne
// sont jamais exposés aux navigateurs.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { type Abonnement, type ClesVapid, envoyer, genererClesVapid } from './webpush.ts'

const ORIGINES = ['https://tibaaault.github.io', 'http://localhost:5173', 'http://localhost:4173', 'http://localhost:4175']
const SUJET = 'https://tibaaault.github.io/Moving-In/'

function cors(req: Request): Record<string, string> {
  const origine = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGINES.includes(origine) ? origine : ORIGINES[0],
    // On reprend les en-têtes demandés : supabase-js en ajoute selon sa version.
    'Access-Control-Allow-Headers':
      req.headers.get('Access-Control-Request-Headers') ?? 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function cleService(): string {
  const v = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (v) return v
  // Projets passés aux nouvelles clés : SUPABASE_SECRET_KEYS = {"default": "sb_secret_..."}
  try {
    const cles = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>
    return cles.default ?? Object.values(cles)[0] ?? ''
  } catch {
    return ''
  }
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, cleService(), {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function clesVapid(): Promise<ClesVapid> {
  const lu = await admin.from('appart_vapid').select('publique, privee').eq('id', 1).maybeSingle()
  if (lu.data) return lu.data as ClesVapid
  // Première utilisation : on crée la paire de clés une fois pour toutes.
  const nouvelles = await genererClesVapid()
  await admin.from('appart_vapid').upsert({ id: 1, ...nouvelles }, { onConflict: 'id', ignoreDuplicates: true })
  const relu = await admin.from('appart_vapid').select('publique, privee').eq('id', 1).single()
  if (relu.error) throw new Error(relu.error.message)
  return relu.data as ClesVapid
}

function texte(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

/** Seuls les liens internes à l'application sont acceptés. */
function lienSur(v: unknown): string {
  if (typeof v !== 'string') return './'
  return /^\.\/(\?annonce=[0-9a-f-]{36})?$/.test(v) ? v : './'
}

async function prevenir(userIds: string[], foyerId: string, message: object): Promise<number> {
  if (!userIds.length) return 0
  const { data } = await admin
    .from('appart_abonnements')
    .select('endpoint, p256dh, auth')
    .eq('foyer_id', foyerId)
    .in('user_id', userIds)
  const abonnes = (data ?? []) as Abonnement[]
  if (!abonnes.length) return 0
  const cles = await clesVapid()
  const corps = JSON.stringify(message)
  let ok = 0
  await Promise.all(
    abonnes.map(async (a) => {
      try {
        const statut = await envoyer(a, corps, cles, SUJET)
        if (statut === 404 || statut === 410) await admin.from('appart_abonnements').delete().eq('endpoint', a.endpoint)
        else if (statut < 300) ok++
        else console.error('push', statut, new URL(a.endpoint).host)
      } catch (e) {
        console.error('push', (e as Error).message)
      }
    }),
  )
  return ok
}

/** Comparaison sans fuite de durée. */
function egal(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

const PARIS = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Jour (AAAA-MM-JJ), heure et « 14 h 30 » à Paris. */
function aParis(d: Date): { jour: string; heure: number; hm: string } {
  const p = Object.fromEntries(PARIS.formatToParts(d).map((x) => [x.type, x.value]))
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), hm: p.minute === '00' ? `${Number(p.hour)} h` : `${Number(p.hour)} h ${p.minute}` }
}

function lendemain(jour: string): string {
  const d = new Date(`${jour}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/**
 * Un rappel par visite, aux deux membres : la veille à partir de 19 h, ou le
 * jour même (au moins 30 min avant) si la visite a été prévue trop tard pour
 * la veille. Rien la nuit (22 h – 8 h).
 */
async function rappels(maintenant = new Date()): Promise<{ visites: number; envoyes: number }> {
  const ici = aParis(maintenant)
  if (ici.heure < 8 || ici.heure >= 22) return { visites: 0, envoyes: 0 }
  const demain = lendemain(ici.jour)
  const { data, error } = await admin
    .from('appart_annonces')
    .select('id, foyer_id, titre, adresse, ville, contact, visite_le')
    .in('statut', ['contacte', 'visite_prevue'])
    .gt('visite_le', new Date(maintenant.getTime() + 30 * 60 * 1000).toISOString())
    .lt('visite_le', new Date(maintenant.getTime() + 48 * 3600 * 1000).toISOString())
  if (error) throw new Error(error.message)
  let visites = 0
  let envoyes = 0
  for (const a of data ?? []) {
    const v = aParis(new Date(a.visite_le))
    const quand = v.jour === ici.jour ? 'aujourd’hui' : v.jour === demain && ici.heure >= 19 ? 'demain' : null
    if (!quand) continue
    // On réserve le rappel avant d'envoyer : deux appels rapprochés n'en
    // enverront qu'un. Une visite déplacée aura droit à un nouveau rappel.
    const pris = await admin.from('appart_rappels').insert({ annonce_id: a.id, visite_le: a.visite_le })
    if (pris.error) {
      if (pris.error.code !== '23505') console.error('rappel', pris.error.message)
      continue
    }
    visites++
    const { data: membres } = await admin.from('appart_membres').select('user_id').eq('foyer_id', a.foyer_id)
    const lieu = [a.adresse, a.ville].filter(Boolean).join(', ')
    envoyes += await prevenir(
      (membres ?? []).map((m: { user_id: string }) => m.user_id),
      a.foyer_id,
      {
        titre: `Visite ${quand} à ${v.hm}`,
        texte: [a.titre, lieu, a.contact].filter(Boolean).join(' · ').slice(0, 200),
        lien: `./?annonce=${a.id}`,
        tag: `rappel-${a.id}`,
      },
    )
  }
  return { visites, envoyes }
}

Deno.serve(async (req) => {
  const entetes = { ...cors(req), 'Content-Type': 'application/json' }
  const repondre = (corps: object, status = 200) => new Response(JSON.stringify(corps), { status, headers: entetes })
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== 'POST') return repondre({ erreur: 'POST attendu' }, 405)

  let corps: Record<string, unknown>
  try {
    corps = await req.json()
  } catch {
    return repondre({ erreur: 'JSON invalide' }, 400)
  }

  if (corps.action === 'rappels') {
    const { data: attendu } = await admin.rpc('appart_jeton_rappels')
    if (typeof attendu !== 'string' || !egal(req.headers.get('X-Rappels') ?? '', attendu)) return repondre({ erreur: 'Refusé' }, 403)
    try {
      return repondre(await rappels())
    } catch (e) {
      console.error(e)
      return repondre({ erreur: 'Erreur du serveur' }, 500)
    }
  }

  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: u } = await admin.auth.getUser(jeton)
  const user = u?.user
  if (!user) return repondre({ erreur: 'Connexion requise' }, 401)

  try {
    if (corps.action === 'cle') return repondre({ cle: (await clesVapid()).publique })

    const foyerId = texte(corps.foyer_id, 36)
    const { data: membres } = await admin.from('appart_membres').select('user_id').eq('foyer_id', foyerId)
    const ids = (membres ?? []).map((m: { user_id: string }) => m.user_id)
    if (!ids.includes(user.id)) return repondre({ erreur: 'Pas membre de ce foyer' }, 403)

    if (corps.action === 'test') {
      const n = await prevenir([user.id], foyerId, {
        titre: 'Notifications activées',
        texte: 'Vous serez prévenu ici des nouvelles annonces et des visites.',
        lien: './',
        tag: 'test',
      })
      return repondre({ envoyes: n })
    }

    if (corps.action === 'envoyer') {
      const titre = texte(corps.titre, 80)
      if (!titre) return repondre({ erreur: 'Titre manquant' }, 400)
      const n = await prevenir(
        ids.filter((id: string) => id !== user.id),
        foyerId,
        { titre, texte: texte(corps.texte, 200), lien: lienSur(corps.lien), tag: texte(corps.tag, 60) || undefined },
      )
      return repondre({ envoyes: n })
    }

    return repondre({ erreur: 'Action inconnue' }, 400)
  } catch (e) {
    console.error(e)
    return repondre({ erreur: 'Erreur du serveur' }, 500)
  }
})
