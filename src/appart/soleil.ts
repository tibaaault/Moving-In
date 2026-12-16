// La course du soleil à Lille, pour voir où il entre dans le logement selon
// l'heure et la saison. Formules de la NOAA (précises à la minute près, bien
// assez pour une tache de soleil sur un parquet).

import { liste, type Cote, type Plan } from './plan'

export const LILLE = { lat: 50.633, lon: 3.059 }

const RAD = Math.PI / 180

/** Hauteur au-dessus de l'horizon et azimut (depuis le nord, sens horaire), en degrés. */
export interface Position {
  hauteur: number
  azimut: number
}

/** Position du soleil à un instant donné (heure UTC de la Date). */
export function positionSoleil(date: Date, lieu = LILLE): Position {
  const debutAnnee = Date.UTC(date.getUTCFullYear(), 0, 1)
  const jour = Math.floor((date.getTime() - debutAnnee) / 86_400_000) + 1
  const heureUtc = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  const g = ((2 * Math.PI) / 365) * (jour - 1 + (heureUtc - 12) / 24)
  const equationDuTemps =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const declinaison =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g)
  const minutesSolaires = heureUtc * 60 + equationDuTemps + 4 * lieu.lon
  const angleHoraire = (minutesSolaires / 4 - 180) * RAD
  const lat = lieu.lat * RAD
  const sinH = Math.sin(lat) * Math.sin(declinaison) + Math.cos(lat) * Math.cos(declinaison) * Math.cos(angleHoraire)
  const hauteur = Math.asin(Math.max(-1, Math.min(1, sinH))) / RAD
  const azimut =
    (Math.atan2(Math.sin(angleHoraire), Math.cos(angleHoraire) * Math.sin(lat) - Math.tan(declinaison) * Math.cos(lat)) / RAD + 180 + 360) % 360
  return { hauteur, azimut }
}

/** Décalage de l'heure de Paris sur UTC ce jour-là : +2 l'été, +1 l'hiver. */
export function decalageParis(annee: number, mois: number, jour: number): number {
  // Heure d'été : du dernier dimanche de mars au dernier dimanche d'octobre.
  const dernierDimanche = (m: number) => {
    const fin = new Date(Date.UTC(annee, m + 1, 0))
    return fin.getUTCDate() - fin.getUTCDay()
  }
  const t = mois * 100 + jour
  return t >= 2 * 100 + dernierDimanche(2) && t < 9 * 100 + dernierDimanche(9) ? 2 : 1
}

/** L'instant correspondant à une heure (décimale) de Paris, un jour donné (mois de 0 à 11). */
export function instantParis(annee: number, mois: number, jour: number, heure: number): Date {
  const h = Math.floor(heure)
  const min = Math.round((heure - h) * 60)
  return new Date(Date.UTC(annee, mois, jour, h - decalageParis(annee, mois, jour), min))
}

/** Lever et coucher, en heures décimales de Paris (à 5 minutes près). */
export function leverCoucher(annee: number, mois: number, jour: number, lieu = LILLE): { lever: number; coucher: number } | null {
  let lever: number | null = null
  let coucher: number | null = null
  let avant = positionSoleil(instantParis(annee, mois, jour, 0), lieu).hauteur
  for (let q = 1; q <= 24 * 12; q++) {
    const h = q / 12
    const maintenant = positionSoleil(instantParis(annee, mois, jour, h), lieu).hauteur
    // Bord supérieur du disque et réfraction : le soleil « se lève » vers −0,83°.
    if (avant < -0.83 && maintenant >= -0.83) lever = h
    if (avant >= -0.83 && maintenant < -0.83) coucher = h
    avant = maintenant
  }
  return lever != null && coucher != null ? { lever, coucher } : null
}

/** « 8 h 45 ». */
export function texteHeure(h: number): string {
  const heures = Math.floor(h)
  const minutes = Math.round((h - heures) * 60)
  return minutes === 60 ? `${heures + 1} h` : minutes ? `${heures} h ${String(minutes).padStart(2, '0')}` : `${heures} h`
}

// --- Orientation du plan ---------------------------------------------------------

/** Points cardinaux, en degrés depuis le nord. */
export const CAP: { id: string; label: string; deg: number }[] = [
  { id: 'N', label: 'nord', deg: 0 },
  { id: 'NE', label: 'nord-est', deg: 45 },
  { id: 'E', label: 'est', deg: 90 },
  { id: 'SE', label: 'sud-est', deg: 135 },
  { id: 'S', label: 'sud', deg: 180 },
  { id: 'SO', label: 'sud-ouest', deg: 225 },
  { id: 'O', label: 'ouest', deg: 270 },
  { id: 'NO', label: 'nord-ouest', deg: 315 },
]

/** Direction vers laquelle regarde un mur, vue de dessus : 0 en haut du plan, puis sens horaire. */
const VERS_L_EXTERIEUR: Record<Cote, number> = { n: 0, e: 90, s: 180, o: 270 }

const norm = (deg: number) => ((Math.round(deg) % 360) + 360) % 360

/**
 * La fenêtre de référence pour orienter le plan : celle de la plus grande pièce
 * de vie (séjour d'abord), ou à défaut la première du plan.
 */
export function fenetreReference(plan: Plan): { piece: string; cote: Cote } | null {
  const fenetres = liste(plan.ouvertures).filter((o) => (o.type === 'fenetre' || o.type === 'porte_fenetre') && plan.pieces?.[o.piece])
  if (!fenetres.length) return null
  const surface = (id: string) => {
    const p = plan.pieces![id]
    return p.l * p.p + (p.type === 'sejour' ? 1e7 : 0)
  }
  const f = fenetres.reduce((a, b) => (surface(b.piece) > surface(a.piece) ? b : a))
  return { piece: plan.pieces![f.piece].nom, cote: f.cote }
}

/**
 * Où pointe le nord sur le plan (0 = vers le haut, sens horaire), sachant que
 * des fenêtres percées dans le mur `cote` regardent vers `cap` (en degrés).
 */
export function nordDepuisFenetre(cote: Cote, cap: number): number {
  return norm(VERS_L_EXTERIEUR[cote] - cap)
}

/** L'inverse : vers quel cap regardent les fenêtres percées dans le mur `cote`. */
export function capDeFenetre(cote: Cote, nord: number): number {
  return norm(VERS_L_EXTERIEUR[cote] - nord)
}

/**
 * L'exposition que donne l'annonce (« exposé sud-ouest », « plein sud »,
 * « orientation est »), en degrés depuis le nord ; null si elle n'en dit rien.
 */
export function expositionAnnoncee(texte: string | null | undefined): number | null {
  if (!texte) return null
  const m = texte.match(
    /\b(?:expo(?:s[ée]e?s?|sition)?|orient[ée]e?s?|orientation|plein)\s*(?::\s*)?(?:(?:au|vers\s+l[ae]|vers\s+l['’]|à\s+l['’]|à)\s*)?(?:plein\s+)?(sud[\s-]*ouest|sud[\s-]*est|nord[\s-]*ouest|nord[\s-]*est|sud|nord|est|ouest)\b/i,
  )
  if (!m) return null
  const mot = m[1].toLowerCase().replace(/[\s-]+/g, '-')
  return CAP.find((c) => c.label === mot)?.deg ?? null
}

const ABREGES: Record<string, string> = { N: 'N', NE: 'NE', E: 'E', SE: 'SE', S: 'S', SO: 'SO', SW: 'SO', O: 'O', W: 'O', NO: 'NO', NW: 'NO' }

/** Une direction notée à la main ou à la boussole (« sud-ouest (224°) », « SO », « 135° »), en degrés ; ou null. */
export function capNote(texte: string | null | undefined): number | null {
  if (!texte) return null
  const deg = texte.match(/(\d{1,3}(?:[.,]\d+)?)\s*°/)
  if (deg) {
    const v = Number(deg[1].replace(',', '.'))
    if (v >= 0 && v <= 360) return Math.round(v) % 360
  }
  const mot = texte.toLowerCase().match(/\b(sud[\s-]*ouest|sud[\s-]*est|nord[\s-]*ouest|nord[\s-]*est|sud|nord|est|ouest)\b/)
  if (mot) return CAP.find((c) => c.label === mot[1].replace(/[\s-]+/g, '-'))?.deg ?? null
  const abrege = ABREGES[texte.trim().toUpperCase()]
  return abrege ? (CAP.find((c) => c.id === abrege)?.deg ?? null) : null
}

/** Vers où donne le séjour : mesuré en visite d'abord, sinon d'après le texte de l'annonce. */
export function expositionDe(a: { checklist?: Record<string, boolean | string> | null; texte_source?: string | null }): {
  deg: number
  source: 'visite' | 'annonce'
} | null {
  const notee = a.checklist?.m_exposition
  const mesuree = capNote(typeof notee === 'string' ? notee : null)
  if (mesuree != null) return { deg: mesuree, source: 'visite' }
  const lue = expositionAnnoncee(a.texte_source)
  return lue != null ? { deg: lue, source: 'annonce' } : null
}

/** Le point cardinal le plus proche d'un cap. */
export function nomCap(deg: number): (typeof CAP)[number] {
  return CAP[Math.round(norm(deg) / 45) % 8]
}

/**
 * Direction vers le soleil dans le repère du plan (x vers la droite, y vers le
 * bas) et vers le ciel (z), vecteur unitaire.
 */
export function versLeSoleil(p: Position, nord: number): { x: number; y: number; z: number } {
  // Angle sur le plan, depuis le haut, sens horaire.
  const a = (nord + p.azimut) * RAD
  const h = p.hauteur * RAD
  return { x: Math.sin(a) * Math.cos(h), y: -Math.cos(a) * Math.cos(h), z: Math.sin(h) }
}
