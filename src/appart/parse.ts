// Lecture d'une annonce collée telle quelle (Leboncoin, SeLoger, PAP,
// Bien'ici, agence…). On ne cherche pas la perfection : pré-remplir la
// fiche fait gagner l'essentiel du temps, et tout reste corrigeable.

import type { AnnonceSaisie, Parking } from './types'

function nombre(s: string | undefined): number | undefined {
  if (!s) return undefined
  const n = Number(s.replace(/[\s.](?=\d{3}\b)/g, '').replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

/** Un montant : « 1 250 », « 1.250 », « 850,50 ». */
const MONTANT = String.raw`(\d{1,3}(?:[ .]\d{3})+|\d+)(?:,(\d{1,2}))?`

function montant(m: RegExpMatchArray | null, i = 1): number | undefined {
  if (!m) return undefined
  const entier = nombre(m[i])
  if (entier == null) return undefined
  return m[i + 1] ? entier + Number(`0.${m[i + 1]}`) : entier
}

function cherche(texte: string, ...motifs: RegExp[]): RegExpMatchArray | null {
  for (const re of motifs) {
    const m = texte.match(re)
    if (m) return m
  }
  return null
}

const VILLES_CONNUES = [
  'Villeneuve-d’Ascq', 'Camphin-en-Pévèle', 'Marcq-en-Barœul', 'Mons-en-Barœul',
  'La Madeleine', 'Lambersart', 'Hellemmes', 'Lomme', 'Baisieux', 'Cysoing',
  'Lezennes', 'Ronchin', 'Wasquehal', 'Croix', 'Sainghin-en-Mélantois',
  'Gruson', 'Bouvines', 'Willems', 'Anstaing', 'Tressin', 'Chéreng',
  'Forest-sur-Marque', 'Lille',
]

function normalise(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'")
}

export function lireAnnonce(brut: string): AnnonceSaisie {
  // Espaces insécables et fines : très fréquentes dans les prix copiés.
  const t = brut.replace(/[   ]/g, ' ')
  const out: AnnonceSaisie = { texte_source: brut.trim() || null }
  const EUR = String.raw`\s*(?:€|euros?|eur\b)`

  const url = t.match(/https?:\/\/[^\s<>"]+/)
  if (url) out.url = url[0].replace(/[).,]+$/, '')

  // Surface : un nombre suivi de m² ou m2 (jamais « €/m² »).
  const surf = t.match(/(\d+(?:[.,]\d+)?)\s*m(?:²|2)(?![a-z0-9])/i)
  if (surf) out.surface = nombre(surf[1])

  // Pièces : « 2 pièces », « T2 », « F3 », « studio ».
  const pieces = cherche(t, /(\d)\s*pi[eè]ces?/i, /\b[TF](\d)\b/, /\b(studio)\b/i)
  if (pieces) out.pieces = /studio/i.test(pieces[1]) ? 1 : Number(pieces[1])

  // Charges mensuelles.
  const charges = cherche(
    t,
    new RegExp(String.raw`(?:dont|provisions?\s+(?:sur|pour)\s+charges?|charges(?:\s+mensuelles)?(?:\s+locatives)?)\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:de\s+)?(?:provisions?\s+(?:sur|pour)\s+)?charges`, 'i'),
  )
  if (charges) out.charges = montant(charges)

  // Loyer hors charges, puis charges comprises.
  const hc = cherche(
    t,
    new RegExp(String.raw`loyer\s+(?:mensuel\s+)?(?:hors\s+charges?|hc)\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:/\s*mois\s*)?(?:hc\b|hors\s+charges?)`, 'i'),
  )
  const cc = cherche(
    t,
    new RegExp(String.raw`loyer\s+(?:mensuel\s+)?(?:charges\s+comprises|cc)\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:/\s*mois\s*)?(?:cc\b|charges\s+comprises|c\.c\.)`, 'i'),
    new RegExp(String.raw`loyer\s*(?:mensuel)?\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:/|par)\s*mois`, 'i'),
  )
  const vHc = montant(hc)
  const vCc = montant(cc)
  if (vHc != null) out.loyer_hc = vHc
  else if (vCc != null) out.loyer_hc = out.charges != null ? vCc - out.charges : vCc
  if (vHc != null && vCc != null && out.charges == null && vCc > vHc)
    out.charges = vCc - vHc

  const depot = t.match(new RegExp(String.raw`d[ée]p[oô]t\s+de\s+garantie\s*:?\s*` + MONTANT + EUR, 'i'))
  if (depot) out.depot = montant(depot)

  // Honoraires : on préfère la ligne « à la charge du locataire ».
  const honoraires = cherche(
    t,
    new RegExp(String.raw`honoraires[^\n€]{0,60}?locataire[^\n\d]{0,20}` + MONTANT + EUR, 'i'),
    new RegExp(String.raw`(?:honoraires|frais\s+d'agence|frais\s+d’agence)\s*(?:TTC)?\s*:?\s*` + MONTANT + EUR, 'i'),
  )
  if (honoraires) out.frais_agence = montant(honoraires)

  const ref = t.match(/loyer\s+de\s+r[ée]f[ée]rence\s+major[ée]\s*(?:\([^)]*\))?\s*:?\s*(\d+(?:[.,]\d+)?)/i)
  if (ref) out.loyer_ref_majore = nombre(ref[1])

  const dpe = cherche(
    t,
    /(?:DPE|classe\s+[ée]nerg[ée]tique|consommation\s+[ée]nerg[ée]tique|diagnostic\s+de\s+performance\s+[ée]nerg[ée]tique)\s*(?:\(DPE\))?\s*:?\s*(?:classe\s*)?([A-G])\b/i,
    /\b([A-G])\s*\(?\s*DPE/,
  )
  if (dpe) out.dpe = dpe[1].toUpperCase()

  if (/non[\s-]meubl/i.test(t) || /\bvide\b/i.test(t)) out.meuble = false
  else if (/\bmeubl[ée]e?s?(?![a-zà-ÿ])/i.test(t)) out.meuble = true

  let parking: Parking | undefined
  if (/(?:pas|sans)\s+(?:de\s+)?(?:parking|garage|stationnement\s+priv)/i.test(t)) parking = 'aucun'
  else if (/\bbox\b|garage/i.test(t)) parking = 'box'
  else if (/parking\s+(?:en\s+)?(?:souterrain|sous[\s-]sol)|sous[\s-]sol/i.test(t)) parking = 'souterrain'
  else if (/place\s+de\s+parking|\bparking\b|stationnement\s+priv/i.test(t)) parking = 'exterieur'
  if (parking) out.parking = parking

  if (/balcon|terrasse|loggia/i.test(t)) out.balcon = true

  if (/cuisine\s+(?:enti[èe]rement\s+|toute\s+)?[ée]quip[ée]e|cuisine\s+us\s+[ée]quip/i.test(t)) out.cuisine = 'equipee'
  else if (/cuisine\s+(?:enti[èe]rement\s+)?am[ée]nag[ée]e/i.test(t)) out.cuisine = 'amenagee'

  if (/sans\s+ascenseur|pas\s+d['’]ascenseur/i.test(t)) out.ascenseur = false
  else if (/\bascenseur\b/i.test(t)) out.ascenseur = true

  const etage = cherche(t, /(\d+)\s*(?:e|er|ème|è|eme)\s+[ée]tage/i, /(rez[\s-]de[\s-]chauss[ée]e|RDC)\b/i)
  if (etage) out.etage = /^\d+$/.test(etage[1]) ? `${etage[1]}e` : 'RDC'

  const chauffage = t.match(
    /chauffage\s*(?:individuel|collectif)?\s*(?:au\s+|par\s+|[:-]\s*)?(gaz|[ée]lectrique|collectif|individuel|pompe\s+[àa]\s+chaleur|fioul|r[ée]seau\s+de\s+chaleur|bois)/i,
  )
  if (chauffage) out.chauffage = chauffage[1].toLowerCase().replace('electrique', 'électrique')

  // Ville : d'abord un code postal du Nord suivi du nom, sinon un nom connu.
  const cp = t.match(/\b59\d{3}\s+([A-ZÀ-Ÿa-zà-ÿ][A-Za-zÀ-ÿœŒ'’\- ]{1,40}?)(?=\s*(?:[\n,.;()|]|\d|$))/)
  if (cp) out.ville = cp[1].trim()
  else {
    const n = normalise(t)
    const connue = VILLES_CONNUES.find((v) => new RegExp(`\\b${normalise(v).replace(/[-']/g, '[\\s\\-\']')}\\b`).test(n))
    if (connue) out.ville = connue
  }
  if (out.ville && /vieux[\s-]lille/i.test(t)) out.adresse = 'Vieux-Lille, Lille'

  const dispo = t.match(/disponible\s+(?:le|à\s+partir\s+du|au)\s+(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/i)
  if (dispo) {
    const y = dispo[3].length === 2 ? `20${dispo[3]}` : dispo[3]
    out.disponible_le = `${y}-${dispo[2].padStart(2, '0')}-${dispo[1].padStart(2, '0')}`
  }

  out.titre = titreAuto(out)
  return out
}

export function titreAuto(a: AnnonceSaisie): string {
  const morceaux = [
    a.pieces ? (a.pieces === 1 ? 'Studio' : `T${a.pieces}`) : 'Appartement',
    a.surface ? `${a.surface} m²` : null,
    a.ville ?? null,
  ].filter(Boolean)
  return morceaux.join(' · ')
}
