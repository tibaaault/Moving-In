// État des lieux d'entrée : ce qu'il faut regarder pièce par pièce, et la
// lettre pour le faire compléter dans les dix jours (loi du 6 juillet 1989,
// article 3-2).

import type { Annonce, Edl, EtatElement, Membre } from './types'

export interface ElementEdl {
  id: string
  label: string
}

export interface PieceEdl {
  id: string
  label: string
  elements: ElementEdl[]
}

const COMMUNS: ElementEdl[] = [
  { id: 'sol', label: 'Sol' },
  { id: 'murs', label: 'Murs' },
  { id: 'plafond', label: 'Plafond' },
  { id: 'porte', label: 'Porte, poignée, serrure' },
  { id: 'fenetres', label: 'Fenêtres, volets, stores' },
  { id: 'prises', label: 'Prises, interrupteurs' },
  { id: 'eclairage', label: 'Éclairage, points lumineux' },
  { id: 'chauffage', label: 'Radiateur, chauffage' },
]

export const PIECES_EDL: PieceEdl[] = [
  { id: 'entree', label: 'Entrée', elements: [...COMMUNS.filter((e) => e.id !== 'fenetres'), { id: 'interphone', label: 'Interphone, sonnette' }, { id: 'tableau', label: 'Tableau électrique' }] },
  { id: 'sejour', label: 'Séjour', elements: COMMUNS },
  {
    id: 'cuisine',
    label: 'Cuisine',
    elements: [
      ...COMMUNS,
      { id: 'evier', label: 'Évier, robinet' },
      { id: 'plaques', label: 'Plaques, four, hotte' },
      { id: 'placards', label: 'Placards, plan de travail' },
      { id: 'arrivees', label: 'Arrivées et évacuations (lave-linge, lave-vaisselle)' },
    ],
  },
  { id: 'chambre', label: 'Chambre', elements: [...COMMUNS, { id: 'placard', label: 'Placard, penderie' }] },
  { id: 'chambre2', label: 'Chambre 2 / bureau', elements: COMMUNS },
  {
    id: 'sdb',
    label: 'Salle de bain',
    elements: [
      ...COMMUNS.filter((e) => e.id !== 'fenetres'),
      { id: 'douche', label: 'Douche ou baignoire' },
      { id: 'lavabo', label: 'Lavabo, miroir' },
      { id: 'robinetterie', label: 'Robinetterie (pression, eau chaude)' },
      { id: 'joints', label: 'Joints, carrelage' },
      { id: 'vmc', label: 'Aération, VMC' },
    ],
  },
  {
    id: 'wc',
    label: 'WC',
    elements: [
      { id: 'sol', label: 'Sol' },
      { id: 'murs', label: 'Murs, plafond' },
      { id: 'porte', label: 'Porte' },
      { id: 'cuvette', label: 'Cuvette, abattant, chasse d’eau' },
      { id: 'vmc', label: 'Aération' },
    ],
  },
  {
    id: 'balcon',
    label: 'Balcon / terrasse',
    elements: [
      { id: 'sol', label: 'Sol' },
      { id: 'gardecorps', label: 'Garde-corps' },
      { id: 'eclairage', label: 'Éclairage, prise extérieure' },
    ],
  },
  {
    id: 'parking',
    label: 'Parking, cave',
    elements: [
      { id: 'acces', label: 'Porte, badge, télécommande' },
      { id: 'sol', label: 'Sol, marquage' },
      { id: 'eclairage', label: 'Éclairage' },
    ],
  },
]

export const ETATS: { id: EtatElement; label: string }[] = [
  { id: 'bon', label: 'Bon' },
  { id: 'use', label: 'Usé' },
  { id: 'abime', label: 'Abîmé' },
]

export const COMPTEURS: { id: string; label: string; aide?: string }[] = [
  { id: 'elec', label: 'Électricité', aide: 'Index heures pleines / heures creuses s’il y en a deux' },
  { id: 'gaz', label: 'Gaz' },
  { id: 'eau_froide', label: 'Eau froide' },
  { id: 'eau_chaude', label: 'Eau chaude' },
]

export const CONSEILS_EDL: string[] = [
  'Prenez votre temps : l’état des lieux de sortie sera comparé à celui-ci, mot pour mot. Tout ce qui n’y figure pas sera réputé en bon état.',
  'Photographiez chaque pièce, puis chaque défaut de près (trou, tache, éclat, joint noirci). Les photos sont datées.',
  'Testez : allumez chaque lumière, ouvrez chaque robinet, chaque fenêtre, actionnez les volets, la chasse d’eau, les plaques.',
  'Notez les index des compteurs et le nombre de clés et de badges remis.',
  'Refusez « bon état général » : chaque défaut doit être écrit sur le document officiel avant de signer.',
  'Fait par l’agence, votre part est plafonnée à 3 € par m² ; s’il faut un commissaire de justice faute d’accord, son coût est partagé par moitié.',
  'Dans les 10 jours, vous pouvez demander à compléter l’état des lieux ; pour le chauffage, pendant le premier mois de chauffe.',
]

export interface Defaut {
  piece: string
  element: string
  etat: EtatElement
  note?: string
}

/** Ce qui n'est pas en bon état, dans l'ordre des pièces. */
export function defauts(edl: Edl | undefined): Defaut[] {
  const out: Defaut[] = []
  for (const p of PIECES_EDL) {
    const piece = edl?.pieces?.[p.id]
    if (!piece || piece.absente) continue
    for (const e of p.elements) {
      const v = piece.elements?.[e.id]
      if (v?.etat && v.etat !== 'bon') out.push({ piece: p.label, element: e.label, etat: v.etat, note: v.note?.trim() || undefined })
    }
  }
  return out
}

/** Éléments renseignés / éléments à regarder (pièces absentes exclues). */
export function avancementEdl(edl: Edl | undefined): [number, number] {
  let faits = 0
  let total = 0
  for (const p of PIECES_EDL) {
    const piece = edl?.pieces?.[p.id]
    if (piece?.absente) continue
    total += p.elements.length
    faits += p.elements.filter((e) => piece?.elements?.[e.id]?.etat).length
  }
  return [faits, total]
}

/** Toutes les photos de l'état des lieux. */
export function photosEdl(edl: Edl | undefined): string[] {
  return Object.values(edl?.pieces ?? {}).flatMap((p) => p.photos ?? [])
}

/** Dernier jour pour demander un complément : 10 jours après l'état des lieux. */
export function limiteComplement(faitLe: string | undefined): string | null {
  if (!faitLe || !/^\d{4}-\d{2}-\d{2}/.test(faitLe)) return null
  const d = new Date(`${faitLe.slice(0, 10)}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 10)
  return d.toISOString().slice(0, 10)
}

function dateLongue(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

const LIBELLE_ETAT: Record<EtatElement, string> = { bon: 'bon état', use: 'usé', abime: 'abîmé' }

/** Récapitulatif des défauts, à comparer au document officiel. */
export function recapitulatif(a: Annonce): string {
  const liste = defauts(a.edl)
  const lignes = [`État des lieux d’entrée — ${a.titre || 'logement'}${a.ville ? `, ${a.ville}` : ''}`]
  if (a.edl?.fait_le) lignes.push(`Fait le ${dateLongue(a.edl.fait_le)}`)
  lignes.push('')
  if (!liste.length) lignes.push('Aucun défaut relevé.')
  for (const d of liste) lignes.push(`- ${d.piece} · ${d.element} : ${LIBELLE_ETAT[d.etat]}${d.note ? ` (${d.note})` : ''}`)
  const compteurs = COMPTEURS.filter((c) => a.edl?.compteurs?.[c.id]?.trim())
  if (compteurs.length) {
    lignes.push('', 'Compteurs :')
    for (const c of compteurs) lignes.push(`- ${c.label} : ${a.edl!.compteurs![c.id].trim()}`)
  }
  if (a.edl?.cles?.trim()) lignes.push('', `Clés et badges remis : ${a.edl.cles.trim()}`)
  return lignes.join('\n')
}

/** Lettre de demande de complément, à envoyer en recommandé dans les 10 jours. */
export function lettreComplement(a: Annonce, membres: Membre[]): string {
  const liste = defauts(a.edl)
  const fait = a.edl?.fait_le ? `le ${dateLongue(a.edl.fait_le)}` : 'le [date]'
  const adresse = [a.adresse, a.ville].filter(Boolean).join(', ') || '[adresse du logement]'
  const noms = membres.map((m) => m.prenom).join(' et ')
  return [
    `${noms}`,
    adresse,
    '',
    `À l’attention de ${a.contact || '[nom du bailleur ou de l’agence]'}`,
    '',
    'Lettre recommandée avec accusé de réception',
    '',
    'Objet : demande de complément à l’état des lieux d’entrée',
    '',
    'Madame, Monsieur,',
    '',
    `Nous avons pris possession du logement situé ${adresse}, dont l’état des lieux d’entrée a été établi ${fait}.`,
    'Conformément à l’article 3-2 de la loi n° 89-462 du 6 juillet 1989, nous vous demandons de bien vouloir le compléter par les éléments suivants, constatés depuis :',
    '',
    ...(liste.length
      ? liste.map((d) => `- ${d.piece}, ${d.element.toLowerCase()} : ${LIBELLE_ETAT[d.etat]}${d.note ? ` (${d.note})` : ''}`)
      : ['- [décrire chaque défaut : pièce, élément, constat]']),
    '',
    'Vous trouverez ci-joint les photographies correspondantes. Nous vous remercions de nous retourner un exemplaire de cet avenant signé.',
    '',
    'Nous vous prions d’agréer, Madame, Monsieur, nos salutations distinguées.',
    '',
    noms,
  ].join('\n')
}
