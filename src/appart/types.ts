import type { Analyse, EpingleGardee } from '../../supabase/functions/appart-deco/analyse.ts'
// Types de l'outil de recherche d'appartement.
// Ils décrivent les lignes des tables appart_* (voir supabase/appart.sql).

import type { Plan } from './plan'

export interface Lieu {
  label: string
  lat: number
  lon: number
}

export type Contrat = 'cdi' | 'alternance' | 'cdd' | 'etudiant' | 'independant' | 'autre'

/** Situation professionnelle : elle décide des pièces du dossier et des aides. */
export interface Situation {
  contrat?: Contrat
  employeur?: string
  poste?: string
  /** Date de début du contrat (AAAA-MM-JJ). */
  debut?: string
  /** Date de fin, pour une alternance ou un CDD (AAAA-MM-JJ). */
  fin?: string
  /** Moins de 30 ans : ouvre Visale sans condition et Mobili-Jeune. */
  moins30?: boolean
  /** Le logement que l'on quitte, pour la lettre de congé. */
  conge?: Conge
  /** Taille en cm, pour se voir à l'échelle dans la 3D. */
  taille?: number
}

export interface Conge {
  /** Adresse du logement que l'on quitte. */
  adresse?: string
  /** Nom et adresse du propriétaire ou de l'agence. */
  bailleur?: string
  meuble?: boolean
  /** Logement actuel en zone tendue (toute la métropole lilloise) : oui par défaut. */
  zoneTendue?: boolean
  /** Date de départ visée (AAAA-MM-JJ). */
  depart?: string
  /** Pas de logement à quitter (chez ses parents, par exemple). */
  aucun?: boolean
  /** Remise des clés à l'ancien bailleur (AAAA-MM-JJ). */
  cles?: string
  /** État des lieux de sortie conforme à celui d'entrée (sinon : deux mois pour rendre le dépôt). */
  conforme?: boolean
  /** Dépôt de garantie versé à l'entrée, et loyer hors charges (pour la majoration de retard). */
  depot?: number | null
  loyerHc?: number | null
  /** Le dépôt est revenu. */
  rendu?: boolean
  /** Ce qui est fait avant l'état des lieux de sortie (voir AVANT_SORTIE). */
  sortie?: Record<string, boolean>
}

export interface Membre {
  foyer_id: string
  user_id: string
  prenom: string
  travail: Lieu | null
  revenu: number | null
  dossier: Record<string, boolean>
  situation: Situation
}

export interface Poids {
  prix: number
  trajet: number
  avis: number
  atouts: number
}

export interface Reglages {
  /** Loyer charges comprises visé. */
  budgetIdeal?: number
  /** Loyer charges comprises à ne pas dépasser. */
  budgetMax?: number
  poids?: Partial<Poids>
  /** Tâches du déménagement cochées. */
  taches?: Record<string, boolean>
  /** Estimation du coût du déménagement lui-même. */
  demenagement?: number
  /** Date d'entrée souhaitée, en clair : « janvier ou février 2027 ». */
  entree?: string
  /** Fenêtre d'emménagement : au plus tôt, au plus tard (AAAA-MM-JJ). */
  fenetre?: { du?: string; au?: string }
}

export interface Foyer {
  id: string
  nom: string
  code: string
  reglages: Reglages
  /** Le plan d'essai (T2 d'exemple où poser nos meubles), voir essai.ts. */
  essai?: Plan | null
}

/** `a_cote` : pas de place avec le logement, mais un box ou une place louée à part tout près. */
export type Parking = 'aucun' | 'exterieur' | 'souterrain' | 'box' | 'a_cote'
export type Stationnement = 'facile' | 'moyen' | 'difficile'
export type Cuisine = 'equipee' | 'amenagee' | 'nue'
export type Statut =
  | 'a_contacter'
  | 'contacte'
  | 'visite_prevue'
  | 'visite'
  | 'dossier_envoye'
  | 'accepte'
  | 'refuse'
  | 'abandonne'

export interface Annonce {
  id: string
  foyer_id: string
  titre: string
  url: string | null
  adresse: string | null
  ville: string | null
  lat: number | null
  lon: number | null
  loyer_hc: number | null
  charges: number | null
  surface: number | null
  pieces: number | null
  meuble: boolean | null
  parking: Parking | null
  /** Parking loué en plus du loyer, par mois (vide : compris ou sans objet). */
  parking_prix?: number | null
  stationnement: Stationnement | null
  balcon: boolean | null
  etage: string | null
  dpe: string | null
  chauffage: string | null
  frais_agence: number | null
  depot: number | null
  loyer_ref_majore: number | null
  disponible_le: string | null
  statut: Statut
  visite_le: string | null
  contact: string | null
  notes: string | null
  checklist: Record<string, boolean | string>
  texte_source: string | null
  /** Chemins des photos dans le stockage, la première sert de couverture. */
  photos: string[]
  cuisine: Cuisine | null
  ascenseur: boolean | null
  /** Date du dernier changement de statut (remplie par la base). */
  statut_le: string
  /** État des lieux d'entrée, une fois le bail signé. */
  edl: Edl
  /** Plan et meubles, pour aménager en 3D (voir plan.ts). */
  plan?: Plan
  created_by: string | null
  created_at: string
  updated_at: string
}

/** Ce que l'on saisit : tout sauf ce que la base remplit elle-même. */
export type AnnonceSaisie = Partial<
  Omit<Annonce, 'id' | 'foyer_id' | 'created_by' | 'created_at' | 'updated_at' | 'statut_le'>
>

export interface Avis {
  annonce_id: string
  user_id: string
  foyer_id: string
  notes: Record<string, number>
  commentaire: string | null
}

export type Priorite = 'jour1' | 'vite' | 'plus_tard'
export type StatutAchat = 'a_acheter' | 'trouve' | 'achete' | 'deja'

/** Un objet à acheter pour meubler le logement. */
export interface Achat {
  id: string
  foyer_id: string
  nom: string
  piece: string | null
  priorite: Priorite
  prix_estime: number | null
  prix_reel: number | null
  statut: StatutAchat
  lien: string | null
  notes: string | null
  /** Dimensions en cm, pour le poser à sa taille sur les plans. */
  dimensions?: Dimensions | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface Dimensions {
  /** Largeur. */
  l: number
  /** Profondeur. */
  p: number
  /** Hauteur, si on l'a. */
  h?: number | null
}

export type EtatElement = 'bon' | 'use' | 'abime'

export interface EdlPiece {
  elements?: Record<string, { etat?: EtatElement; note?: string }>
  photos?: string[]
  /** La pièce n'existe pas dans ce logement. */
  absente?: boolean
}

/** Ce que l'on relève soi-même pendant l'état des lieux d'entrée. */
export interface Edl {
  pieces?: Record<string, EdlPiece>
  compteurs?: Record<string, string>
  cles?: string
  /** Date de l'état des lieux officiel (AAAA-MM-JJ). */
  fait_le?: string
}

export type StatutCarton = 'pret' | 'arrive' | 'deballe'

/** Un carton du déménagement, numéroté, avec la pièce où il va. */
export interface Carton {
  id: string
  foyer_id: string
  numero: number
  piece: string
  contenu: string
  /** Prénom de celui ou celle chez qui il a été fait. */
  chez: string | null
  fragile: boolean
  /** À ouvrir en premier. */
  urgent: boolean
  statut: StatutCarton
  created_by: string | null
  created_at: string
  updated_at: string
}

/** Idées déco tirées d'un tableau Pinterest par la fonction appart-deco. */
export interface Inspiration {
  id: string
  foyer_id: string
  /** Le tableau Pinterest, ou null pour des captures envoyées. */
  source: string | null
  epingles: EpingleGardee[]
  resultat: Analyse
  modele: string | null
  created_by: string | null
  created_at: string
}
