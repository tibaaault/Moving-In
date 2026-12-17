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

/** Quartiers de Lille : une annonce « 59000 Wazemmes » est à Lille (loyers encadrés). */
const QUARTIERS_LILLE = [
  'Vieux-Lille', 'Wazemmes', 'Fives', 'Vauban-Esquermes', 'Vauban', 'Esquermes', 'Moulins',
  'Saint-Maurice Pellevoisin', 'Saint-Maurice', 'Pellevoisin', 'Bois-Blancs', 'Lille-Sud',
  'Lille-Centre', 'Faubourg de Béthune', 'Euralille', 'Saint-Michel', 'Gambetta',
  'République', 'Solférino', 'Saint-Sauveur', 'Lille Centre', 'Centre',
]

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']

function jourLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/**
 * Date de disponibilité : « disponible le 01/02/2027 », « libre au 1er
 * février 2027 », « disponibilité : début février », « libre de suite »…
 * Sans année, on prend la prochaine date à venir.
 */
export function dateDisponible(texte: string, jour = jourLocal()): string | undefined {
  const n = normalise(texte)
  // « Entrée » est aussi une pièce (« comprenant entrée, séjour… ») : on
  // essaie chaque mot-clé jusqu'à en trouver un suivi d'une date.
  for (const cle of n.matchAll(/\b(?:disponible|disponibilite|dispo|libre|liberation|entree)\b/g)) {
    const d = dateApres(n.slice(cle.index, cle.index + 60), jour)
    if (d) return d
  }
  return undefined
}

function dateApres(fenetre: string, jour: string): string | undefined {
  if (/\b(?:immediate(?:ment)?|de suite|tout de suite|des maintenant|maintenant)\b/.test(fenetre)) return jour
  const [ay, am] = jour.split('-').map(Number)
  const annee = (mois: number, y?: string) => {
    if (y) return y.length === 2 ? 2000 + Number(y) : Number(y)
    // Sans année : un mois déjà bien passé désigne l'année suivante.
    return mois < am - 1 ? ay + 1 : ay
  }
  let m = fenetre.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (m) return iso(annee(Number(m[2]), m[3]), Number(m[2]), Number(m[1]))
  const mois = MOIS.join('|')
  m = fenetre.match(new RegExp(`(\\d{1,2})(?:er)?\\s+(${mois})(?:\\s+(\\d{4}))?`))
  if (m) {
    const mo = MOIS.indexOf(m[2]) + 1
    return iso(annee(mo, m[3]), mo, Number(m[1]))
  }
  m = fenetre.match(new RegExp(`(debut|courant|mi|fin)?[\\s-]*(${mois})(?:\\s+(\\d{4}))?`))
  if (m) {
    const mo = MOIS.indexOf(m[2]) + 1
    const y = annee(mo, m[3])
    const j = m[1] === 'mi' ? 15 : m[1] === 'fin' ? new Date(Date.UTC(y, mo, 0)).getUTCDate() : 1
    return iso(y, mo, j)
  }
  return undefined
}

function normalise(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'")
}

export function lireAnnonce(brut: string, jour = jourLocal()): AnnonceSaisie {
  // Espaces insécables et fines : très fréquentes dans les prix copiés.
  const t = brut.replace(/[   ]/g, ' ')
  const out: AnnonceSaisie = { texte_source: brut.trim() || null }
  // « 750e/mois » chez les particuliers : un « e » collé au nombre.
  const EUR = String.raw`\s*(?:€|euros?|eur\b|(?<=\d)e(?![a-zà-ÿ]))`

  const url = t.match(/https?:\/\/[^\s<>"]+/)
  if (url) out.url = url[0].replace(/[).,]+$/, '')

  // Surface : un nombre suivi de m² ou m2 (jamais « €/m² »).
  const surf = t.match(/(\d+(?:[.,]\d+)?)\s*m(?:²|2)(?![a-z0-9])/i)
  if (surf) out.surface = nombre(surf[1])

  // Pièces : « 2 pièces », « T2 », « F3 », « studio ».
  const pieces = cherche(
    t,
    /(\d)\s*pi[eè]ces?/i,
    /\b(un|deux|trois|quatre|cinq)\s+pi[eè]ces?/i,
    /\b[TF](\d)\b/,
    /\btype\s+(\d)\b/i,
    /\b(studio)\b/i,
  )
  if (pieces) {
    const mots = ['un', 'deux', 'trois', 'quatre', 'cinq']
    const v = pieces[1].toLowerCase()
    out.pieces = v === 'studio' ? 1 : mots.includes(v) ? mots.indexOf(v) + 1 : Number(v)
  }

  // « 815 € + 80 € de charges » : loyer hors charges, puis charges.
  const somme = t.match(
    new RegExp(MONTANT + EUR + String.raw`\s*(?:/\s*mois\s*)?(?:hc\s*)?\+\s*` + MONTANT + EUR + String.raw`\s*(?:de\s+)?(?:provisions?\s+(?:sur|pour)\s+)?charges`, 'i'),
  )

  // Charges mensuelles (jamais « hors charges : 790 € » ni « 690 € charges comprises »).
  const charges = cherche(
    t,
    new RegExp(String.raw`(?:provisions?\s+(?:sur|pour)\s+charges?|(?<!hors\s)(?<!dont\s)\bcharges(?:\s+(?:mensuelles|locatives|forfaitaires|r[ée]cup[ée]rables))*)\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(String.raw`dont\s+charges\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:/\s*mois\s*)?(?:de\s+)?(?:provisions?\s+(?:sur|pour)\s+)?charges(?!\s*(?:comprises|incluses|cc\b))`, 'i'),
  )
  if (somme) out.charges = montant(somme, 3)
  else if (charges) out.charges = montant(charges)

  // Loyer hors charges, puis charges comprises.
  const hc = cherche(
    t,
    new RegExp(String.raw`loyer\s+(?:mensuel\s+)?(?:hors\s+charges?|hc)\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:(?:/|par)\s*mois\s*)?(?:hc\b|hors\s+charges?)`, 'i'),
  )
  const cc = cherche(
    t,
    new RegExp(String.raw`loyer\s+(?:mensuel\s+)?(?:charges\s+comprises|cc)\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:(?:/|par)\s*mois\s*)?(?:cc\b|charges\s+(?:comprises|incluses)|c\.c\.)`, 'i'),
    new RegExp(String.raw`(?<!de\s)\bloyer\s*(?:mensuel)?\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(String.raw`\btotal\s*(?:mensuel)?\s*:?\s*` + MONTANT + EUR, 'i'),
    new RegExp(MONTANT + EUR + String.raw`\s*(?:/|par)\s*mois`, 'i'),
  )
  const vHc = somme ? montant(somme) : montant(hc)
  let vCc = montant(cc)
  if (vHc == null && vCc == null) {
    // Dernier recours (titre partagé, annonce très courte) : le premier
    // montant plausible qui n'est ni des charges, ni un dépôt, ni des frais.
    for (const m of t.matchAll(new RegExp(MONTANT + EUR + String.raw`(?!\s*(?:/\s*m|par\s+m))`, 'gi'))) {
      const v = montant(m)
      const avant = t.slice(Math.max(0, (m.index ?? 0) - 35), m.index)
      if (v != null && v >= 250 && v <= 3000 && !/charges?|d[ée]p[oô]t|garantie|caution|honoraires|frais|agence|[ée]tat\s+des\s+lieux|dont|suppl[ée]ment/i.test(avant)) {
        vCc = v
        break
      }
    }
  }
  if (vHc != null) out.loyer_hc = vHc
  else if (vCc != null) out.loyer_hc = out.charges != null && out.charges < vCc ? vCc - out.charges : vCc
  if (vHc != null && vCc != null && out.charges == null && vCc > vHc)
    out.charges = vCc - vHc

  const depot = t.match(new RegExp(String.raw`d[ée]p[oô]t\s+de\s+garantie\s*:?\s*` + MONTANT + EUR, 'i'))
  if (depot) out.depot = montant(depot)

  // Honoraires : on préfère la ligne « à la charge du locataire ».
  const honoraires = cherche(
    t,
    new RegExp(String.raw`honoraires[^\n€]{0,60}?locataire[^\n\d]{0,20}` + MONTANT + EUR, 'i'),
    new RegExp(String.raw`(?:honoraires|frais\s+d['’]agence)(?:\s+(?:de\s+location|d['’]agence|de\s+l['’]agence|locataire))?\s*(?:TTC)?\s*:?\s*` + MONTANT + EUR, 'i'),
  )
  if (honoraires) out.frais_agence = montant(honoraires)

  const ref = t.match(/loyer\s+de\s+r[ée]f[ée]rence\s+major[ée]\s*(?:\([^)]*\))?\s*:?\s*(\d+(?:[.,]\d+)?)/i)
  if (ref) out.loyer_ref_majore = nombre(ref[1])

  const dpe = cherche(
    t,
    /(?:DPE|classe\s+[ée]nerg(?:[ée]tique|ie)|consommation\s+[ée]nerg[ée]tique|diagnostic\s+de\s+performance\s+[ée]nerg[ée]tique)\s*(?:\(DPE\))?\s*:?\s*(?:classe\s*)?([A-G])\b/i,
    /\b([A-G])\s*\(?\s*DPE/,
  )
  if (dpe) out.dpe = dpe[1].toUpperCase()

  // Leboncoin écrit « Meublé / Non meublé » avant la valeur : on retire l'intitulé.
  const sansIntitule = t.replace(/meubl[ée]\s*\/\s*non[\s-]meubl[ée]/gi, '')
  // Fiche d'agence : « Meublé : non ».
  const fiche = sansIntitule.match(/\bmeubl[ée]\s*:\s*(oui|non)\b/i)
  if (fiche) out.meuble = fiche[1].toLowerCase() === 'oui'
  else if (/non[\s-]meubl/i.test(sansIntitule) || /\b(?:location|logement|appartement)\s+vide\b/i.test(sansIntitule)) out.meuble = false
  else if (/\bmeubl[ée]e?s?(?![a-zà-ÿ])/i.test(sansIntitule)) out.meuble = true

  let parking: Parking | undefined
  if (/(?:pas|sans)\s+(?:de\s+)?(?:parking|garage|stationnement\s+priv)|places?\s+de\s+parking\s*:?\s*0\b/i.test(t)) parking = 'aucun'
  else if (/(?:location|louer|lou[ée]e?|possibilit[ée])[^.\n]{0,30}(?:parking|\bbox\b|garage|place)[^.\n]{0,30}(?:[àa] proximit[ée]|[àa] c[ôo]t[ée]|dans la rue|voisin|tout proche)|(?:parking|\bbox\b|garage)\s+(?:[àa] louer\s+)?(?:[àa] proximit[ée]|[àa] c[ôo]t[ée]|dans la rue)/i.test(t)) parking = 'a_cote'
  else if (/\bbox\b|garage/i.test(t)) parking = 'box'
  else if (/parking\s+(?:en\s+)?(?:souterrain|sous[\s-]sol)|sous[\s-]sol/i.test(t)) parking = 'souterrain'
  else if (/place\s+de\s+parking|\bparking\b|stationnement\s+priv/i.test(t)) parking = 'exterieur'
  if (parking) out.parking = parking

  // Parking loué en plus : « parking en sous-sol en supplément 70 €/mois »,
  // « garage : 90 € par mois en sus », « + 60 € pour la place de parking ».
  if (parking && parking !== 'aucun') {
    const prix = cherche(
      t,
      new RegExp(String.raw`(?:parking|garage|\bbox\b|place de stationnement)[^.\n€]{0,60}?(?:en\s+)?(?:suppl[ée]ment(?:aire)?|option|sus|plus|\+)\s*(?:de\s*)?:?\s*${MONTANT}\s*(?:€|euros?)`, 'i'),
      new RegExp(String.raw`(?:parking|garage|\bbox\b|place de stationnement)[^.\n€\d]{0,40}:\s*${MONTANT}\s*(?:€|euros?)\s*(?:\/\s*mois|par\s+mois|mensuels?)`, 'i'),
      new RegExp(String.raw`\+\s*${MONTANT}\s*(?:€|euros?)[^.\n]{0,25}(?:parking|garage|\bbox\b|place)`, 'i'),
    )
    const v = montant(prix)
    if (v != null && v >= 10 && v <= 400) out.parking_prix = v
  }

  if (/balcon|terrasse|loggia|jardinet|jardin\s+privatif/i.test(t)) out.balcon = true

  // « cuisine ouverte équipée », « cuisine américaine entièrement équipée »…
  const genre = String.raw`(?:\s+(?:ouverte|am[ée]ricaine|us|s[ée]par[ée]e|ind[ée]pendante|ferm[ée]e|neuve|moderne|r[ée]cente))?`
  const adverbe = String.raw`\s+(?:enti[èe]rement\s+|toute\s+|bien\s+|tout\s+)?`
  if (new RegExp(String.raw`cuisine${genre}\s+(?:non\s+[ée]quip|[àa]\s+[ée]quiper|nue\b|vide\b)`, 'i').test(t)) out.cuisine = 'nue'
  else if (new RegExp(String.raw`cuisine${genre}${adverbe}[ée]quip[ée]e`, 'i').test(t)) out.cuisine = 'equipee'
  else if (new RegExp(String.raw`cuisine${genre}${adverbe}am[ée]nag[ée]e`, 'i').test(t)) out.cuisine = 'amenagee'

  if (/sans\s+ascenseur|pas\s+d['’]ascenseur|ascenseur\s*:?\s*non\b/i.test(t)) out.ascenseur = false
  else if (/\bascenseur\b/i.test(t)) out.ascenseur = true

  const etage = cherche(
    t,
    /(\d+)\s*(?:e|er|ème|è|eme)\s+[ée]tage/i,
    /(rez[\s-]de[\s-]chauss[ée]e|RDC)\b/i,
    /[ée]tage(?:\s+de\s+votre\s+bien)?\s*:?\s*(\d{1,2})\b(?!\s*m)/i,
  )
  if (etage) out.etage = !/^\d+$/.test(etage[1]) || etage[1] === '0' ? 'RDC' : `${Number(etage[1])}e`

  const chauffage = t.match(
    /chauffage\s*(?:individuel|collectif)?\s*(?:au\s+|par\s+|[:-]\s*)?(gaz|[ée]lectrique|collectif|individuel|pompe\s+[àa]\s+chaleur|fioul|r[ée]seau\s+de\s+chaleur|bois)/i,
  )
  if (chauffage) out.chauffage = chauffage[1].toLowerCase().replace('electrique', 'électrique')

  // Ville : d'abord un code postal du Nord suivi du nom, sinon un nom connu.
  const n = normalise(t)
  const motif = (v: string) => new RegExp(`\\b${normalise(v).replace(/[-' ]/g, "[\\s\\-']")}\\b`)
  const cp = t.match(/\b59\d{3}[^\S\n]+([A-ZÀ-Ÿa-zà-ÿ][A-Za-zÀ-ÿœŒ'’\- ]{1,40}?)(?=\s*(?:[\n,.;()|]|\d|$))/)
  if (cp) {
    const nom = normalise(cp[1].trim())
    // « Hellemmes-Lille », « Villeneuve d'Ascq » : on retombe sur le nom connu.
    out.ville = VILLES_CONNUES.find((v) => motif(v).test(nom) && nom.startsWith(normalise(v).slice(0, 4))) ?? cp[1].trim()
  } else {
    const connue = VILLES_CONNUES.find((v) => motif(v).test(n))
    if (connue) out.ville = connue
  }
  // Rue : « 12 rue de la Monnaie », « Boulevard Vauban »… Le nom doit
  // commencer par une majuscule, pour ignorer « se garer dans la rue le soir ».
  const types = ['rue', 'avenue', 'boulevard', 'bd', 'place', 'quai', 'allée', 'impasse', 'chemin', 'square', 'cours', 'résidence']
  const ci = (w: string) => [...w].map((c) => (/[a-zéè]/.test(c) ? `[${c}${c.toUpperCase()}]` : c)).join('')
  const rues = t.matchAll(
    new RegExp(
      String.raw`(?:\b(\d{1,4}(?:\s?(?:bis|ter))?)[,\s]+)?\b(` + types.map(ci).join('|') +
        String.raw`)\s+((?:(?:de\s+la|de\s+l['’]|du|des|de|d['’]|DE\s+LA|DU|DES|DE)\s*)?[A-ZÀ-Ý][A-Za-zÀ-ÿœ'’\-]*(?:[ \-](?:de|du|des|la|le|les|l['’]|d['’]|[A-ZÀ-Ý][A-Za-zÀ-ÿœ'’\-]*))*)`,
      'g',
    ),
  )
  // « Proche de la place… » : un repère, pas l'adresse du logement.
  const estRepere = (m: RegExpMatchArray) =>
    m.index != null &&
    /(?:proche|pr[eè]s|c[oô]t[ée]|face|deux\s+pas|min(?:utes)?|vue)\s+(?:de|du|des|d['’]|à|a|au|sur)?\s*(?:la|l['’]|le)?\s*$/i.test(
      t.slice(Math.max(0, m.index - 30), m.index),
    )
  const rue = [...rues].find((m) => !estRepere(m))

  const quartier = QUARTIERS_LILLE.find((q) => motif(q).test(n))
  if (quartier && (!out.ville || out.ville === 'Lille' || QUARTIERS_LILLE.some((q) => normalise(q) === normalise(out.ville!)))) {
    out.ville = 'Lille'
    out.adresse = `${quartier}, Lille`
  }
  if (rue) {
    let voie = `${rue[1] ? `${rue[1]} ` : ''}${rue[2].charAt(0).toUpperCase()}${rue[2].slice(1).toLowerCase()} ${rue[3]}`.trim()
    // « RUE ROYALE LILLE » : la ville a sa propre case.
    if (out.ville && normalise(voie).endsWith(` ${normalise(out.ville)}`)) voie = voie.slice(0, -out.ville.length - 1)
    out.adresse = voie
  }

  const dispo = dateDisponible(t, jour)
  if (dispo) out.disponible_le = dispo

  // Le quartier dit plus que « Lille » dans le titre.
  out.titre = titreAuto({ ...out, ville: quartier && out.ville === 'Lille' && !/centre/i.test(quartier) ? quartier : out.ville })
  return out
}

export function titreAuto(a: AnnonceSaisie): string {
  const morceaux = [
    a.pieces ? (a.pieces === 1 ? 'Studio' : `T${a.pieces}`) : 'Appartement',
    a.surface ? `${String(a.surface).replace('.', ',')} m²` : null,
    a.ville ?? null,
  ].filter(Boolean)
  return morceaux.join(' · ')
}
