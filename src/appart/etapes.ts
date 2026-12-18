// Où on en est : la date d'emménagement visée, ce qu'il reste à faire et
// pour quand. Tout est calculé à partir des données du foyer, sans rien
// enregistrer de plus.

import { envoiAuPlusTard, moisPreavis } from './bail'
import { fenetre } from './calcul'
import { echappe, piecesDossier } from './conseils'
import { TACHES } from './regles'
import type { Annonce, Membre, Reglages } from './types'

export type Section = 'dossier' | 'aides' | 'chercher' | 'secteurs' | 'bail' | 'demenagement' | 'cartons' | 'jourj' | 'meubler' | 'deco'

const JOUR = 86_400_000

/** Date du jour, à l'heure locale (AAAA-MM-JJ). */
export function aujourdhui(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ajouterJours(iso: string, n: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function ecartJours(de: string, a: string): number {
  return Math.round((Date.parse(`${a.slice(0, 10)}T12:00:00Z`) - Date.parse(`${de.slice(0, 10)}T12:00:00Z`)) / JOUR)
}

export function dateCourte(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export function dateMoyenne(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  return d.getDate() === 1
    ? `1er ${d.toLocaleDateString('fr-FR', { month: 'long' })}`
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

export interface Entree {
  /** AAAA-MM-JJ */
  date: string
  /** edl : date de l'état des lieux ; annonce : date de disponibilité ; fenetre : début de notre fenêtre. */
  source: 'edl' | 'annonce' | 'fenetre'
  /** L'annonce acceptée, s'il y en a une. */
  annonce?: Annonce
}

/** Le jour où l'on emménage, ou à défaut le début de notre fenêtre. */
export function entreeVisee(annonces: Annonce[], reglages: Reglages = {}): Entree {
  const retenue = annonces
    .filter((a) => a.statut === 'accepte')
    .sort((x, y) => (y.statut_le ?? '').localeCompare(x.statut_le ?? ''))[0]
  if (retenue?.edl?.fait_le) return { date: retenue.edl.fait_le.slice(0, 10), source: 'edl', annonce: retenue }
  if (retenue?.disponible_le) return { date: retenue.disponible_le.slice(0, 10), source: 'annonce', annonce: retenue }
  return { date: fenetre(reglages).du, source: 'fenetre', annonce: retenue }
}

/** Dernier jour pour envoyer le congé, pour celui ou celle qui doit le faire en premier. */
export function echeanceConge(membres: Membre[], entree: string): { date: string; qui: Membre } | null {
  const dates = membres
    .filter((m) => !m.situation.conge?.aucun)
    .map((m) => {
      const c = m.situation.conge ?? {}
      return { qui: m, date: envoiAuPlusTard(c.depart || entree, moisPreavis(c)) }
    })
    .filter((x): x is { qui: Membre; date: string } => x.date != null)
    .sort((x, y) => x.date.localeCompare(y.date))
  return dates[0] ?? null
}

/** Échéance d'une tâche du rétroplanning ; null si elle n'en a pas ou ne nous concerne pas. */
export function echeanceTache(id: string, entree: string, membres: Membre[]): string | null {
  if (id === 'preavis') return echeanceConge(membres, entree)?.date ?? null
  const t = TACHES.flatMap((g) => g.items).find((i) => i.id === id)
  return t?.jours == null ? null : ajouterJours(entree, t.jours)
}

export interface Etape {
  id: string
  texte: string
  detail?: string
  echeance?: string
  retard?: boolean
  section?: Section
  annonceId?: string
  /** Se règle dans l'onglet « Nous ». */
  nous?: boolean
}

export interface Bilan {
  phase: 'recherche' | 'signature' | 'installes'
  entree: Entree
  /** Jours avant l'entrée (ou le début de la fenêtre) ; négatif une fois la date passée. */
  jours: number
  /** Dans la fenêtre, sans logement trouvé. */
  dansFenetre: boolean
  /** Fenêtre entièrement passée, sans logement trouvé. */
  fenetreDepassee: boolean
  etapes: Etape[]
  conseil?: string
}

export function dossierIncomplet(m: Membre): { faites: number; total: number } | null {
  const pieces = piecesDossier(m.situation.contrat, m.situation.moins30)
  const faites = pieces.filter((p) => m.dossier?.[p.id]).length
  return faites < pieces.length ? { faites, total: pieces.length } : null
}

export function bilan(annonces: Annonce[], membres: Membre[], reglages: Reglages = {}, jour = aujourdhui(), moi?: string): Bilan {
  const entree = entreeVisee(annonces, reglages)
  const { du, au } = fenetre(reglages)
  const taches = reglages.taches ?? {}
  const jours = ecartJours(jour, entree.date)
  const phase = !entree.annonce ? 'recherche' : jours > 0 ? 'signature' : 'installes'
  const etapes: Etape[] = []

  const datee = (id: string): Etape | null => {
    if (taches[id]) return null
    const t = TACHES.flatMap((g) => g.items).find((i) => i.id === id)
    const echeance = echeanceTache(id, entree.date, membres)
    if (!t || !echeance) return null
    let detail = t.aide
    if (id === 'preavis') {
      const c = echeanceConge(membres, entree.date)
      const autres = membres
        .filter((m) => m !== c?.qui && !m.situation.conge?.aucun)
        .map((m) => echeanceConge([m], entree.date)?.date)
      detail =
        c && autres.some((d) => d && d > c.date)
          ? `${c.qui.prenom} d’abord : lettre recommandée`
          : 'Lettre recommandée : modèle dans « Préparer › Bail »'
    }
    return {
      id,
      texte: t.label,
      detail,
      echeance,
      retard: echeance < jour,
      section: id === 'bail' || id === 'preavis' ? 'bail' : 'demenagement',
      annonceId: id === 'edl' ? entree.annonce?.id : undefined,
    }
  }

  // Ce qu'il manque pour que les calculs tiennent compte de nous deux.
  if (phase === 'recherche' && membres.length < 2)
    etapes.push({ id: 'inviter', texte: 'Inviter l’autre à nous rejoindre', detail: 'Avec le code d’invitation, dans «\u00a0Nous\u00a0»', nous: true })
  for (const m of phase === 'recherche' ? membres.filter((x) => !x.travail) : [])
    etapes.push(
      m.user_id === moi
        ? { id: `travail-${m.user_id}`, texte: 'Indiquer mon lieu de travail', detail: 'Pour les trajets et le score', nous: true }
        : { id: `travail-${m.user_id}`, texte: `${m.prenom} : lieu de travail à indiquer`, detail: `Dans «\u00a0Nous\u00a0», depuis le téléphone de ${m.prenom}` },
    )

  if (phase === 'recherche') {
    if (!annonces.length)
      etapes.push({
        id: 'premiere',
        texte: 'Ajouter nos premières annonces',
        detail: 'Recherches déjà filtrées dans «\u00a0Préparer › Chercher\u00a0», puis copier-coller le texte',
        section: 'chercher',
      })
    for (const m of membres) {
      const d = dossierIncomplet(m)
      if (d) etapes.push({ id: `dossier-${m.user_id}`, texte: `Dossier de ${m.prenom} : ${d.faites}/${d.total}`, detail: 'Un dossier complet fait souvent la différence', section: 'dossier' })
    }
    if (!taches.alertes)
      etapes.push({ id: 'alertes', texte: 'Enregistrer notre recherche Leboncoin en alerte', detail: 'Déjà filtrée : non meublé, budget, nos communes', section: 'chercher' })
    if (!taches.simulations) etapes.push({ id: 'simulations', texte: 'Simuler les APL, vérifier Visale et Mobili-Jeune', section: 'aides' })
    // Un départ déjà fixé : le congé n'attend pas.
    const conge = datee('preavis')
    if (conge && membres.some((m) => m.situation.conge?.depart && !m.situation.conge.aucun) && ecartJours(jour, conge.echeance!) <= 21)
      etapes.push(conge)
  } else {
    const groupes = phase === 'signature' ? ['À la signature', 'Avant d’emménager'] : ['Avant d’emménager', 'Après']
    etapes.push(
      ...TACHES.filter((g) => groupes.includes(g.groupe))
        .flatMap((g) => g.items.map((i) => datee(i.id)))
        .filter((e): e is Etape => e != null)
        .sort((x, y) => x.echeance!.localeCompare(y.echeance!)),
    )
  }

  const dansFenetre = phase === 'recherche' && jour >= du && jour <= au
  const fenetreDepassee = phase === 'recherche' && jour > au
  let conseil: string | undefined
  const mmjj = jour.slice(5, 10)
  if (phase === 'recherche' && !fenetreDepassee && (mmjj >= '12-15' || mmjj <= '01-03'))
    // Les fêtes : agences fermées ou au ralenti, puis les annonces de février arrivent d'un coup.
    conseil =
      mmjj >= '12-15' && mmjj <= '12-23'
        ? 'Beaucoup d’agences ferment entre Noël et le Nouvel An : appelez celles du Vieux-Lille avant le 24 décembre pour laisser nos critères. Début janvier, les logements libres en février arrivent vite.'
        : 'Agences au ralenti jusqu’au 2 janvier : relancez-les dès la rentrée. Les logements libres en février sont annoncés courant janvier : alertes activées, dossier prêt.'
  else if (phase === 'recherche' && !fenetreDepassee && ecartJours(jour, au) <= 75)
    conseil =
      'En zone tendue, le locataire sortant ne donne qu’un mois de préavis : les logements libres à une date donnée sont surtout annoncés 3 à 6 semaines avant. Mieux vaut répondre dans la journée.'
  return { phase, entree, jours, dansFenetre, fenetreDepassee, etapes, conseil }
}

/**
 * Les échéances à venir, pour l'agenda du téléphone (.ics) : un événement sur
 * la journée, avec un rappel la veille à 9 h. Le même identifiant d'une fois
 * sur l'autre : réimporter met à jour au lieu de dupliquer.
 */
export function agendaEtapes(etapes: Etape[], maintenant = new Date()): string | null {
  const datees = etapes.filter((e) => e.echeance && !e.retard)
  if (!datees.length) return null
  const stamp = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const jour = (iso: string) => iso.slice(0, 10).replace(/-/g, '')
  const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moving In//FR', 'X-WR-CALNAME:Notre déménagement']
  for (const e of datees) {
    lignes.push(
      'BEGIN:VEVENT',
      `UID:etape-${e.id}@moving-in`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${jour(e.echeance!)}`,
      `DTEND;VALUE=DATE:${jour(ajouterJours(e.echeance!, 1))}`,
      `SUMMARY:${echappe(e.texte)}`,
      ...(e.detail ? [`DESCRIPTION:${echappe(e.detail)}`] : []),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'TRIGGER:-PT15H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${echappe(`Demain : ${e.texte}`)}`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lignes.push('END:VCALENDAR')
  return lignes.join('\r\n')
}
