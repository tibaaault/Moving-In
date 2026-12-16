// Le plan d'essai : un T2 d'exemple pour placer nos meubles (ceux de la liste
// « Meubler ») avant d'avoir une annonce. Gardé avec le foyer, partagé à deux
// (appart_foyers.essai) ; les premières versions le gardaient sur le téléphone :
// cette copie locale sert une fois, pour reprendre l'essai déjà commencé.

import { estFixe, exemple, liste, type Plan } from './plan'
import type { Annonce, Foyer } from './types'

const CLE = 'moving-in.plan-essai'
export const ID_ESSAI = 'essai'

/** Le T2 d'exemple sans nos meubles : seulement ce qui fait partie du logement (douche, WC, évier…). */
export function planEssaiNeuf(): Plan {
  const p = exemple()
  return { ...p, meubles: Object.fromEntries(Object.entries(p.meubles ?? {}).filter(([, m]) => estFixe(m.type))) }
}

/** Le plan d'essai gardé sur ce téléphone par une version précédente, ou null. */
export function lirePlanEssai(): Plan | null {
  try {
    const brut = globalThis.localStorage?.getItem(CLE)
    if (!brut) return null
    const p = JSON.parse(brut) as unknown
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as Plan) : null
  } catch {
    return null
  }
}

export function ecrirePlanEssai(p: Plan) {
  try {
    globalThis.localStorage?.setItem(CLE, JSON.stringify(p))
  } catch {
    // Stockage plein ou indisponible : l'essai sera perdu en quittant, sans gravité.
  }
}

export function oublierPlanEssai() {
  try {
    globalThis.localStorage?.removeItem(CLE)
  } catch {
    // Rien à faire.
  }
}

/** L'essai du foyer, sinon celui commencé sur ce téléphone, sinon le T2 vide. */
export function planEssai(foyer: Pick<Foyer, 'essai'>): Plan {
  if (foyer.essai && liste(foyer.essai.pieces).length) return foyer.essai
  return lirePlanEssai() ?? planEssaiNeuf()
}

/** Une fausse annonce pour ouvrir l'éditeur de plan sur l'essai. */
export function annonceEssai(foyer: Pick<Foyer, 'id' | 'essai'>): Annonce {
  const maintenant = new Date().toISOString()
  return {
    id: ID_ESSAI,
    foyer_id: foyer.id,
    titre: 'T2 d’exemple',
    url: null,
    adresse: null,
    ville: null,
    lat: null,
    lon: null,
    loyer_hc: null,
    charges: null,
    surface: null,
    pieces: 2,
    meuble: false,
    parking: null,
    stationnement: null,
    balcon: null,
    etage: null,
    dpe: null,
    chauffage: null,
    frais_agence: null,
    depot: null,
    loyer_ref_majore: null,
    disponible_le: null,
    statut: 'a_contacter',
    visite_le: null,
    contact: null,
    notes: null,
    checklist: {},
    texte_source: null,
    photos: [],
    cuisine: null,
    ascenseur: null,
    statut_le: maintenant,
    edl: {},
    plan: planEssai(foyer),
    created_by: null,
    created_at: maintenant,
    updated_at: maintenant,
  }
}
