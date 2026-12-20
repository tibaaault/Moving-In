// Meubler un logement vide : la liste de base, par pièce, et le bilan.
// Prix indicatifs (neuf, milieu de gamme, 2026) : de quoi se faire une idée
// du budget, l'occasion divise souvent la note par deux ou trois.

import { estFixe, modele, type Meuble, type TypeMeuble } from './plan'
import type { Achat, Annonce, Dimensions, Priorite, StatutAchat } from './types'

export const PIECES = ['Chambre', 'Salon', 'Cuisine', 'Salle de bain', 'Entretien', 'Entrée', 'Bureau', 'Balcon'] as const

export const PRIORITES: { id: Priorite; label: string; aide: string }[] = [
  { id: 'jour1', label: 'Jour 1', aide: 'Indispensable pour dormir et manger le premier soir' },
  { id: 'vite', label: 'Le premier mois', aide: 'Pour vivre normalement' },
  { id: 'plus_tard', label: 'Plus tard', aide: 'Quand le budget le permet' },
]

export const STATUTS_ACHAT: { id: StatutAchat; label: string }[] = [
  { id: 'a_acheter', label: 'À acheter' },
  { id: 'trouve', label: 'Repéré' },
  { id: 'achete', label: 'Acheté' },
  { id: 'deja', label: 'On l’a déjà' },
]

export interface Modele {
  nom: string
  piece: (typeof PIECES)[number]
  priorite: Priorite
  prix: number
  notes?: string
}

const SI_CUISINE_NUE = 'Seulement si la cuisine n’est pas équipée'

export const LISTE_DE_BASE: Modele[] = [
  { nom: 'Matelas 160×200', piece: 'Chambre', priorite: 'jour1', prix: 350, notes: 'À acheter neuf (hygiène). Essayez-le en magasin à deux.' },
  { nom: 'Sommier + cadre de lit', piece: 'Chambre', priorite: 'jour1', prix: 250 },
  { nom: 'Couette, oreillers, linge de lit (2 jeux)', piece: 'Chambre', priorite: 'jour1', prix: 150 },
  { nom: 'Armoire ou penderie', piece: 'Chambre', priorite: 'vite', prix: 200, notes: 'Vérifier d’abord les placards existants et la hauteur sous plafond.' },
  { nom: 'Rideaux occultants', piece: 'Chambre', priorite: 'vite', prix: 60, notes: 'Mesurer les fenêtres pendant la visite ou l’état des lieux.' },
  { nom: 'Tables de chevet + lampes', piece: 'Chambre', priorite: 'plus_tard', prix: 100 },

  { nom: 'Canapé', piece: 'Salon', priorite: 'vite', prix: 600, notes: 'Mesurer la cage d’escalier et les portes avant d’acheter.' },
  { nom: 'Luminaires et ampoules', piece: 'Salon', priorite: 'jour1', prix: 60, notes: 'Souvent, seuls des fils (« dominos ») pendent du plafond.' },
  { nom: 'Table basse', piece: 'Salon', priorite: 'plus_tard', prix: 80 },
  { nom: 'Meuble TV / rangement', piece: 'Salon', priorite: 'plus_tard', prix: 120 },
  { nom: 'Étagère ou bibliothèque', piece: 'Salon', priorite: 'plus_tard', prix: 80 },
  { nom: 'Tapis', piece: 'Salon', priorite: 'plus_tard', prix: 100 },

  { nom: 'Réfrigérateur', piece: 'Cuisine', priorite: 'jour1', prix: 450, notes: SI_CUISINE_NUE },
  { nom: 'Plaques de cuisson', piece: 'Cuisine', priorite: 'jour1', prix: 250, notes: SI_CUISINE_NUE },
  { nom: 'Four ou micro-ondes combiné', piece: 'Cuisine', priorite: 'vite', prix: 200, notes: SI_CUISINE_NUE },
  { nom: 'Lave-linge', piece: 'Cuisine', priorite: 'vite', prix: 380, notes: 'Vérifier l’arrivée d’eau et l’évacuation (cuisine ou salle de bain).' },
  { nom: 'Table + 2 chaises', piece: 'Cuisine', priorite: 'vite', prix: 180 },
  { nom: 'Casseroles, poêles, ustensiles', piece: 'Cuisine', priorite: 'jour1', prix: 120 },
  { nom: 'Vaisselle, couverts, verres', piece: 'Cuisine', priorite: 'jour1', prix: 80 },
  { nom: 'Bouilloire, cafetière', piece: 'Cuisine', priorite: 'vite', prix: 50 },
  { nom: 'Poubelle de tri', piece: 'Cuisine', priorite: 'jour1', prix: 35 },

  { nom: 'Serviettes et tapis de bain', piece: 'Salle de bain', priorite: 'jour1', prix: 60 },
  { nom: 'Rideau ou pare-douche', piece: 'Salle de bain', priorite: 'jour1', prix: 25 },
  { nom: 'Panier à linge + étendoir', piece: 'Salle de bain', priorite: 'vite', prix: 45 },
  { nom: 'Meuble ou étagère de salle de bain', piece: 'Salle de bain', priorite: 'plus_tard', prix: 60 },

  { nom: 'Aspirateur', piece: 'Entretien', priorite: 'vite', prix: 150 },
  { nom: 'Balai, serpillière, seau, produits', piece: 'Entretien', priorite: 'jour1', prix: 50 },
  { nom: 'Perceuse, tournevis, chevilles', piece: 'Entretien', priorite: 'vite', prix: 80, notes: 'Les fixations au mur sont permises ; rebouchez les trous en partant.' },
  { nom: 'Multiprises et rallonges', piece: 'Entretien', priorite: 'jour1', prix: 30 },
  { nom: 'Trousse de premiers secours', piece: 'Entretien', priorite: 'vite', prix: 20 },

  { nom: 'Miroir, porte-manteaux, range-chaussures', piece: 'Entrée', priorite: 'plus_tard', prix: 80 },
  { nom: 'Bureau + chaise', piece: 'Bureau', priorite: 'plus_tard', prix: 200 },
]

export const OU_ACHETER: { titre: string; texte: string }[] = [
  { titre: 'Occasion', texte: 'Leboncoin et Facebook Marketplace autour de Lille : canapés, tables, armoires pour une fraction du prix. Venir avec un mètre et vérifier les dimensions.' },
  { titre: 'Ressourceries et Emmaüs', texte: 'Meubles et vaisselle à petit prix, souvent livrés pour quelques euros de plus. Les arrivages changent chaque semaine.' },
  { titre: 'Électroménager', texte: 'Le reconditionné garanti (enseignes spécialisées, grandes surfaces) coûte 30 à 40 % de moins que le neuf. Regarder l’étiquette énergie : un frigo classe A coûte environ deux fois moins en électricité qu’un classe E.' },
  { titre: 'Neuf', texte: 'Matelas et literie plutôt neufs. Les soldes d’hiver commencent mi-janvier : pile au moment de l’emménagement.' },
  { titre: 'À deux', texte: 'Chacun a sans doute déjà de la vaisselle, du linge ou un aspirateur : cochez « On l’a déjà » pour ne pas acheter en double.' },
]

export interface Bilan {
  total: number
  faits: number
  /** Estimation de ce qu'il reste à acheter (prix repéré sinon estimé). */
  reste: number
  depense: number
  jour1Restants: number
  /** Ce qu'on a déjà : ni dépensé ni à acheter. */
  aNous: number
  /** Ce que ça aurait coûté de l'acheter (prix estimé). */
  economise: number
}

const FAITS: StatutAchat[] = ['achete', 'deja']

export function estFait(a: Pick<Achat, 'statut'>): boolean {
  return FAITS.includes(a.statut)
}

export function bilanAchats(achats: Achat[]): Bilan {
  let reste = 0
  let depense = 0
  let faits = 0
  let jour1Restants = 0
  let aNous = 0
  let economise = 0
  for (const a of achats) {
    if (estFait(a)) {
      faits++
      if (a.statut === 'achete') depense += a.prix_reel ?? a.prix_estime ?? 0
      else {
        aNous++
        economise += a.prix_estime ?? 0
      }
    } else {
      reste += a.prix_reel ?? a.prix_estime ?? 0
      if (a.priorite === 'jour1') jour1Restants++
    }
  }
  return { total: achats.length, faits, reste, depense, jour1Restants, aNous, economise }
}

/** Ce que coûtent les meubles posés sur un plan. */
export interface CoutPlan {
  /** Tout compris : prix de la liste « Meubler » (une fois par objet de la liste), sinon prix indicatif. */
  total: number
  /** Dont ce qui est déjà acheté. */
  paye: number
  /** Dont les prix indicatifs, pour ce qui n'est pas dans la liste. */
  indicatif: number
  /** Meubles qu'on a déjà (statut « déjà à nous ») : comptés pour rien. */
  aNous: number
}

/**
 * Le coût des meubles posés : l'équipement du logement (douche, évier…) ne
 * compte pas, un objet de la liste compte son prix une seule fois même s'il
 * a posé plusieurs meubles (« Table + 2 chaises »), ce qu'on a déjà ne coûte rien.
 */
export function coutPlan(meubles: Pick<Meuble, 'type' | 'achat'>[], achats: Pick<Achat, 'id' | 'statut' | 'prix_estime' | 'prix_reel'>[]): CoutPlan {
  const r: CoutPlan = { total: 0, paye: 0, indicatif: 0, aNous: 0 }
  const vus = new Set<string>()
  for (const m of meubles) {
    if (estFixe(m.type)) continue
    const a = m.achat ? achats.find((x) => x.id === m.achat) : undefined
    if (a && vus.has(a.id)) continue
    if (a) vus.add(a.id)
    if (a?.statut === 'deja') {
      r.aNous++
      continue
    }
    const liste = a ? (a.prix_reel ?? a.prix_estime) : null
    const v = liste ?? modele(m.type as TypeMeuble).prix ?? 0
    r.total += v
    if (liste == null) r.indicatif += v
    if (a?.statut === 'achete') r.paye += v
  }
  return r
}

/** Les éléments de la liste de base que le foyer n'a pas encore. */
export function manquants(achats: Pick<Achat, 'nom'>[]): Modele[] {
  const noms = new Set(achats.map((a) => a.nom.trim().toLowerCase()))
  return LISTE_DE_BASE.filter((m) => !noms.has(m.nom.toLowerCase()))
}

// --- Cuisine à équiper ---------------------------------------------------------------

/** Les appareils qu'une cuisine nue oblige à acheter, reconnus aussi sous d'autres noms. */
const APPAREILS: { modele: Modele; nom: RegExp }[] = [
  { nom: /frigo|r[ée]frig[ée]rateur/i, modele: LISTE_DE_BASE.find((m) => m.nom === 'Réfrigérateur')! },
  { nom: /plaque|cuisson|induction|gazini[èe]re/i, modele: LISTE_DE_BASE.find((m) => m.nom === 'Plaques de cuisson')! },
  { nom: /\bfours?\b|micro-?ondes?/i, modele: LISTE_DE_BASE.find((m) => m.nom.startsWith('Four'))! },
]

type AchatPrix = Pick<Achat, 'nom' | 'statut' | 'prix_estime' | 'prix_reel'>

const prix = (a: AchatPrix) => a.prix_reel ?? a.prix_estime ?? 0

/**
 * Ce que coûtera l'équipement d'une cuisine nue : frigo, plaques et four,
 * sauf ce que l'on a déjà ou que l'on a acheté (liste « Meubler »).
 */
export function cuisineAEquiper(a: Pick<Annonce, 'cuisine'>, achats: AchatPrix[]): number {
  if (a.cuisine !== 'nue') return 0
  let total = 0
  for (const { nom, modele } of APPAREILS) {
    const achat = achats.find((x) => nom.test(x.nom))
    if (achat && estFait(achat)) continue
    total += achat ? prix(achat) || modele.prix : modele.prix
  }
  return total
}

/**
 * Le reste à acheter sans les appareils de cuisine : eux dépendent du
 * logement et sont comptés annonce par annonce (cuisineAEquiper).
 */
export function resteHorsCuisine(achats: AchatPrix[]): number {
  return achats
    .filter((x) => !estFait(x) && !APPAREILS.some(({ nom }) => nom.test(x.nom)))
    .reduce((s, x) => s + prix(x), 0)
}

// --- Dimensions -----------------------------------------------------------------------

/** Des dimensions utilisables (largeur et profondeur d'au moins 5 cm), arrondies au cm ; sinon null. */
export function dimensionsValides(d: { l?: number | null; p?: number | null; h?: number | null } | null | undefined): Dimensions | null {
  if (!d || !(d.l != null && d.l >= 5) || !(d.p != null && d.p >= 5)) return null
  const h = d.h != null && d.h >= 1 ? Math.round(d.h) : null
  return { l: Math.round(d.l), p: Math.round(d.p), ...(h ? { h } : {}) }
}

/** « 220 × 95 × 85 cm », ou null. */
export function texteDimensions(d: Dimensions | null | undefined): string | null {
  const v = dimensionsValides(d)
  return v ? `${v.l} × ${v.p}${v.h ? ` × ${v.h}` : ''} cm` : null
}
