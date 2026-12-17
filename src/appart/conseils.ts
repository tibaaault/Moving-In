// Textes et règles qui dépendent de votre situation : pièces du dossier,
// aides, lettre de présentation, message à l'annonceur, invitation d'agenda.
// Fonctions pures, testées à part.

import { estEncadree, loyerCC } from './calcul'
import type { Annonce, Contrat, Membre, Reglages } from './types'

export const CONTRATS: { id: Contrat; label: string }[] = [
  { id: 'cdi', label: 'CDI' },
  { id: 'alternance', label: 'Alternance' },
  { id: 'cdd', label: 'CDD' },
  { id: 'etudiant', label: 'Étudiant' },
  { id: 'independant', label: 'Indépendant' },
  { id: 'autre', label: 'Autre' },
]

export const ENTREE_DEFAUT = 'janvier ou février 2027'

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** « 2028-09-30 » → « septembre 2028 ». */
export function moisAnnee(iso: string | undefined): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})/)
  if (!m) return null
  const i = Number(m[2]) - 1
  return i >= 0 && i < 12 ? `${MOIS[i]} ${m[1]}` : null
}

/** « janvier ou février 2027 », « mars 2027 », « entre décembre 2026 et février 2027 ». */
export function texteFenetre(f: { du?: string; au?: string } | undefined): string | null {
  const du = f?.du?.match(/^(\d{4})-(\d{2})/)
  const au = f?.au?.match(/^(\d{4})-(\d{2})/)
  if (!du && !au) return null
  if (!au) return `à partir de ${moisAnnee(f!.du)}`
  if (!du) return `au plus tard en ${moisAnnee(f!.au)}`
  const [a1, m1, a2, m2] = [Number(du[1]), Number(du[2]), Number(au[1]), Number(au[2])]
  const ecart = (a2 - a1) * 12 + (m2 - m1)
  if (ecart <= 0) return moisAnnee(f!.du)
  if (ecart === 1 && a1 === a2) return `${MOIS[m1 - 1]} ou ${moisAnnee(f!.au)}`
  return a1 === a2 ? `entre ${MOIS[m1 - 1]} et ${moisAnnee(f!.au)}` : `entre ${moisAnnee(f!.du)} et ${moisAnnee(f!.au)}`
}

/** Ce qu'on écrit aux propriétaires : le texte libre s'il existe, sinon la fenêtre. */
export function texteEntree(reglages: Reglages = {}): string {
  return reglages.entree?.trim() || texteFenetre(reglages.fenetre) || ENTREE_DEFAUT
}

/** Durée d'un contrat en mois entiers, ou null. */
export function dureeMois(debut?: string, fin?: string): number | null {
  if (!debut || !fin) return null
  const a = new Date(debut)
  const b = new Date(fin)
  if (Number.isNaN(+a) || Number.isNaN(+b) || b <= a) return null
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24 * 30.44))
}

function duree(mois: number): string {
  if (mois % 12 === 0) return mois === 12 ? '1 an' : `${mois / 12} ans`
  return `${mois} mois`
}

// --- Dossier ---------------------------------------------------------------

export interface Piece {
  id: string
  label: string
  aide?: string
}

/** Pièces à réunir selon le contrat (décret n° 2015-1437 du 5 novembre 2015). */
export function piecesDossier(contrat: Contrat | undefined, moins30 = false): Piece[] {
  const pieces: Piece[] = [
    { id: 'identite', label: 'Pièce d’identité (recto verso)' },
    { id: 'domicile', label: 'Justificatif de domicile actuel', aide: '3 dernières quittances de loyer, attestation d’hébergement ou taxe foncière' },
  ]
  switch (contrat) {
    case 'alternance':
      pieces.push(
        { id: 'contrat', label: 'Contrat d’apprentissage ou de professionnalisation', aide: 'Il montre la durée et la rémunération : c’est la pièce que le propriétaire regardera en premier' },
        { id: 'scolarite', label: 'Certificat de scolarité ou carte d’étudiant de l’école' },
        { id: 'bulletins', label: '3 derniers bulletins de salaire' },
      )
      break
    case 'etudiant':
      pieces.push({ id: 'scolarite', label: 'Certificat de scolarité ou carte d’étudiant' })
      break
    case 'independant':
      pieces.push(
        { id: 'kbis', label: 'Extrait Kbis ou fiche INSEE (SIRENE)' },
        { id: 'bilans', label: '2 derniers bilans ou attestation de chiffre d’affaires' },
      )
      break
    default:
      pieces.push(
        { id: 'contrat', label: 'Contrat de travail ou attestation employeur', aide: 'Avec la date d’embauche, le poste et la fin de la période d’essai' },
        { id: 'bulletins', label: '3 derniers bulletins de salaire' },
      )
  }
  pieces.push({ id: 'impots', label: 'Dernier avis d’imposition' })
  if (moins30 || contrat === 'alternance')
    pieces.push({ id: 'visale', label: 'Visa Visale', aide: 'À demander sur visale.fr avant de signer le bail : il remplace un garant' })
  else pieces.push({ id: 'garant', label: 'Garant ou Visale si possible', aide: 'Rarement exigé avec un CDI et des revenus de 3 fois le loyer' })
  pieces.push(
    { id: 'rib', label: 'RIB', aide: 'Pour le prélèvement du loyer, à la signature' },
    { id: 'dossierfacile', label: 'Dossier déposé sur DossierFacile', aide: 'Service de l’État : un seul lien à envoyer, documents filigranés' },
  )
  return pieces
}

// --- Aides -----------------------------------------------------------------

export interface Aide {
  id: string
  titre: string
  /** Qui est concerné, en clair. */
  pour: string
  verdict: 'oui' | 'a_verifier'
  resume: string
  details: string[]
  lien: string
}

const salarie = (m: Membre) => ['cdi', 'cdd', 'alternance'].includes(m.situation.contrat ?? '')

export function aides(membres: Membre[]): Aide[] {
  const out: Aide[] = []
  const prenoms = (ms: Membre[]) => ms.map((m) => m.prenom).join(' et ')

  const jeunes = membres.filter((m) => m.situation.moins30)
  const alternants = membres.filter((m) => m.situation.contrat === 'alternance')
  const visale = jeunes.length ? jeunes : alternants
  if (visale.length)
    out.push({
      id: 'visale',
      titre: 'Garantie Visale',
      pour: prenoms(visale),
      verdict: jeunes.length ? 'oui' : 'a_verifier',
      resume: 'Une caution gratuite d’Action Logement : elle remplace le garant et rassure le propriétaire sur une alternance.',
      details: [
        'Ouverte à toute personne de moins de 30 ans, sans condition de ressources ni de contrat.',
        'À demander sur visale.fr avant la signature du bail ; on obtient un « visa » à joindre au dossier.',
        'Le propriétaire doit l’accepter : elle n’est pas cumulable avec une assurance loyers impayés (GLI) de son côté.',
        jeunes.length ? '' : 'Âge à confirmer dans l’onglet « Nous ».',
      ].filter(Boolean),
      lien: 'https://www.visale.fr/',
    })

  for (const m of alternants)
    out.push({
      id: `mobili-${m.user_id}`,
      titre: 'Mobili-Jeune',
      pour: m.prenom,
      verdict: m.situation.moins30 ? 'oui' : 'a_verifier',
      resume: 'Une aide au loyer de 10 à 100 € par mois pour les alternants, versée par Action Logement.',
      details: [
        'Conditions : moins de 30 ans, contrat d’apprentissage ou de professionnalisation dans une entreprise privée non agricole, salaire brut d’au plus 120 % du SMIC.',
        'Jusqu’à 1 100 € par année de formation ; cumulable avec les APL, Visale et l’Avance Loca-Pass.',
        'Demande en ligne sur actionlogement.fr, une fois le bail signé. L’enveloppe est limitée : ne pas tarder.',
      ],
      lien: 'https://www.actionlogement.fr/mobili-jeune',
    })

  const salaries = membres.filter(salarie)
  if (salaries.length)
    out.push({
      id: 'locapass',
      titre: 'Avance Loca-Pass',
      pour: prenoms(salaries),
      verdict: 'a_verifier',
      resume: 'Un prêt à 0 % qui avance le dépôt de garantie (jusqu’à 1 200 €), remboursé petit à petit.',
      details: [
        'Pour les salariés du secteur privé non agricole, alternants compris.',
        'Pour un alternant, seulement si le logement le rapproche de son lieu de travail (c’est votre cas en vous installant près de Villeneuve-d’Ascq).',
        'Demande en ligne sur actionlogement.fr.',
      ],
      lien: 'https://www.actionlogement.fr/l-avance-loca-pass',
    })

  out.push({
    id: 'apl',
    titre: 'APL (CAF)',
    pour: 'Le couple',
    verdict: 'a_verifier',
    resume: 'Selon vos revenus et le loyer, une aide au logement mensuelle est possible.',
    details: [
      'Le droit dépend des ressources des 12 derniers mois du couple et du loyer.',
      'Faites la simulation avec un loyer type avant de choisir : c’est 5 minutes.',
      'La demande se fait après l’emménagement, en ligne.',
    ],
    lien: 'https://www.caf.fr/allocataires/mes-services-en-ligne/faire-une-simulation',
  })

  if (salaries.length)
    out.push({
      id: 'alin',
      titre: 'AL’in : logements Action Logement',
      pour: prenoms(salaries),
      verdict: 'a_verifier',
      resume: 'Des logements à loyer modéré ou intermédiaire réservés aux salariés du privé.',
      details: [
        'Inscription gratuite sur al-in.fr avec le numéro SIRET de l’employeur.',
        'Plafonds de ressources selon le type de logement ; on candidate aux offres publiées.',
      ],
      lien: 'https://al-in.fr/',
    })

  return out
}

// --- Présentation, lettre, message ----------------------------------------

export function presentation(m: Membre): string {
  const s = m.situation
  const chez = s.employeur ? ` chez ${s.employeur}` : ' chez [employeur]'
  const poste = s.poste ? `, ${s.poste}` : ''
  switch (s.contrat) {
    case 'cdi': {
      const depuis = moisAnnee(s.debut)
      return `${m.prenom}${poste}, en CDI${chez}${depuis ? ` depuis ${depuis}` : ''}`
    }
    case 'alternance': {
      const d = dureeMois(s.debut, s.fin)
      const fin = moisAnnee(s.fin)
      const quoi = d ? ` (contrat de ${duree(d)}${fin ? `, jusqu’en ${fin}` : ''})` : fin ? ` jusqu’en ${fin}` : ''
      return `${m.prenom}${poste}, en alternance${chez}${quoi}`
    }
    case 'cdd': {
      const fin = moisAnnee(s.fin)
      return `${m.prenom}${poste}, en CDD${chez}${fin ? ` jusqu’en ${fin}` : ''}`
    }
    case 'etudiant':
      return `${m.prenom}, étudiant(e)${s.employeur ? ` à ${s.employeur}` : ''}`
    case 'independant':
      return `${m.prenom}${poste}, indépendant(e)`
    default:
      return `${m.prenom} : [situation professionnelle]`
  }
}

function revenusPhrase(membres: Membre[], loyer: number | null): string | null {
  if (!membres.length || membres.some((m) => !m.revenu)) return null
  const total = membres.reduce((s, m) => s + (m.revenu ?? 0), 0)
  const fois = loyer ? total / loyer : null
  return `Nos revenus nets cumulés s’élèvent à ${Math.round(total).toLocaleString('fr-FR')} € par mois${
    fois && fois >= 2.5 ? `, soit ${fois.toFixed(1).replace('.', ',')} fois le loyer` : ''
  }.`
}

function prenomsEt(membres: Membre[]): string {
  const p = membres.map((m) => m.prenom)
  return p.length > 1 ? `${p.slice(0, -1).join(', ')} et ${p[p.length - 1]}` : (p[0] ?? '')
}

function phraseVisale(membres: Membre[]): string | null {
  return membres.some((m) => m.situation.moins30 || m.situation.contrat === 'alternance')
    ? '[Notre location peut être couverte par la garantie Visale d’Action Logement, gratuite pour le propriétaire.]'
    : null
}

export function lettre(membres: Membre[], reglages: Reglages = {}, annonce?: Annonce): string {
  const entree = texteEntree(reglages)
  const loyer = annonce ? loyerCC(annonce) : null
  const lignes = [
    'Bonjour,',
    '',
    `Nous sommes ${prenomsEt(membres)}, en couple, et nous cherchons notre premier logement ensemble dans la métropole lilloise, pour une entrée en ${entree}.`,
  ]
  if (annonce)
    lignes.push('', `Votre logement « ${annonce.titre || 'votre annonce'} »${annonce.ville ? ` à ${annonce.ville}` : ''} nous plaît beaucoup : [ce qui vous a plu].`)
  lignes.push('', 'Notre situation :', ...membres.map((m, i) => `- ${presentation(m)}${i === membres.length - 1 ? '.' : ' ;'}`))
  const rev = revenusPhrase(membres, loyer)
  if (rev) lignes.push(rev)
  const visale = phraseVisale(membres)
  if (visale) lignes.push('', visale)
  lignes.push(
    '',
    'Notre dossier complet est disponible sur DossierFacile : [lien].',
    '',
    'Nous sommes soigneux, non-fumeurs et sans animaux, et disponibles pour une visite ou un échange quand cela vous convient.',
    '',
    'Bien cordialement,',
    prenomsEt(membres),
    '[téléphone]',
  )
  return lignes.join('\n')
}

/** Questions à poser d'après ce qui manque à la fiche. */
export function questionsManquantes(a: Annonce): string[] {
  const q: string[] = []
  if (a.parking == null) q.push('Une place de parking (box ou place privée) est-elle incluse ou louable avec le logement ?')
  else if (a.parking === 'exterieur') q.push('La place de parking est-elle dans une résidence fermée ou sécurisée ?')
  else if (a.parking === 'aucun' || (a.parking === 'a_cote' && !a.parking_prix))
    q.push('Connaissez-vous un box ou une place à louer dans l’immeuble ou la rue, et à quel prix ?')
  if (a.charges == null) q.push('À combien s’élèvent les charges, et que comprennent-elles ?')
  if (!a.dpe) q.push('Quelle est la classe énergétique (DPE) du logement ?')
  if (!a.chauffage) q.push('Quel est le mode de chauffage ?')
  if (!a.disponible_le) q.push('À partir de quelle date le logement est-il disponible ?')
  if (a.meuble == null) q.push('Le logement est-il loué vide ?')
  if (estEncadree(a.ville) && !a.loyer_ref_majore) q.push('Quel est le loyer de référence majoré indiqué pour ce logement ?')
  return q
}

export function messageAnnonceur(a: Annonce, membres: Membre[], moi: Membre, reglages: Reglages = {}): string {
  const entree = texteEntree(reglages)
  const lignes = [
    'Bonjour,',
    '',
    `Votre annonce « ${a.titre || 'logement'} »${a.ville ? ` à ${a.ville}` : ''} nous intéresse beaucoup : est-elle toujours disponible ?`,
    '',
    `Nous sommes un couple : ${membres.map(presentation).join(' ; ')}. Nous cherchons pour ${entree}.`,
  ]
  const rev = revenusPhrase(membres, loyerCC(a))
  if (rev) lignes.push(rev)
  lignes.push('', 'Serait-il possible de le visiter ? Nous sommes disponibles [vos créneaux].')
  const q = questionsManquantes(a)
  if (q.length) lignes.push('', 'Quelques questions :', ...q.map((x) => `- ${x}`))
  lignes.push('', 'Notre dossier est complet et peut vous être envoyé tout de suite.', '', 'Bien cordialement,', moi.prenom, '[téléphone]')
  return lignes.join('\n')
}

/** Relance courte, quelques jours après un premier message resté sans réponse. */
export function messageRelance(a: Annonce, moi: Membre): string {
  return [
    'Bonjour,',
    '',
    `Je me permets de revenir vers vous au sujet de votre annonce « ${a.titre || 'logement'} »${a.ville ? ` à ${a.ville}` : ''}. Est-elle toujours disponible ?`,
    'Nous restons très intéressés et pouvons visiter rapidement, à vos horaires. Notre dossier est prêt.',
    '',
    'Bien cordialement,',
    moi.prenom,
  ].join('\n')
}

// --- Agenda ----------------------------------------------------------------

function ics2(n: number) {
  return String(n).padStart(2, '0')
}

export function echappe(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`)
}

/** Fichier .ics d'une visite (heure locale, durée 45 minutes). */
export function invitationVisite(a: Annonce, maintenant = new Date()): string | null {
  if (!a.visite_le) return null
  const d = new Date(a.visite_le)
  if (Number.isNaN(+d)) return null
  const fmt = (x: Date) =>
    `${x.getFullYear()}${ics2(x.getMonth() + 1)}${ics2(x.getDate())}T${ics2(x.getHours())}${ics2(x.getMinutes())}00`
  const fin = new Date(d.getTime() + 45 * 60 * 1000)
  const stamp = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lieu = [a.adresse, a.ville].filter(Boolean).join(', ')
  const description = [a.url, a.contact ? `Contact : ${a.contact}` : null].filter(Boolean).join('\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Moving In//FR',
    'BEGIN:VEVENT',
    `UID:visite-${a.id}@moving-in`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${fmt(d)}`,
    `DTEND:${fmt(fin)}`,
    `SUMMARY:${echappe(`Visite : ${a.titre || 'appartement'}`)}`,
    lieu ? `LOCATION:${echappe(lieu)}` : null,
    description ? `DESCRIPTION:${echappe(description)}` : null,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Visite dans une heure',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n')
}

/** Deux annonces identiques : même lien (sans paramètres) ou même titre et même prix. */
export function doublon(a: { url?: string | null; titre?: string | null; loyer_hc?: number | null }, annonces: Annonce[], sauf?: string): Annonce | null {
  const norm = (u: string | null | undefined) => (u ? u.split(/[?#]/)[0].replace(/\/$/, '').toLowerCase() : '')
  const u = norm(a.url)
  return (
    annonces.find(
      (x) =>
        x.id !== sauf &&
        ((u && norm(x.url) === u) ||
          (a.titre && a.loyer_hc != null && x.titre === a.titre && x.loyer_hc === a.loyer_hc)),
    ) ?? null
  )
}
