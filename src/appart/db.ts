// Accès aux données de l'outil appart.
//
// Même projet Supabase et mêmes comptes que Lang. Le client utilise la même
// clé de stockage de session : connecté à Lang sur un appareil, on l'est
// aussi ici. Les tables vivent dans le schéma « public » (préfixe appart_).

import { createClient, type User } from '@supabase/supabase-js'
import type { Annonce, AnnonceSaisie, Avis, Foyer, Lieu, Membre, Reglages } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configure = Boolean(url && key)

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
    options: { data: { pseudo: prenom } },
  })
  if (error) throw new Error(traduis(error.message))
  if (!data.session) throw new Error('Compte créé : confirmez votre e-mail puis connectez-vous.')
}

export async function deconnexion() {
  await db().auth.signOut()
}

// --- Foyer -----------------------------------------------------------------

export interface Donnees {
  foyer: Foyer
  membres: Membre[]
  annonces: Annonce[]
  avis: Avis[]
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
  const [f, m, a, v] = await Promise.all([
    db().from('appart_foyers').select('id, nom, code, reglages').eq('id', foyerId).single(),
    db().from('appart_membres').select('*').eq('foyer_id', foyerId).order('created_at'),
    db().from('appart_annonces').select('*').eq('foyer_id', foyerId).order('created_at', { ascending: false }),
    db().from('appart_avis').select('*').eq('foyer_id', foyerId),
  ])
  return {
    foyer: verifie(f) as Foyer,
    // `situation` peut manquer sur une base créée avant son ajout.
    membres: (verifie(m) as Membre[]).map((x) => ({ ...x, situation: x.situation ?? {}, dossier: x.dossier ?? {} })),
    annonces: verifie(a) as Annonce[],
    avis: verifie(v) as Avis[],
  }
}

export async function majReglages(foyerId: string, reglages: Reglages) {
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
  verifie(await db().from('appart_annonces').update(patch).eq('id', id))
}

export async function supprimerAnnonce(id: string) {
  verifie(await db().from('appart_annonces').delete().eq('id', id))
}

export async function enregistrerAvis(a: Avis) {
  verifie(await db().from('appart_avis').upsert(a))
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
