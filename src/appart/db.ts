// Accès aux données de l'outil appart.
//
// Même projet Supabase et mêmes comptes que Lang. Le client utilise la même
// clé de stockage de session : connecté à Lang sur un appareil, on l'est
// aussi ici. Les tables vivent dans le schéma « public » (préfixe appart_).

import { createClient, type User } from '@supabase/supabase-js'
import { heureLocale, instant } from './heures'
import type { Plan } from './plan'
import { photosEdl } from './edl'
import { oublierFiles, type Operation } from './attente'
import { oublierPlanEssai } from './essai'
import { oublierPhoto, oublierToutesPhotos, photoGardee } from './photosAttente'
import type { Achat, Annonce, Carton, AnnonceSaisie, Avis, Edl, Foyer, Inspiration, Lieu, Membre, Reglages } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configure = Boolean(url && key)

/**
 * L'adresse d'arrivée, lue avant que Supabase ne la nettoie : retour du lien
 * « mot de passe oublié » (…#access_token=…&type=recovery), ou lien périmé.
 */
const arrivee = typeof location === 'undefined' ? '' : `${location.hash.slice(1)}&${location.search.slice(1)}`
export const retourDeLien = {
  recuperation: /(^|&)type=recovery(&|$)/.test(arrivee),
  erreur: /(^|&)error_code=otp_expired(&|$)/.test(arrivee)
    ? 'Ce lien a expiré ou a déjà servi : redemandez-en un.'
    : /(^|&)error=/.test(arrivee)
      ? 'Ce lien ne marche pas : redemandez-en un.'
      : null,
}

export const supabase = configure
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null

function db() {
  if (!supabase) throw new Error('Supabase n’est pas configuré')
  return supabase
}

function verifie<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(traduis(r.error.message))
  return r.data
}

export function traduis(message: string): string {
  if (/Invalid login credentials/i.test(message)) return 'E-mail ou mot de passe incorrect.'
  if (/already registered/i.test(message)) return 'Un compte existe déjà avec cet e-mail : connectez-vous.'
  if (/Password should be at least/i.test(message)) return 'Le mot de passe doit faire au moins 6 caractères.'
  if (/Code inconnu/i.test(message)) return 'Ce code d’invitation n’existe pas.'
  if (/Espace complet/i.test(message)) return 'Cet espace a déjà ses deux membres.'
  if (/Failed to fetch|NetworkError/i.test(message)) return 'Pas de connexion internet.'
  if (/email rate limit/i.test(message)) return 'Trop d’e-mails envoyés pour l’instant : réessayez dans une heure.'
  if (/rate limit|security purposes|only request this after/i.test(message)) return 'Une demande vient de partir : attendez une minute avant de réessayer.'
  if (/should be different from the old/i.test(message)) return 'Choisissez un mot de passe différent de l’ancien.'
  if (/session missing|session_not_found|JWT expired/i.test(message)) return 'La session a expiré : redemandez un lien.'
  return message
}

// --- Comptes ---------------------------------------------------------------

export async function utilisateur(): Promise<User | null> {
  const { data } = await db().auth.getSession()
  return data.session?.user ?? null
}

export function surChangement(cb: (u: User | null) => void): () => void {
  const { data } = db().auth.onAuthStateChange((_e, s) => cb(s?.user ?? null))
  return () => data.subscription.unsubscribe()
}

export async function connexion(email: string, motDePasse: string) {
  const { error } = await db().auth.signInWithPassword({ email, password: motDePasse })
  if (error) throw new Error(traduis(error.message))
}

export async function inscription(email: string, motDePasse: string, prenom: string) {
  const { data, error } = await db().auth.signUp({
    email,
    password: motDePasse,
    // Le lien de confirmation ramène ici si l'adresse est autorisée côté
    // Supabase ; sinon il mène à l'adresse du site par défaut (Lang).
    options: { data: { pseudo: prenom }, emailRedirectTo: `${location.origin}${location.pathname}` },
  })
  if (error) throw new Error(traduis(error.message))
  if (!data.session)
    throw new Error('Compte créé : confirmez votre e-mail (lien reçu par mail), puis revenez ici et connectez-vous.')
}

/** Envoie par e-mail le lien pour choisir un nouveau mot de passe. */
export async function motDePasseOublie(email: string) {
  const { error } = await db().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}${location.pathname}` })
  if (error) throw new Error(traduis(error.message))
}

/** Le nouveau mot de passe du compte connecté (aussi celui de Lang). */
export async function changerMotDePasse(motDePasse: string) {
  const { error } = await db().auth.updateUser({ password: motDePasse })
  if (error) throw new Error(traduis(error.message))
}

export async function deconnexion() {
  // Les données gardées pour l'ouverture hors ligne ne doivent pas survivre
  // à la déconnexion, sur un appareil prêté par exemple.
  oublierCache()
  oublierFiles()
  oublierPlanEssai()
  await oublierToutesPhotos().catch(() => undefined)
  await db().auth.signOut()
}

// --- Foyer -----------------------------------------------------------------

export interface Donnees {
  foyer: Foyer
  membres: Membre[]
  annonces: Annonce[]
  avis: Avis[]
  achats: Achat[]
  cartons: Carton[]
  inspirations: Inspiration[]
}

export async function monFoyer(userId: string): Promise<string | null> {
  const r = await db()
    .from('appart_membres')
    .select('foyer_id, created_at')
    .eq('user_id', userId)
    .order('created_at')
    .limit(1)
  return (verifie(r) ?? [])[0]?.foyer_id ?? null
}

export async function creerFoyer(nom: string, prenom: string): Promise<string> {
  return verifie(await db().rpc('appart_creer_foyer', { p_nom: nom, p_prenom: prenom })) as string
}

export async function rejoindre(code: string, prenom: string): Promise<string> {
  return verifie(await db().rpc('appart_rejoindre', { p_code: code, p_prenom: prenom })) as string
}

export async function charger(foyerId: string): Promise<Donnees> {
  const [f, m, a, v, h, c, i] = await Promise.all([
    db().from('appart_foyers').select('id, nom, code, reglages, essai').eq('id', foyerId).single(),
    db().from('appart_membres').select('*').eq('foyer_id', foyerId).order('created_at'),
    db().from('appart_annonces').select('*').eq('foyer_id', foyerId).order('created_at', { ascending: false }),
    db().from('appart_avis').select('*').eq('foyer_id', foyerId),
    db().from('appart_achats').select('*').eq('foyer_id', foyerId).order('created_at'),
    db().from('appart_cartons').select('*').eq('foyer_id', foyerId).order('numero'),
    db().from('appart_inspirations').select('*').eq('foyer_id', foyerId).order('created_at', { ascending: false }),
  ])
  return {
    foyer: verifie(f) as Foyer,
    // Colonnes ajoutées après coup : valeurs par défaut si elles manquent.
    membres: (verifie(m) as Membre[]).map((x) => ({ ...x, situation: x.situation ?? {}, dossier: x.dossier ?? {} })),
    annonces: (verifie(a) as Annonce[]).map((x) => ({
      ...x,
      photos: Array.isArray(x.photos) ? x.photos : [],
      edl: x.edl ?? {},
      plan: x.plan ?? {},
      visite_le: heureLocale(x.visite_le),
    })),
    avis: verifie(v) as Avis[],
    // Si la table manque (base pas encore migrée), on continue sans elle.
    achats: h.error ? [] : ((h.data ?? []) as Achat[]),
    cartons: c.error ? [] : ((c.data ?? []) as Carton[]),
    inspirations: i.error ? [] : ((i.data ?? []) as Inspiration[]),
  }
}

// --- Cache local -----------------------------------------------------------
//
// La dernière version des données est gardée sur l'appareil : l'application
// s'ouvre aussitôt, même dans une cage d'escalier sans réseau pendant une
// visite. Elle est rafraîchie dès que le réseau répond.

const CLE_CACHE = 'moving-in.cache.'

export function lireCache(userId: string): Donnees | null {
  try {
    const brut = localStorage.getItem(CLE_CACHE + userId)
    if (!brut) return null
    const d = JSON.parse(brut) as Donnees
    return { ...d, achats: d.achats ?? [], cartons: d.cartons ?? [], inspirations: d.inspirations ?? [], annonces: d.annonces.map((x) => ({ ...x, photos: x.photos ?? [], edl: x.edl ?? {} })) }
  } catch {
    return null
  }
}

export function ecrireCache(userId: string, d: Donnees) {
  try {
    localStorage.setItem(CLE_CACHE + userId, JSON.stringify(d))
  } catch {
    // Stockage plein ou interdit (navigation privée) : on s'en passe.
  }
}

function oublierCache() {
  navigator.serviceWorker?.controller?.postMessage('oublier-photos')
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(CLE_CACHE)) localStorage.removeItem(k)
  } catch {
    // Rien à faire.
  }
}

// --- Temps réel ------------------------------------------------------------

/**
 * Prévient quand l'autre membre modifie quelque chose. Les politiques RLS
 * s'appliquent aussi au temps réel : on ne reçoit que les lignes du foyer.
 */
export function ecouterFoyer(foyerId: string, surChangement: () => void): () => void {
  const canal = db().channel(`foyer-${foyerId}`)
  for (const table of ['appart_annonces', 'appart_avis', 'appart_membres', 'appart_achats', 'appart_cartons', 'appart_inspirations'])
    canal.on('postgres_changes', { event: '*', schema: 'public', table, filter: `foyer_id=eq.${foyerId}` }, surChangement)
  canal.on('postgres_changes', { event: '*', schema: 'public', table: 'appart_foyers', filter: `id=eq.${foyerId}` }, surChangement)
  canal.subscribe()
  return () => {
    void db().removeChannel(canal)
  }
}

/**
 * Change une partie des réglages communs. La version en base est relue
 * juste avant : on ne perd pas ce que l'autre vient de modifier ailleurs.
 */
export async function majReglages(foyerId: string, patch: Partial<Reglages> | ((r: Reglages) => Reglages)) {
  const r = await db().from('appart_foyers').select('reglages').eq('id', foyerId).single()
  const actuels = ((verifie(r) as { reglages: Reglages | null }).reglages ?? {}) as Reglages
  const reglages = typeof patch === 'function' ? patch(actuels) : { ...actuels, ...patch }
  verifie(await db().from('appart_foyers').update({ reglages }).eq('id', foyerId))
}

export async function majMembre(
  foyerId: string,
  userId: string,
  patch: Partial<Pick<Membre, 'prenom' | 'travail' | 'revenu' | 'dossier' | 'situation'>>,
) {
  verifie(await db().from('appart_membres').update(patch).eq('foyer_id', foyerId).eq('user_id', userId))
}

// --- Annonces --------------------------------------------------------------

export async function creerAnnonce(foyerId: string, userId: string, a: AnnonceSaisie): Promise<Annonce> {
  const r = await db()
    .from('appart_annonces')
    .insert({ ...a, foyer_id: foyerId, created_by: userId })
    .select()
    .single()
  return verifie(r) as Annonce
}

export async function majAnnonce(id: string, patch: AnnonceSaisie) {
  const envoi = 'visite_le' in patch ? { ...patch, visite_le: instant(patch.visite_le) } : patch
  verifie(await db().from('appart_annonces').update(envoi).eq('id', id))
}

export async function supprimerAnnonce(a: Pick<Annonce, 'id' | 'photos' | 'edl'>) {
  const chemins = [...(a.photos ?? []), ...photosEdl(a.edl)]
  if (chemins.length) await supprimerPhotos(chemins)
  verifie(await db().from('appart_annonces').delete().eq('id', a.id))
}

export async function enregistrerAvis(a: Avis) {
  verifie(await db().from('appart_avis').upsert(a))
}

// --- Photos ----------------------------------------------------------------

const BUCKET = 'appart-photos'

/**
 * Réduit une photo de téléphone (souvent 3 à 5 Mo) à 1 600 pixels de large
 * en JPEG : dix fois plus légère, largement assez nette pour se souvenir d'un
 * appartement, et le stockage gratuit de Supabase dure bien plus longtemps.
 */
export async function compresser(fichier: Blob, max = 1600, qualite = 0.82): Promise<Blob> {
  try {
    const image = await createImageBitmap(fichier)
    const r = Math.min(1, max / Math.max(image.width, image.height))
    const toile = document.createElement('canvas')
    toile.width = Math.round(image.width * r)
    toile.height = Math.round(image.height * r)
    toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
    image.close()
    const blob = await new Promise<Blob | null>((ok) => toile.toBlob(ok, 'image/jpeg', qualite))
    if (blob && blob.size < fichier.size) return blob
  } catch {
    // Format que le navigateur ne sait pas décoder : on envoie l'original.
  }
  return fichier
}

/** Compresse une photo et lui donne son chemin définitif, sans l'envoyer. */
export async function preparerPhoto(foyerId: string, annonceId: string, fichier: File): Promise<{ chemin: string; blob: Blob }> {
  const blob = await compresser(fichier)
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (fichier.name.split('.').pop() ?? 'jpg').toLowerCase()
  return { chemin: `${foyerId}/${annonceId}/${crypto.randomUUID()}.${ext}`, blob }
}

export async function envoyerFichier(chemin: string, blob: Blob) {
  const { error } = await db().storage.from(BUCKET).upload(chemin, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
  // Déjà envoyée lors d'un essai précédent interrompu : c'est bon.
  if (error && !/already exists|Duplicate/i.test(error.message)) throw new Error(traduis(error.message))
}

export async function ajouterPhoto(foyerId: string, annonceId: string, fichier: File): Promise<string> {
  const { chemin, blob } = await preparerPhoto(foyerId, annonceId, fichier)
  await envoyerFichier(chemin, blob)
  return chemin
}

export async function supprimerPhotos(chemins: string[]) {
  if (!chemins.length) return
  await db().storage.from(BUCKET).remove(chemins)
}

/** Relit la liste des photos d'une annonce juste avant de la modifier. */
export async function photosActuelles(annonceId: string): Promise<string[]> {
  const r = await db().from('appart_annonces').select('photos').eq('id', annonceId).single()
  const p = (verifie(r) as { photos: unknown }).photos
  return Array.isArray(p) ? (p as string[]) : []
}

/**
 * Modifie l'état des lieux à partir de sa version en base, relue juste
 * avant : on peut le remplir à deux, chacun sa pièce, sans s'écraser.
 */
/** Applique une modification au plan relu juste avant : celles de l'autre ne sont pas écrasées. */
export async function majPlan(annonceId: string, modifier: (p: Plan) => Plan) {
  const r = await db().from('appart_annonces').select('plan').eq('id', annonceId).single()
  const actuel = ((verifie(r) as { plan: Plan | null }).plan ?? {}) as Plan
  verifie(await db().from('appart_annonces').update({ plan: modifier(actuel) }).eq('id', annonceId))
}

/** Le plan d'essai du foyer, relu juste avant d'y appliquer la modification. */
export async function majEssai(foyerId: string, modifier: (p: Plan) => Plan) {
  const r = await db().from('appart_foyers').select('essai').eq('id', foyerId).single()
  const actuel = ((verifie(r) as { essai: Plan | null }).essai ?? {}) as Plan
  verifie(await db().from('appart_foyers').update({ essai: modifier(actuel) }).eq('id', foyerId))
}

export async function majEdl(annonceId: string, modifier: (e: Edl) => Edl) {
  const r = await db().from('appart_annonces').select('edl').eq('id', annonceId).single()
  const actuel = ((verifie(r) as { edl: Edl | null }).edl ?? {}) as Edl
  verifie(await db().from('appart_annonces').update({ edl: modifier(actuel) }).eq('id', annonceId))
}

/** Cases de la checklist, réunies avec leur version en base relue juste avant. */
export async function majChecklist(annonceId: string, valeurs: Record<string, boolean | string>) {
  const r = await db().from('appart_annonces').select('checklist').eq('id', annonceId).single()
  const actuel = ((verifie(r) as { checklist: Record<string, boolean | string> | null }).checklist ?? {})
  verifie(await db().from('appart_annonces').update({ checklist: { ...actuel, ...valeurs } }).eq('id', annonceId))
}

/** Exécute une opération (directement, ou plus tard depuis la file d'attente hors ligne). */
export async function executer(op: Operation) {
  switch (op.type) {
    case 'checklist':
      return majChecklist(op.annonceId, op.valeurs)
    case 'notes':
      return majAnnonce(op.annonceId, { notes: op.notes })
    case 'avis':
      return enregistrerAvis(op.avis)
    case 'photo': {
      const blob = await photoGardee(op.chemin)
      // Fichier disparu (stockage du navigateur vidé) : rien à envoyer.
      if (!blob) return
      await envoyerFichier(op.chemin, blob)
      const piece = op.piece
      if (piece) {
        await majEdl(op.annonceId, (e) => {
          const p = e.pieces?.[piece] ?? {}
          return p.photos?.includes(op.chemin) ? e : { ...e, pieces: { ...e.pieces, [piece]: { ...p, photos: [...(p.photos ?? []), op.chemin] } } }
        })
      } else {
        const actuelles = await photosActuelles(op.annonceId)
        if (!actuelles.includes(op.chemin)) await majAnnonce(op.annonceId, { photos: [...actuelles, op.chemin] })
      }
      await oublierPhoto(op.chemin)
    }
  }
}

const urls = new Map<string, { url: string; expire: number }>()

/**
 * Adresses temporaires (1 heure) des photos : l'espace de stockage est privé,
 * une photo n'est lisible que par un membre connecté du foyer.
 */
export async function urlsPhotos(chemins: string[]): Promise<Record<string, string>> {
  const maintenant = Date.now()
  const manquants = [...new Set(chemins)].filter((c) => (urls.get(c)?.expire ?? 0) < maintenant + 60_000)
  if (manquants.length) {
    try {
      const { data } = await db().storage.from(BUCKET).createSignedUrls(manquants, 3600)
      for (const d of data ?? [])
        if (d.signedUrl && d.path) urls.set(d.path, { url: d.signedUrl, expire: maintenant + 3_600_000 })
    } catch {
      // Hors ligne : voir plus bas.
    }
  }
  const out: Record<string, string> = {}
  for (const c of chemins) {
    // Sans adresse signée (hors ligne), l'adresse sans jeton : le service
    // worker y répond avec la photo gardée sur l'appareil, s'il l'a.
    out[c] = urls.get(c)?.url ?? `${url}/storage/v1/object/sign/${BUCKET}/${encodeURI(c)}`
  }
  return out
}

// --- Achats ----------------------------------------------------------------

export async function creerAchats(foyerId: string, userId: string, achats: Partial<Achat>[]) {
  if (!achats.length) return
  verifie(await db().from('appart_achats').insert(achats.map((a) => ({ ...a, foyer_id: foyerId, created_by: userId }))))
}

export async function majAchat(id: string, patch: Partial<Achat>) {
  verifie(await db().from('appart_achats').update(patch).eq('id', id))
}

export async function supprimerAchat(id: string) {
  verifie(await db().from('appart_achats').delete().eq('id', id))
}

// --- Cartons ---------------------------------------------------------------

/**
 * Un carton de plus, avec le numéro suivant. Si l'autre vient d'en créer un
 * au même moment avec ce numéro, on prend le suivant.
 */
export async function creerCarton(foyerId: string, userId: string, c: Partial<Carton>): Promise<Carton> {
  for (let essai = 0; ; essai++) {
    const r = await db().from('appart_cartons').select('numero').eq('foyer_id', foyerId).order('numero', { ascending: false }).limit(1)
    const numero = ((verifie(r) as { numero: number }[])[0]?.numero ?? 0) + 1
    const res = await db()
      .from('appart_cartons')
      .insert({ ...c, numero, foyer_id: foyerId, created_by: userId })
      .select()
      .single()
    if (res.error?.code === '23505' && essai < 3) continue
    return verifie(res) as Carton
  }
}

export async function majCarton(id: string, patch: Partial<Carton>) {
  verifie(await db().from('appart_cartons').update(patch).eq('id', id))
}

export async function supprimerCarton(id: string) {
  verifie(await db().from('appart_cartons').delete().eq('id', id))
}

// --- Géocodage -------------------------------------------------------------

/**
 * Adresse → coordonnées, par le service public de géocodage de l'IGN
 * (Géoplateforme, successeur de l'API Adresse). Gratuit, sans clé, et il
 * autorise l'appel depuis le navigateur. Recherche limitée au Nord.
 */
export async function geocoder(adresse: string): Promise<Lieu | null> {
  const q = adresse.trim()
  if (!q) return null
  const sources = [
    `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(q)}&limit=1&lat=50.63&lon=3.07`,
    `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=1&lat=50.63&lon=3.07`,
  ]
  for (const src of sources) {
    try {
      const r = await fetch(src)
      if (!r.ok) continue
      const json = (await r.json()) as {
        features?: { geometry: { coordinates: [number, number] }; properties: { label: string } }[]
      }
      const f = json.features?.[0]
      if (f) return { label: f.properties.label, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }
      return null
    } catch {
      // Service suivant.
    }
  }
  return null
}

// --- Idées déco ---------------------------------------------------------------

export interface EtatDeco {
  /** La clé de l'API Claude est enregistrée côté serveur. */
  cle: boolean
  restant: number
  plafond: number
}

/** Appelle la fonction appart-deco ; ses messages d'erreur sont faits pour être lus. */
async function appelerDeco<T>(corps: object): Promise<T> {
  const { data, error } = await db().functions.invoke('appart-deco', { body: corps })
  if (error) {
    let message = 'Le service des idées déco ne répond pas. Réessayez.'
    let code: string | undefined
    const reponse = (error as { context?: unknown }).context
    if (reponse instanceof Response) {
      try {
        const j = (await reponse.json()) as { erreur?: string; code?: string }
        if (j.erreur) message = j.erreur
        code = j.code
      } catch {
        // Réponse sans JSON : message par défaut.
      }
    }
    throw Object.assign(new Error(message), { code })
  }
  return data as T
}

export function etatDeco(foyerId: string): Promise<EtatDeco> {
  return appelerDeco<EtatDeco>({ action: 'etat', foyer_id: foyerId })
}

export type SourceDeco = { lien: string } | { photos: { image: string; vignette: string }[] }

export async function analyserDeco(foyerId: string, source: SourceDeco): Promise<{ inspiration: Inspiration; restant: number }> {
  return appelerDeco({ action: 'analyser', foyer_id: foyerId, ...source })
}

export async function supprimerInspiration(id: string) {
  verifie(await db().from('appart_inspirations').delete().eq('id', id))
}

/** Ce que les analyses ont coûté ce mois-ci, en dollars. */
export async function depensesDeco(foyerId: string): Promise<{ nb: number; dollars: number }> {
  const debut = new Date()
  debut.setDate(1)
  debut.setHours(0, 0, 0, 0)
  const r = await db().from('appart_ia').select('cout').eq('foyer_id', foyerId).gte('created_at', debut.toISOString())
  const lignes = (verifie(r) ?? []) as { cout: number | string }[]
  return { nb: lignes.length, dollars: lignes.reduce((s, l) => s + Number(l.cout || 0), 0) }
}

/** Une image choisie sur le téléphone, en JPEG de `max` pixels au plus : base64 seul, ou data URL. */
export async function enJpeg(fichier: Blob, max: number, qualite = 0.8): Promise<string> {
  const image = await createImageBitmap(fichier)
  const r = Math.min(1, max / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.max(1, Math.round(image.width * r))
  toile.height = Math.max(1, Math.round(image.height * r))
  const g = toile.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, toile.width, toile.height)
  g.drawImage(image, 0, 0, toile.width, toile.height)
  image.close()
  return toile.toDataURL('image/jpeg', qualite)
}
