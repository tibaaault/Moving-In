// Calculs : coût réel, trajets, alertes et score d'une annonce.
// Fonctions pures, sans réseau ni base : elles sont testées à part.

import {
  BUDGET_IDEAL,
  BUDGET_MAX,
  FENETRE_DEFAUT,
  JOURS_RELANCE,
  POIDS_DEFAUT,
  VILLES_ENCADREES,
  VILLES_ZONE_TENDUE,
} from './regles'
import type { Annonce, Avis, Lieu, Membre, Poids, Reglages } from './types'
import { routeConnue } from './routes'
import { signauxMefiance } from './mefiance'

/** « Villeneuve d'Ascq » → « villeneuve-d-ascq », pour comparer des noms de ville. */
export function slugVille(ville: string | null | undefined): string {
  return (ville ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/gi, 'oe')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function loyerCC(a: Pick<Annonce, 'loyer_hc' | 'charges'>): number | null {
  if (a.loyer_hc == null) return null
  return a.loyer_hc + (a.charges ?? 0)
}

/** Ce qui part chaque mois chez le bailleur : loyer, charges et parking loué en plus. */
export function loyerTotal(a: Pick<Annonce, 'loyer_hc' | 'charges' | 'parking_prix'>): number | null {
  const cc = loyerCC(a)
  return cc == null ? null : cc + (a.parking_prix ?? 0)
}

/**
 * Consommation typique par classe DPE, en kWh/m²/an (milieu de chaque classe,
 * bornée pour A et G). Au prix moyen de 0,20 €/kWh, on obtient un ordre de
 * grandeur de la facture : c'est l'écart entre deux appartements qui compte,
 * pas le montant exact.
 */
const KWH_PAR_M2: Record<string, number> = {
  A: 50, B: 90, C: 145, D: 215, E: 290, F: 380, G: 460,
}
export const PRIX_KWH = 0.2

export function energieMensuelle(
  a: Pick<Annonce, 'dpe' | 'surface'>,
): number | null {
  if (!a.dpe || !a.surface || !(a.dpe in KWH_PAR_M2)) return null
  return Math.round((KWH_PAR_M2[a.dpe] * a.surface * PRIX_KWH) / 12)
}

export const ASSURANCE_MENSUELLE = 15

/** Loyer + charges + parking + énergie estimée + assurance : ce qui sort vraiment chaque mois. */
export function coutMensuel(a: Annonce): number | null {
  const cc = loyerTotal(a)
  if (cc == null) return null
  return cc + (energieMensuelle(a) ?? 0) + ASSURANCE_MENSUELLE
}

// --- Trajets ----------------------------------------------------------------

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export interface Trajet {
  km: number
  voiture: number
  velo: number
  /** Temps calculés par la route (OpenStreetMap), et non estimés à vol d'oiseau. */
  reel: boolean
}

/**
 * Trajet entre un logement et un lieu de travail : par la route quand il a
 * déjà été calculé (voir routes.ts), sinon estimé à vol d'oiseau (× 1,35 pour
 * les détours, 30 km/h de moyenne en voiture avec 4 min pour se garer,
 * 15 km/h à vélo).
 */
export function trajet(depuis: { lat: number; lon: number }, vers: Lieu): Trajet {
  const km = distanceKm(depuis, vers) * 1.35
  const voiture = routeConnue(depuis, vers, 'voiture')
  const velo = routeConnue(depuis, vers, 'velo')
  return {
    km: voiture?.km || Math.round(km * 10) / 10,
    voiture: voiture ? voiture.min + 2 : Math.round(4 + (km / 30) * 60),
    velo: velo?.min ?? Math.round((km / 15) * 60),
    reel: voiture != null,
  }
}

/**
 * Le prix au m² comparé à nos autres annonces de taille proche (± 15 m²) :
 * les petites surfaces sont toujours plus chères au m², on ne compare donc
 * pas un studio à un T3.
 */
export function reperePrix(a: Annonce, annonces: Annonce[]): { mediane: number; ecart: number; n: number } | null {
  if (!a.surface || !a.loyer_hc) return null
  const prix = annonces
    .filter((x) => x.id !== a.id && x.surface && x.loyer_hc && Math.abs(x.surface - a.surface!) <= 15)
    .map((x) => x.loyer_hc! / x.surface!)
    .sort((x, y) => x - y)
  if (prix.length < 2) return null
  const m = prix.length / 2
  const mediane = prix.length % 2 ? prix[Math.floor(m)] : (prix[m - 1] + prix[m]) / 2
  return { mediane, ecart: Math.round(((a.loyer_hc / a.surface) / mediane - 1) * 100), n: prix.length }
}

export function lienItineraire(depuis: string, vers: Lieu): string {
  const p = new URLSearchParams({
    api: '1',
    origin: depuis,
    destination: `${vers.lat},${vers.lon}`,
    travelmode: 'driving',
  })
  return `https://www.google.com/maps/dir/?${p}`
}

// --- Règles et alertes ------------------------------------------------------

export function estEncadree(ville: string | null): boolean {
  return VILLES_ENCADREES.includes(slugVille(ville))
}

/** Loyer hors charges au m² au-dessus du loyer de référence majoré affiché. */
export function depasseEncadrement(a: Annonce): number | null {
  if (!estEncadree(a.ville) || !a.loyer_ref_majore || !a.loyer_hc || !a.surface) return null
  const max = a.loyer_ref_majore * a.surface
  return a.loyer_hc > max + 1 ? Math.round(a.loyer_hc - max) : null
}

/** Plafond légal des honoraires d'agence à la charge du locataire. */
export function plafondHonoraires(a: Pick<Annonce, 'surface' | 'ville'>): number | null {
  if (!a.surface) return null
  const tendue = VILLES_ZONE_TENDUE.includes(slugVille(a.ville))
  return Math.round(a.surface * ((tendue ? 10 : 8) + 3))
}

export interface Alerte {
  niveau: 'bloquant' | 'attention' | 'info' | 'ok'
  texte: string
}

export function alertes(a: Annonce, reglages: Reglages = {}): Alerte[] {
  const out: Alerte[] = []
  const max = reglages.budgetMax ?? BUDGET_MAX
  const cc = loyerTotal(a)

  if (a.meuble === true) out.push({ niveau: 'bloquant', texte: 'Meublé' })
  if (a.pieces != null && a.pieces < 2)
    out.push({ niveau: 'bloquant', texte: 'Pas de chambre séparée' })
  if (a.parking === 'aucun')
    out.push({ niveau: 'bloquant', texte: 'Pas de place de parking' })
  if (a.dpe === 'G')
    out.push({ niveau: 'bloquant', texte: 'DPE G : interdit à la location depuis 2025' })
  if (cc != null && cc > max)
    out.push({ niveau: 'bloquant', texte: `${Math.round(cc - max)} € au-dessus du budget${a.parking_prix ? ' (parking compris)' : ''}` })

  for (const s of signauxMefiance(a)) out.push({ niveau: 'attention', texte: s.texte })

  const exces = depasseEncadrement(a)
  if (exces)
    out.push({
      niveau: 'attention',
      texte: `Loyer ${exces} € au-dessus du plafond légal (encadrement des loyers)`,
    })
  const plafond = plafondHonoraires(a)
  if (plafond != null && a.frais_agence != null && a.frais_agence > plafond + 1)
    out.push({
      niveau: 'attention',
      texte: `Frais d'agence au-dessus du plafond légal estimé (${plafond} €)`,
    })
  if (a.loyer_hc != null && a.depot != null && a.meuble !== true && a.depot > a.loyer_hc + 1)
    out.push({
      niveau: 'attention',
      texte: 'Dépôt de garantie supérieur à un mois de loyer hors charges (illégal en non meublé)',
    })
  if (a.dpe === 'F')
    out.push({
      niveau: 'attention',
      texte: 'DPE F : passoire thermique, factures élevées ; le logement deviendra non décent au 1er janvier 2028',
    })
  if (a.stationnement === 'difficile')
    out.push({ niveau: 'attention', texte: 'Stationnement difficile dans la rue' })
  const etage = numeroEtage(a.etage)
  if (etage != null && etage >= 3 && a.ascenseur === false)
    out.push({ niveau: 'attention', texte: `${etage}e étage sans ascenseur : pensez au déménagement et aux courses` })
  if (a.cuisine === 'nue')
    out.push({ niveau: 'info', texte: 'Cuisine à équiper : prévoir plaques, four, frigo, hotte' })
  const d = disponibilite(a, reglages)
  if (d) out.push(d)
  if (a.parking == null)
    out.push({ niveau: 'info', texte: 'Parking à vérifier' })
  if (a.parking === 'aucun')
    out.push({ niveau: 'info', texte: 'Un box à louer tout près ? Choisissez « Box loué à côté » dans la fiche, avec son prix.' })
  if (a.parking === 'a_cote')
    out.push({
      niveau: a.parking_prix ? 'info' : 'attention',
      texte: a.parking_prix
        ? 'Box loué à part : à réserver avant de signer le bail'
        : 'Box loué à part : notez son prix dans la fiche pour le compter dans le budget',
    })
  if (a.meuble == null) out.push({ niveau: 'info', texte: 'Meublé ou non ? À vérifier' })
  if (estEncadree(a.ville) && !a.loyer_ref_majore)
    out.push({ niveau: 'info', texte: 'Loyer de référence majoré absent de l’annonce' })
  return out
}

export function estElimine(a: Annonce, reglages: Reglages = {}): boolean {
  return alertes(a, reglages).some((x) => x.niveau === 'bloquant')
}

// --- Score -----------------------------------------------------------------

function borne(x: number): number {
  return Math.max(0, Math.min(100, x))
}

/** 100 au budget idéal ou en dessous, 0 à 50 € au-delà du maximum. */
export function scorePrix(cc: number | null, reglages: Reglages = {}): number | null {
  if (cc == null) return null
  const ideal = reglages.budgetIdeal ?? BUDGET_IDEAL
  const zero = (reglages.budgetMax ?? BUDGET_MAX) + 50
  if (cc <= ideal) return 100
  return Math.round(borne(100 - ((cc - ideal) / (zero - ideal)) * 100))
}

/** 100 à 15 minutes de voiture ou moins, 0 à 45 minutes. */
export function scoreTrajet(minutes: number[]): number | null {
  if (!minutes.length) return null
  const moy = minutes.reduce((s, m) => s + m, 0) / minutes.length
  return Math.round(borne(100 - ((moy - 15) / 30) * 100))
}

/** Moyenne de toutes les notes de 1 à 5, ramenée sur 100. */
export function scoreAvis(avis: Avis[]): number | null {
  const notes = avis.flatMap((a) => Object.values(a.notes).filter((n) => n >= 1 && n <= 5))
  if (!notes.length) return null
  const moy = notes.reduce((s, n) => s + n, 0) / notes.length
  return Math.round(((moy - 1) / 4) * 100)
}

/** Balcon, parking fermé, rue où l'on se gare, bon DPE, cuisine équipée. */
export function scoreAtouts(a: Annonce): number {
  let s = 0
  if (a.balcon) s += 35
  if (a.parking === 'box' || a.parking === 'souterrain') s += 35
  else if (a.parking === 'a_cote') s += 25
  else if (a.parking === 'exterieur') s += 20
  if (a.stationnement === 'facile') s += 20
  else if (a.stationnement === 'moyen') s += 10
  if (a.dpe && 'ABC'.includes(a.dpe)) s += 10
  if (a.cuisine === 'equipee') s += 10
  return borne(s)
}

export interface Score {
  total: number | null
  prix: number | null
  trajet: number | null
  avis: number | null
  atouts: number
}

export function trajetsMembres(a: Annonce, membres: Membre[]): { membre: Membre; trajet: Trajet }[] {
  if (a.lat == null || a.lon == null) return []
  const depuis = { lat: a.lat, lon: a.lon }
  return membres
    .filter((m) => m.travail)
    .map((m) => ({ membre: m, trajet: trajet(depuis, m.travail!) }))
}

// --- Coût des trajets ---------------------------------------------------------

/** Jours au travail par mois : 5 semaines de congés et les jours fériés déduits. */
export const JOURS_TRAVAIL_MOIS = 19
/** Carburant seulement (la voiture, on l'a de toute façon) : 6,5 L/100 km à 1,80 €/L. */
export const EUROS_PAR_KM = 0.117

export interface CoutTrajets {
  /** Chacun avec sa voiture. */
  total: number
  /** À deux dans la même voiture : le plus long des deux trajets. */
  ensemble: number
  parMembre: { membre: Membre; km: number; euros: number }[]
  /** Distances calculées par la route pour tout le monde. */
  reel: boolean
}

/** Le carburant pour aller travailler, aller et retour, chaque mois. */
export function coutTrajets(a: Annonce, membres: Membre[]): CoutTrajets | null {
  const t = trajetsMembres(a, membres)
  if (!t.length) return null
  const mois = (km: number) => Math.round(km * 2 * JOURS_TRAVAIL_MOIS * EUROS_PAR_KM)
  const parMembre = t.map(({ membre, trajet }) => ({ membre, km: trajet.km, euros: mois(trajet.km) }))
  return {
    total: parMembre.reduce((s, m) => s + m.euros, 0),
    ensemble: mois(Math.max(...parMembre.map((m) => m.km))),
    parMembre,
    reel: t.every((x) => x.trajet.reel),
  }
}

/**
 * Score sur 100. Une composante inconnue (pas encore visité, adresse non
 * localisée) est ignorée et son poids réparti sur les autres, plutôt que de
 * compter pour zéro.
 */
export function score(
  a: Annonce,
  avis: Avis[],
  membres: Membre[],
  reglages: Reglages = {},
): Score {
  const poids: Poids = { ...POIDS_DEFAUT, ...reglages.poids }
  const parts = {
    prix: scorePrix(loyerTotal(a), reglages),
    trajet: scoreTrajet(trajetsMembres(a, membres).map((t) => t.trajet.voiture)),
    avis: scoreAvis(avis),
    atouts: scoreAtouts(a),
  }
  let somme = 0
  let total = 0
  for (const k of Object.keys(parts) as (keyof typeof parts)[]) {
    const v = parts[k]
    if (v == null || !poids[k]) continue
    somme += v * poids[k]
    total += poids[k]
  }
  // Sans prix, un score n'aurait pas de sens : seuls les atouts compteraient.
  return { ...parts, total: total && parts.prix != null ? Math.round(somme / total) : null }
}

// --- Budget ----------------------------------------------------------------

/** Règle courante des agences : le loyer ne dépasse pas le tiers des revenus. */
export function loyerMaxRevenus(revenus: number[]): number | null {
  const total = revenus.reduce((s, r) => s + r, 0)
  return total > 0 ? Math.floor(total / 3) : null
}

export interface CoutEntree {
  depot: number
  agence: number
  premierLoyer: number
  demenagement: number
  /** Frigo, plaques, four quand la cuisine est nue (voir cuisineAEquiper). */
  cuisine: number
  total: number
}

export function coutEntree(a: Annonce, demenagement = 300, cuisine = 0): CoutEntree {
  const depot = a.depot ?? a.loyer_hc ?? 0
  const agence = a.frais_agence ?? 0
  const premierLoyer = loyerTotal(a) ?? 0
  return {
    depot,
    agence,
    premierLoyer,
    demenagement,
    cuisine,
    total: depot + agence + premierLoyer + demenagement + cuisine,
  }
}

// --- Étage et relances ------------------------------------------------------

/** « 3e », « 3ème étage », « RDC » → 3, 3, 0. */
export function numeroEtage(etage: string | null | undefined): number | null {
  if (!etage) return null
  if (/rdc|rez/i.test(etage)) return 0
  const m = etage.match(/\d+/)
  return m ? Number(m[0]) : null
}

/** Jours écoulés depuis une date ISO. */
export function joursDepuis(iso: string | null | undefined, maintenant = new Date()): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return null
  return Math.floor((maintenant.getTime() - t) / 86_400_000)
}

/** Contacté depuis plusieurs jours sans suite : à relancer. */
export function aRelancer(a: Pick<Annonce, 'statut' | 'statut_le'>, maintenant = new Date()): boolean {
  const j = joursDepuis(a.statut_le, maintenant)
  return a.statut === 'contacte' && j != null && j >= JOURS_RELANCE
}

// --- Fenêtre d'emménagement ----------------------------------------------------

export function fenetre(reglages: Reglages = {}): { du: string; au: string } {
  return { du: reglages.fenetre?.du || FENETRE_DEFAUT.du, au: reglages.fenetre?.au || FENETRE_DEFAUT.au }
}

function jourMois(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

/**
 * La date de disponibilité comparée à notre fenêtre d'emménagement. Un
 * logement libre trop tôt veut dire payer deux loyers (ou le perdre) ; trop
 * tard, rester sans logement.
 */
export function disponibilite(a: Annonce, reglages: Reglages = {}): Alerte | null {
  if (!a.disponible_le) return null
  const { du, au } = fenetre(reglages)
  const dispo = a.disponible_le.slice(0, 10)
  if (dispo > au)
    return { niveau: 'attention', texte: `Libre seulement le ${jourMois(dispo)}, après votre fenêtre (au plus tard le ${jourMois(au)})` }
  if (dispo >= du) return { niveau: 'ok', texte: `Libre le ${jourMois(dispo)} : dans votre fenêtre d’emménagement` }
  const jours = Math.round((Date.parse(du) - Date.parse(dispo)) / 86_400_000)
  const cc = loyerTotal(a)
  const double = cc ? ` ≈ ${Math.round((cc * jours) / 30 / 10) * 10} € de loyer avant d’emménager si le bail commence à cette date` : ''
  return {
    niveau: jours > 45 ? 'attention' : 'info',
    texte: `Libre dès le ${jourMois(dispo)}, ${jours} jours avant votre fenêtre :${double}. À négocier.`,
  }
}
