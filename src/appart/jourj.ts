// Le jour du déménagement : le volume à transporter et le camion qu'il faut,
// les panneaux de couleur à coller sur les portes du nouveau logement (avec
// le plan pour savoir où va chaque couleur), le kit du premier soir.

import { couleurPiece, PIECES_CARTON, scotchPiece, texteSur } from './cartons'
import { liste, murs, type Plan, type TypePiece } from './plan'
import type { Achat, Carton } from './types'

/** Un carton standard (55 × 35 × 30 cm), en m³. */
export const VOLUME_CARTON = 0.06
/** Ce que l'on ne met pas en carton : sacs, plantes, vélo, étendoir… */
export const VRAC = 0.15
/** On ne remplit jamais un camion à 100 % : portes, roues, meubles qui ne s'emboîtent pas. */
export const REMPLISSAGE = 0.8
/** Pour estimer avant d'avoir numéroté les cartons : deux personnes qui quittent chacune un petit logement. */
export const CARTONS_PAR_PERSONNE = 15

/** Volumes typiques (m³), dans l'ordre où les noms sont essayés. Ce qui n'y est pas part en carton. */
const VOLUMES: { nom: RegExp; v: number }[] = [
  { nom: /canap[ée]|clic-?clac|convertible|banquette/i, v: 2 },
  { nom: /matelas/i, v: 0.6 },
  { nom: /sommier|cadre de lit|^lit\b|\blit (?:double|simple|\d)/i, v: 1 },
  { nom: /armoire|penderie|dressing/i, v: 1.5 },
  { nom: /cong[ée]lateur|r[ée]frig[ée]rateur|frigo/i, v: 0.8 },
  { nom: /lave-?linge|lave-?vaisselle|s[èe]che-?linge|machine [àa] laver/i, v: 0.5 },
  { nom: /biblioth[èe]que|[ée]tag[èe]re/i, v: 0.6 },
  { nom: /commode|buffet|meuble tv|meuble de|rangement/i, v: 0.6 },
  { nom: /bureau/i, v: 0.6 },
  { nom: /chevet/i, v: 0.15 },
  { nom: /table basse/i, v: 0.3 },
  { nom: /table/i, v: 0.8 },
  { nom: /chaise|tabouret/i, v: 0.2 },
  { nom: /fauteuil/i, v: 0.8 },
  { nom: /v[ée]lo/i, v: 0.6 },
  { nom: /micro-?ondes|\bfour\b/i, v: 0.15 },
  { nom: /t[ée]l[ée]vision|t[ée]l[ée]\b|\btv\b|[ée]cran/i, v: 0.2 },
  { nom: /aspirateur/i, v: 0.1 },
  { nom: /miroir|tapis/i, v: 0.1 },
]

const arrondi1 = (n: number) => Math.round(n * 10) / 10

/** Le volume d'un meuble, en m³ : ses dimensions s'il les a toutes, sinon un ordre de grandeur selon son nom ; null s'il part en carton. */
export function volumeMeuble(a: Pick<Achat, 'nom' | 'dimensions'>): number | null {
  const d = a.dimensions
  if (d && d.l >= 5 && d.p >= 5 && d.h && d.h >= 1) return Math.max(0.05, (d.l * d.p * d.h) / 1e6)
  const v = VOLUMES.find((x) => x.nom.test(a.nom))?.v
  if (v != null) return v
  if (d && d.l >= 5 && d.p >= 5) return Math.max(0.05, (d.l * d.p * 80) / 1e6)
  return null
}

export interface Camion {
  /** Volume utile, en m³ (0 : la voiture). */
  m3: number
  nom: string
  note: string
}

export const CAMIONS: Camion[] = [
  { m3: 3, nom: 'Une voiture ou un petit utilitaire (3 m³)', note: 'Quelques allers-retours suffisent.' },
  { m3: 6, nom: 'Un fourgon de 6 m³', note: 'Permis B, se gare comme une grosse voiture.' },
  { m3: 12, nom: 'Un camion de 12 m³', note: 'Permis B. Le plus courant pour un T2 : lit, canapé, électroménager et cartons.' },
  { m3: 20, nom: 'Un camion de 20 m³', note: 'Permis B, souvent avec hayon. Encombrant dans les rues étroites.' },
]

export interface Volume {
  cartons: number
  /** Les cartons sont-ils estimés (moins de numérotés que l'estimation) ? */
  cartonsEstimes: boolean
  /** Combien sont déjà numérotés. */
  numerotes: number
  volumeCartons: number
  meubles: { nom: string; v: number; dimensions: boolean }[]
  volumeMeubles: number
  vrac: number
  total: number
  camion: Camion
  /** Allers-retours avec ce camion (1 le plus souvent ; plus si même le plus grand ne suffit pas). */
  voyages: number
  /** Cartons par lieu de départ (« chez »), les sans-lieu à part. */
  parLieu: { chez: string | null; n: number }[]
}

/**
 * Ce qu'il y a à transporter : les cartons (numérotés, sinon une estimation),
 * les meubles de la liste « Meubler » que l'on a déjà ou que l'on a achetés,
 * plus une part de vrac ; et le plus petit camion où cela tient.
 */
export function volumeDemenagement(cartons: Pick<Carton, 'chez'>[], achats: Pick<Achat, 'nom' | 'statut' | 'dimensions'>[], personnes = 2): Volume {
  // On réserve le camion avant d'avoir tout emballé : au moins l'estimation.
  const estimation = CARTONS_PAR_PERSONNE * Math.max(1, personnes)
  const cartonsEstimes = cartons.length < estimation
  const n = Math.max(cartons.length, estimation)
  const volumeCartons = n * VOLUME_CARTON
  const meubles = achats
    .filter((a) => a.statut === 'deja' || a.statut === 'achete')
    .map((a) => ({ nom: a.nom, v: volumeMeuble(a), dimensions: !!a.dimensions?.h }))
    .filter((m): m is { nom: string; v: number; dimensions: boolean } => m.v != null)
    .sort((a, b) => b.v - a.v || a.nom.localeCompare(b.nom))
  const volumeMeubles = meubles.reduce((s, m) => s + m.v, 0)
  const vrac = (volumeCartons + volumeMeubles) * VRAC
  const total = volumeCartons + volumeMeubles + vrac
  const camion = CAMIONS.find((c) => c.m3 * REMPLISSAGE >= total) ?? CAMIONS[CAMIONS.length - 1]
  const voyages = Math.max(1, Math.ceil(total / (camion.m3 * REMPLISSAGE)))
  const lieux = new Map<string | null, number>()
  for (const c of cartons) lieux.set(c.chez ?? null, (lieux.get(c.chez ?? null) ?? 0) + 1)
  const parLieu = [...lieux].map(([chez, k]) => ({ chez, n: k })).sort((a, b) => (a.chez == null ? 1 : b.chez == null ? -1 : b.n - a.n || a.chez.localeCompare(b.chez)))
  return {
    cartons: n,
    cartonsEstimes,
    numerotes: cartons.length,
    volumeCartons: arrondi1(volumeCartons),
    meubles: meubles.map((m) => ({ ...m, v: arrondi1(m.v) })),
    volumeMeubles: arrondi1(volumeMeubles),
    vrac: arrondi1(vrac),
    total: arrondi1(total),
    camion,
    voyages,
    parLieu,
  }
}

/** « 1,9 m³ » */
export const m3 = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0m³`

// --- Le kit du premier soir et le camion --------------------------------------------

export const KIT: { id: string; label: string }[] = [
  { id: 'kit_papiers', label: 'Papiers : bail, pièces d’identité, attestation d’assurance' },
  { id: 'kit_chargeurs', label: 'Chargeurs de téléphone et une multiprise' },
  { id: 'kit_lumiere', label: 'Ampoules et une lampe frontale (les plafonniers sont souvent nus)' },
  { id: 'kit_outils', label: 'Tournevis, clés Allen, cutter, rouleau de scotch' },
  { id: 'kit_lit', label: 'Draps, couette et oreillers pour la première nuit' },
  { id: 'kit_toilette', label: 'Papier toilette, savon, serviettes, brosses à dents' },
  { id: 'kit_cafe', label: 'Bouilloire, deux tasses, café ou thé' },
  { id: 'kit_manger', label: 'De quoi manger sans cuisiner, et de l’eau' },
  { id: 'kit_sante', label: 'Médicaments et trousse de secours' },
  { id: 'kit_habits', label: 'Les habits du lendemain (on travaille !)' },
  { id: 'kit_menage', label: 'Sacs-poubelle, éponge, produit ménager' },
]

export const CHARGEMENT: { titre: string; texte: string }[] = [
  { titre: 'Au fond, contre la cabine', texte: 'Le frigo et le lave-linge debout, puis les meubles lourds. Le frigo voyage debout et attend quelques heures avant d’être rebranché.' },
  { titre: 'Le long des parois', texte: 'Matelas, sommier, plateaux de table, debout et sanglés.' },
  { titre: 'Les cartons', texte: 'Les lourds en bas (livres, vaisselle), les légers dessus, les « fragile » tout en haut. Calez les trous avec les sacs de linge.' },
  { titre: 'En dernier, près des portes', texte: 'Le kit du premier soir et les cartons « à ouvrir en premier » : ils sortent en premier.' },
  { titre: 'À l’arrivée', texte: 'Un panneau de couleur sur chaque porte : chacun pose le carton dans la pièce de sa couleur, sans demander.' },
]

// --- Panneaux de porte ----------------------------------------------------------------

/** La pièce des cartons qui correspond à une pièce du plan, s'il y en a une. */
export const PIECE_CARTON_DU_PLAN: Partial<Record<TypePiece, string>> = {
  sejour: 'Salon',
  chambre: 'Chambre',
  cuisine: 'Cuisine',
  sdb: 'Salle de bain',
  entree: 'Entrée',
}

export interface Panneau {
  piece: string
  couleur: string
  scotch: string
  numeros: number[]
  /** Où se trouve cette pièce sur le plan, si on l'a : « Chambre 2 », « Séjour (coin cuisine) ». */
  ou: string[]
}

/** Un panneau par pièce qui attend des cartons (toutes les pièces s'il n'y en a pas encore). */
export function panneaux(cartons: Pick<Carton, 'numero' | 'piece'>[], plan?: Plan | null): Panneau[] {
  const pieces = liste(plan?.pieces)
  const cuisineOuverte = !pieces.some((p) => p.type === 'cuisine') && liste(plan?.meubles).some((m) => m.type === 'evier')
  const ou = (nom: string) => {
    const l = pieces.filter((p) => PIECE_CARTON_DU_PLAN[p.type] === nom).map((p) => p.nom)
    if (nom === 'Cuisine' && cuisineOuverte) l.push(...pieces.filter((p) => p.type === 'sejour').map((p) => `${p.nom} (coin cuisine)`))
    return l
  }
  const avecCartons = new Set(cartons.map((c) => c.piece))
  const choisies = cartons.length ? [...PIECES_CARTON.filter((p) => avecCartons.has(p.nom)), ...[...avecCartons].filter((p) => !PIECES_CARTON.some((x) => x.nom === p)).map((nom) => ({ nom, couleur: couleurPiece(nom), scotch: scotchPiece(nom) }))] : PIECES_CARTON
  return choisies.map((p) => ({
    piece: p.nom,
    couleur: p.couleur,
    scotch: p.scotch,
    numeros: cartons
      .filter((c) => c.piece === p.nom)
      .map((c) => c.numero)
      .sort((a, b) => a - b),
    ou: ou(p.nom),
  }))
}

const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * Le plan vu de dessus, chaque pièce de la couleur de ses cartons, pour
 * savoir où va quoi ; seulement les couleurs données (toutes par défaut).
 */
export function svgArrivee(plan: Plan, couleurs?: string[]): string | null {
  const pieces = liste(plan.pieces)
  if (!pieces.length) return null
  const x1 = Math.min(...pieces.map((p) => p.x))
  const y1 = Math.min(...pieces.map((p) => p.y))
  const x2 = Math.max(...pieces.map((p) => p.x + p.l))
  const y2 = Math.max(...pieces.map((p) => p.y + p.p))
  const marge = 30
  const police = Math.max(18, Math.min(40, (x2 - x1) / 22))
  const evier = liste(plan.meubles).find((m) => m.type === 'evier')
  const colore = (nom: string | undefined): nom is string => nom != null && (!couleurs || couleurs.includes(nom))
  const cuisineOuverte = !pieces.some((p) => p.type === 'cuisine') && evier && colore('Cuisine')
  const rects = pieces
    .map((p) => {
      const nom = PIECE_CARTON_DU_PLAN[p.type]
      const fond = colore(nom) ? couleurPiece(nom) : '#ffffff'
      const texte = colore(nom) ? texteSur(fond) : '#555555'
      const taille = Math.min(police, (p.l - 16) / (0.62 * p.nom.length), p.p / 3)
      const etiquette = taille >= 9 ? `<text x="${p.x + p.l / 2}" y="${p.y + p.p / 2}" font-size="${taille.toFixed(1)}" fill="${texte}" text-anchor="middle" dominant-baseline="middle" font-weight="700">${echapper(p.nom)}</text>` : ''
      return `<rect x="${p.x}" y="${p.y}" width="${p.l}" height="${p.p}" fill="${fond}"/>${etiquette}`
    })
    .join('')
  let coin = ''
  if (cuisineOuverte) {
    // La pastille sur l'évier, rentrée dans la pièce pour ne pas déborder du mur.
    const r = police * 1.3
    const sejour = pieces.find((p) => evier.x >= p.x && evier.x <= p.x + p.l && evier.y >= p.y && evier.y <= p.y + p.p)
    const dans = (v: number, a: number, b: number) => (b - a < 2 * r ? (a + b) / 2 : Math.min(Math.max(v, a + r + 6), b - r - 6))
    const cx = sejour ? dans(evier.x, sejour.x, sejour.x + sejour.l) : evier.x
    const cy = sejour ? dans(evier.y, sejour.y, sejour.y + sejour.p) : evier.y
    coin = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${couleurPiece('Cuisine')}" stroke="#ffffff" stroke-width="4"/><text x="${cx}" y="${cy}" font-size="${police * 0.55}" fill="#ffffff" text-anchor="middle" dominant-baseline="middle" font-weight="700">Cuisine</text>`
  }
  const traits = murs(plan)
    .filter((w) => w.z1 === 0 && w.z2 >= 150)
    .map((w) => {
      const [a, b, c, d] = w.o === 'h' ? [w.a, w.c, w.b, w.c] : [w.c, w.a, w.c, w.b]
      return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x1 - marge} ${y1 - marge} ${x2 - x1 + 2 * marge} ${y2 - y1 + 2 * marge}" role="img" aria-label="Plan : où va chaque couleur">${rects}<g stroke="#222" stroke-width="10" stroke-linecap="square">${traits}</g>${coin}</svg>`
}

/**
 * Les pages à imprimer : le plan en couleurs (si on l'a) puis un panneau A4
 * paysage par pièce, à scotcher sur la porte, avec les numéros attendus.
 */
export function pagePanneaux(ps: Panneau[], plan?: Plan | null): string {
  const svg = plan ? svgArrivee(plan, ps.map((p) => p.piece)) : null
  const pages = ps
    .map(
      (p) => `<section class="p" style="background:${p.couleur};color:${texteSur(p.couleur)}">
  <div class="nom">${echapper(p.piece)}</div>
  <div class="sc">Scotch ${echapper(p.scotch)}${p.ou.length ? ` · ${echapper(p.ou.join(', '))}` : ''}</div>
  ${p.numeros.length ? `<div class="nums">Cartons ${p.numeros.join(' · ')}</div>` : ''}
</section>`,
    )
    .join('\n')
  const legende = ps
    .map((p) => `<li><i style="background:${p.couleur}"></i><span><b>${echapper(p.piece)}</b>${p.ou.length ? ` → ${echapper(p.ou.join(', '))}` : ''}${p.numeros.length ? `<small>${p.numeros.length} carton${p.numeros.length > 1 ? 's' : ''}</small>` : ''}</span></li>`)
    .join('')
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Panneaux de porte</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: system-ui, sans-serif; color: #111; }
  .aide { font-size: 12pt; margin: 6mm 10mm; }
  .plan { height: 210mm; padding: 10mm; display: flex; gap: 10mm; break-after: page; }
  .plan svg { flex: 1; height: 100%; }
  .plan h1 { font-size: 22pt; margin: 0 0 4mm; }
  .plan ul { list-style: none; padding: 0; margin: 0; font-size: 12pt; line-height: 1.35; }
  .plan li { display: flex; gap: 3mm; align-items: flex-start; margin-bottom: 4mm; }
  .plan i { flex: none; width: 7mm; height: 7mm; border-radius: 50%; }
  .plan small { display: block; color: #555; }
  .p { height: 210mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 12mm; break-after: page; }
  .p:last-child { break-after: auto; }
  .nom { font-size: 96pt; font-weight: 900; text-transform: uppercase; line-height: 1; letter-spacing: .02em; }
  .sc { font-size: 24pt; margin-top: 8mm; font-weight: 600; }
  .nums { font-size: 20pt; margin-top: 10mm; max-width: 250mm; line-height: 1.4; }
  @media print { .aide { display: none; } }
</style></head>
<body>
<p class="aide">Imprimez ces pages en couleur (A4 paysage) et scotchez chaque panneau sur la porte de sa pièce, le plan dans l’entrée.</p>
${svg ? `<section class="plan"><div style="flex:0 0 75mm"><h1>Où va chaque couleur</h1><ul>${legende}</ul></div>${svg}</section>` : ''}
${pages}
</body></html>`
}
