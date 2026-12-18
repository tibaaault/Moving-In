// Idées déco : Claude regarde un tableau Pinterest (ou des captures d'écran)
// et en tire un style, une palette et des idées pour le plan 3D.
//
// Actions (POST, corps JSON) :
//   { action: 'etat', foyer_id }                       → clé présente ? analyses restantes aujourd'hui
//   { action: 'analyser', foyer_id, lien }              → lien de tableau, de profil ou d'épingle (pin.it compris)
//   { action: 'analyser', foyer_id, photos: [{ image, vignette }] }
//        image : JPEG en base64 (768 px environ) ; vignette : data:image/jpeg;base64 (160 px)
//
// La clé de l'API Anthropic n'existe que dans les secrets de la fonction
// (ANTHROPIC_API_KEY) : elle ne passe jamais par le navigateur. Seuls les
// membres du foyer peuvent lancer une analyse, et au plus PLAFOND par
// période de 24 h pour le foyer : chaque appel est noté dans appart_ia
// (jetons et coût), que les deux membres peuvent lire.

import Anthropic from 'npm:@anthropic-ai/sdk@1.22.0'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'
import { CONSIGNE, cout, demande, type EpingleGardee, nettoyer, SCHEMA } from './analyse.ts'
import {
  adressePage,
  adresseRss,
  type CiblePinterest,
  type Epingle,
  estImagePinterest,
  estPinIt,
  estPinterest,
  imageEpingle,
  imagesDeLaPage,
  lireLienPinterest,
  lireRss,
} from './pinterest.ts'

const ORIGINES = ['https://tibaaault.github.io', 'http://localhost:5173', 'http://localhost:4173', 'http://localhost:4175']
const MODELE = 'claude-opus-5-5'
/** Analyses par foyer et par 24 h. */
const PLAFOND = 10
const MAX_EPINGLES = 12
const MAX_PHOTOS = 8
const AGENT = 'Mozilla/5.0 (compatible; MovingIn/1.0; +https://tibaaault.github.io/Moving-In/)'

function cors(req: Request): Record<string, string> {
  const origine = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGINES.includes(origine) ? origine : ORIGINES[0],
    'Access-Control-Allow-Headers':
      req.headers.get('Access-Control-Request-Headers') ?? 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function cleService(): string {
  const v = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (v) return v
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

/** Une erreur à montrer telle quelle, avec un code pour l'application. */
class Refus extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code = 'refus',
  ) {
    super(message)
  }
}

// --- Pinterest ---------------------------------------------------------------

async function lire(url: string, ms = 10000): Promise<Response> {
  return await fetch(url, { headers: { 'User-Agent': AGENT, 'Accept-Language': 'fr-FR,fr;q=0.9' }, signal: AbortSignal.timeout(ms) })
}

/** Suit les redirections d'un lien court sans quitter Pinterest. */
async function deplier(url: string): Promise<string> {
  let u = url
  for (let i = 0; i < 5; i++) {
    const r = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(8000) })
    await r.body?.cancel()
    const loc = r.headers.get('location')
    if (r.status < 300 || r.status >= 400 || !loc) return u
    const suivant = new URL(loc, u)
    if (suivant.protocol !== 'https:' || !(estPinterest(suivant.hostname) || estPinIt(suivant.hostname)))
      throw new Refus('Ce lien court ne mène pas à Pinterest.')
    u = suivant.href
  }
  return u
}

async function epinglesDe(cible: Exclude<CiblePinterest, { type: 'court' }>): Promise<Epingle[]> {
  if (cible.type === 'epingle') {
    const r = await lire(adressePage(cible))
    if (!r.ok) throw new Refus('Épingle introuvable : est-elle publique ?', 404, 'introuvable')
    const e = imageEpingle(await r.text())
    if (!e) throw new Refus('Pas d’image trouvée sur cette épingle.', 404, 'introuvable')
    return [e]
  }
  const rss = await lire(adresseRss(cible))
  if (rss.ok) {
    const e = lireRss(await rss.text(), MAX_EPINGLES)
    if (e.length) return e
  } else await rss.body?.cancel()
  // Pas de flux (tableau d'une section, flux vide) : les images de la page.
  const page = await lire(adressePage(cible))
  if (!page.ok) {
    await page.body?.cancel()
    throw new Refus(
      cible.type === 'tableau' ? 'Tableau introuvable : vérifiez qu’il est public (un tableau secret ne se lit pas).' : 'Profil introuvable.',
      404,
      'introuvable',
    )
  }
  const e = imagesDeLaPage(await page.text(), MAX_EPINGLES)
  if (!e.length) throw new Refus('Aucune épingle lisible sur ce tableau.', 404, 'introuvable')
  return e
}

const TYPES_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
type TypeImage = (typeof TYPES_IMAGE)[number]

/** Une image d'épingle en base64 (la grande, sinon la petite). */
async function telecharger(e: Epingle): Promise<{ data: string; type: TypeImage } | null> {
  for (const url of [e.image, e.vignette]) {
    if (!estImagePinterest(url)) continue
    try {
      const r = await lire(url, 8000)
      if (!r.ok) {
        await r.body?.cancel()
        continue
      }
      const octets = new Uint8Array(await r.arrayBuffer())
      if (!octets.length || octets.length > 3_000_000) continue
      const entete = (r.headers.get('content-type') ?? '').split(';')[0].trim() as TypeImage
      const type = TYPES_IMAGE.includes(entete) ? entete : url.endsWith('.png') ? 'image/png' : url.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
      return { data: encodeBase64(octets), type }
    } catch {
      // Image suivante.
    }
  }
  return null
}

// --- Photos envoyées depuis le téléphone ---------------------------------------

function photosRecues(v: unknown): { images: { data: string; type: TypeImage }[]; gardees: EpingleGardee[] } {
  if (!Array.isArray(v) || !v.length) throw new Refus('Aucune photo reçue.')
  if (v.length > MAX_PHOTOS) throw new Refus(`${MAX_PHOTOS} captures au plus.`)
  const images: { data: string; type: TypeImage }[] = []
  const gardees: EpingleGardee[] = []
  for (const p of v) {
    const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>
    const data = typeof o.image === 'string' ? o.image : ''
    const vignette = typeof o.vignette === 'string' ? o.vignette : ''
    if (!/^[A-Za-z0-9+/]+=*$/.test(data) || data.length > 1_500_000) throw new Refus('Photo illisible ou trop lourde.')
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(vignette) || vignette.length > 40_000) throw new Refus('Vignette illisible.')
    images.push({ data, type: 'image/jpeg' })
    gardees.push({ vignette, lien: null, titre: '' })
  }
  return { images, gardees }
}

// --- Analyse -----------------------------------------------------------------

async function analyser(
  cle: string,
  images: { data: string; type: TypeImage }[],
  titres: string[],
  achats: string[],
): Promise<{ analyse: unknown; modele: string; entree: number; sortie: number }> {
  // Supabase coupe une fonction au bout de 150 s : on laisse la place à la lecture de Pinterest.
  const client = new Anthropic({ apiKey: cle, timeout: 120_000, maxRetries: 0 })
  const contenu: Anthropic.Beta.BetaContentBlockParam[] = []
  images.forEach((img, i) => {
    const titre = titres[i] ? ` : ${titres[i]}` : ''
    contenu.push({ type: 'text', text: `Épingle ${i + 1}${titre}` })
    contenu.push({ type: 'image', source: { type: 'base64', media_type: img.type, data: img.data } })
  })
  contenu.push({ type: 'text', text: demande(achats) })
  const r = await client.beta.messages.create({
    model: MODELE,
    max_tokens: 16000,
    // Si un filtre de sécurité refuse à tort, l'API reprend la demande avec un autre modèle.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: CONSIGNE,
    messages: [{ role: 'user', content: contenu }],
  })
  const u = r.usage
  const entree = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)
  const sortie = u.output_tokens ?? 0
  if (r.stop_reason === 'refusal') throw Object.assign(new Refus('Claude n’a pas voulu analyser ces images.', 422, 'refus_modele'), { entree, sortie, modele: r.model })
  if (r.stop_reason === 'max_tokens') throw Object.assign(new Refus('La réponse a été coupée : réessayez avec moins d’épingles.', 502, 'coupe'), { entree, sortie, modele: r.model })
  // Après un passage de relais, seul le texte du dernier modèle compte.
  const dernier = r.content.map((b) => b.type).lastIndexOf('fallback')
  const json = r.content
    .slice(dernier + 1)
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('')
  let analyse: unknown
  try {
    analyse = JSON.parse(json)
  } catch {
    throw Object.assign(new Refus('Réponse illisible, réessayez.', 502, 'illisible'), { entree, sortie, modele: r.model })
  }
  return { analyse, modele: r.model, entree, sortie }
}

// --- Serveur -------------------------------------------------------------------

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

  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: u } = await admin.auth.getUser(jeton)
  const user = u?.user
  if (!user) return repondre({ erreur: 'Connexion requise' }, 401)
  const foyerId = typeof corps.foyer_id === 'string' && /^[0-9a-f-]{36}$/.test(corps.foyer_id) ? corps.foyer_id : null
  if (!foyerId) return repondre({ erreur: 'Foyer inconnu' }, 400)
  const membre = await admin.from('appart_membres').select('user_id').eq('foyer_id', foyerId).eq('user_id', user.id).maybeSingle()
  if (!membre.data) return repondre({ erreur: 'Réservé aux membres du foyer' }, 403)

  const cle = Deno.env.get('ANTHROPIC_API_KEY') ?? ''
  const depuis = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const compte = await admin.from('appart_ia').select('id', { count: 'exact', head: true }).eq('foyer_id', foyerId).gt('created_at', depuis)
  const restant = Math.max(0, PLAFOND - (compte.count ?? 0))

  if (corps.action === 'etat') return repondre({ cle: cle.length > 0, restant, plafond: PLAFOND, modele: MODELE })
  if (corps.action !== 'analyser') return repondre({ erreur: 'Action inconnue' }, 400)
  if (!cle) return repondre({ erreur: 'La clé de l’API Claude n’est pas encore ajoutée.', code: 'cle_absente' }, 503)
  if (restant <= 0) return repondre({ erreur: `Plafond atteint : ${PLAFOND} analyses par 24 h pour le foyer. Réessayez demain.`, code: 'plafond' }, 429)

  let reservation: number | null = null
  try {
    // 1. Les images : épingles d'un lien Pinterest, ou captures envoyées.
    let images: { data: string; type: TypeImage }[] = []
    let gardees: EpingleGardee[] = []
    let titres: string[] = []
    let source: string | null = null
    if (typeof corps.lien === 'string' && corps.lien.trim()) {
      let cible = lireLienPinterest(corps.lien.slice(0, 600))
      if (!cible) throw new Refus('Ce n’est pas un lien de tableau Pinterest.')
      if (cible.type === 'court') {
        cible = lireLienPinterest(await deplier(cible.url))
        if (!cible || cible.type === 'court') throw new Refus('Ce lien court ne mène pas à un tableau.')
      }
      source = adressePage(cible)
      const epingles = await epinglesDe(cible)
      const lues = await Promise.all(epingles.map(telecharger))
      epingles.forEach((e, i) => {
        const img = lues[i]
        if (!img) return
        images.push(img)
        gardees.push({ vignette: e.vignette, lien: e.lien, titre: e.titre })
        titres.push(e.titre)
      })
      if (!images.length) throw new Refus('Les images du tableau n’ont pas pu être lues.', 502, 'images')
    } else {
      ;({ images, gardees } = photosRecues(corps.photos))
      titres = images.map(() => '')
    }

    // 2. Ce qui est déjà dans la liste, pour ne pas le reproposer.
    const { data: achats } = await admin.from('appart_achats').select('nom').eq('foyer_id', foyerId).limit(150)
    const noms = (achats ?? []).map((a: { nom: string }) => a.nom)

    // 3. On réserve l'analyse avant l'appel : deux appels rapprochés ne dépassent pas le plafond.
    const pris = await admin.from('appart_ia').insert({ foyer_id: foyerId, user_id: user.id }).select('id').single()
    if (pris.error) throw new Error(pris.error.message)
    reservation = pris.data.id as number
    const compteApres = await admin.from('appart_ia').select('id', { count: 'exact', head: true }).eq('foyer_id', foyerId).gt('created_at', depuis)
    if ((compteApres.count ?? 0) > PLAFOND) throw new Refus(`Plafond atteint : ${PLAFOND} analyses par 24 h pour le foyer.`, 429, 'plafond')

    // 4. Claude.
    const r = await analyser(cle, images, titres, noms)
    await admin.from('appart_ia').update({ modele: r.modele, entree: r.entree, sortie: r.sortie, cout: cout(r.modele, r.entree, r.sortie) }).eq('id', reservation)
    reservation = null
    const analyse = nettoyer(r.analyse, images.length)
    if (!analyse) throw new Refus('Réponse incomplète, réessayez.', 502, 'illisible')

    // 5. Gardée pour vous deux.
    const ins = await admin
      .from('appart_inspirations')
      .insert({ foyer_id: foyerId, source, epingles: gardees, resultat: analyse, modele: r.modele, created_by: user.id })
      .select('*')
      .single()
    if (ins.error) throw new Error(ins.error.message)
    return repondre({ inspiration: ins.data, restant: Math.max(0, restant - 1) })
  } catch (e) {
    const facture = e as { entree?: number; sortie?: number; modele?: string }
    if (reservation !== null) {
      // Appel facturé (refus, réponse coupée) : on le garde avec son coût ; sinon la réservation est rendue.
      if (facture.entree) {
        await admin
          .from('appart_ia')
          .update({ modele: facture.modele, entree: facture.entree, sortie: facture.sortie ?? 0, cout: cout(facture.modele ?? MODELE, facture.entree, facture.sortie ?? 0) })
          .eq('id', reservation)
      } else await admin.from('appart_ia').delete().eq('id', reservation)
    }
    if (e instanceof Refus) return repondre({ erreur: e.message, code: e.code }, e.status)
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      return repondre({ erreur: 'La clé de l’API Claude est refusée : vérifiez-la dans les secrets Supabase.', code: 'cle_refusee' }, 502)
    if (e instanceof Anthropic.RateLimitError) return repondre({ erreur: 'Claude est très demandé : réessayez dans une minute.', code: 'occupe' }, 503)
    if (e instanceof Anthropic.BadRequestError) {
      const credit = /credit|balance|billing/i.test(e.message)
      console.error('anthropic 400', e.message)
      return repondre(
        { erreur: credit ? 'Plus de crédit sur le compte de l’API Claude.' : 'Claude a refusé la demande.', code: credit ? 'credit' : 'requete' },
        502,
      )
    }
    if (e instanceof Anthropic.APIError) {
      console.error('anthropic', e.status, e.message)
      return repondre({ erreur: 'Claude ne répond pas pour l’instant, réessayez.', code: 'indisponible' }, 502)
    }
    if (e instanceof DOMException && e.name === 'TimeoutError') return repondre({ erreur: 'Pinterest ne répond pas, réessayez.', code: 'delai' }, 504)
    console.error(e)
    return repondre({ erreur: 'Erreur du serveur' }, 500)
  }
})
