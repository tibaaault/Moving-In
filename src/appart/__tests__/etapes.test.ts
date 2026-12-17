import { describe, expect, it } from 'vitest'
import { agendaEtapes, ajouterJours, bilan, echeanceConge, echeanceTache, ecartJours, entreeVisee } from '../etapes'
import type { Annonce, Membre } from '../types'

function annonce(p: Partial<Annonce> = {}): Annonce {
  return {
    id: 'a', foyer_id: 'f', titre: 'T2 Vieux-Lille', url: null, adresse: null, ville: 'Lille',
    lat: null, lon: null, loyer_hc: 750, charges: 50, surface: 45, pieces: 2,
    meuble: false, parking: 'souterrain', stationnement: null, balcon: null,
    etage: null, dpe: 'D', chauffage: null, frais_agence: null, depot: null,
    loyer_ref_majore: null, disponible_le: null, statut: 'a_contacter',
    visite_le: null, contact: null, notes: null, checklist: {}, texte_source: null,
    photos: [], cuisine: null, ascenseur: null, statut_le: '', edl: {},
    created_by: null, created_at: '', updated_at: '',
    ...p,
  }
}

const membre = (p: Partial<Membre> = {}): Membre => ({
  foyer_id: 'f', user_id: 'u', prenom: 'Thibault', travail: null, revenu: null, dossier: {}, situation: { contrat: 'cdi' }, ...p,
})

describe('dates', () => {
  it('ajoute des jours et compte les écarts, changement d’heure compris', () => {
    expect(ajouterJours('2027-01-01', -21)).toBe('2026-12-11')
    expect(ajouterJours('2027-03-27', 2)).toBe('2027-03-29')
    expect(ecartJours('2026-12-16', '2027-01-01')).toBe(16)
    expect(ecartJours('2027-03-27', '2027-03-29')).toBe(2)
  })
})

describe('date d’entrée', () => {
  it('prend le début de la fenêtre tant que rien n’est accepté', () => {
    expect(entreeVisee([annonce()], {})).toMatchObject({ date: '2027-01-01', source: 'fenetre' })
    expect(entreeVisee([], { fenetre: { du: '2027-02-01' } }).date).toBe('2027-02-01')
  })

  it('suit l’annonce acceptée, puis la date de l’état des lieux', () => {
    const a = annonce({ statut: 'accepte', disponible_le: '2027-02-01' })
    expect(entreeVisee([annonce(), a], {})).toMatchObject({ date: '2027-02-01', source: 'annonce' })
    expect(entreeVisee([{ ...a, edl: { fait_le: '2027-02-03' } }], {})).toMatchObject({ date: '2027-02-03', source: 'edl' })
  })
})

describe('échéances', () => {
  it('place la box internet 3 semaines avant l’entrée', () => {
    expect(echeanceTache('internet', '2027-02-01', [])).toBe('2027-01-11')
    expect(echeanceTache('criteres', '2027-02-01', [])).toBeNull()
  })

  it('calcule le congé pour celui qui doit l’envoyer en premier', () => {
    const lou = membre({ user_id: 'l', prenom: 'Lou', situation: { conge: { zoneTendue: false } } })
    const thibault = membre({ situation: { conge: {} } })
    const c = echeanceConge([thibault, lou], '2027-02-01')
    expect(c?.qui.prenom).toBe('Lou') // 3 mois hors zone tendue
    expect(c?.date).toBe('2026-10-29')
    expect(echeanceConge([membre({ situation: { conge: { aucun: true } } })], '2027-02-01')).toBeNull()
  })
})

describe('bilan', () => {
  const complet = { identite: true, domicile: true, contrat: true, bulletins: true, impots: true, garant: true, rib: true, dossierfacile: true }

  it('en recherche : compte à rebours, dossiers à finir et alerte à créer', () => {
    const travail = { label: 'Unis', lat: 50.64, lon: 3.14 }
    const lou = membre({ user_id: 'l', prenom: 'Lou', travail, dossier: complet })
    const b = bilan([annonce()], [membre({ dossier: { identite: true }, travail }), lou], {}, '2026-12-16')
    expect(b.phase).toBe('recherche')
    expect(b.jours).toBe(16)
    expect(b.etapes.map((e) => e.id)).toEqual(['dossier-u', 'alertes', 'simulations'])
    expect(b.etapes[0].texte).toBe('Dossier de Thibault : 1/8')
    expect(b.conseil).toContain('avant le 24 décembre')
    // Après les fêtes, le conseil général revient.
    expect(bilan([annonce()], [lou], {}, '2027-01-10').conseil).toContain('zone tendue')
    expect(bilan([annonce()], [lou], {}, '2026-12-28').conseil).toContain('2 janvier')
  })

  it('signale l’invitation et les lieux de travail manquants', () => {
    const seul = bilan([annonce()], [membre()], {}, '2026-12-16', 'u')
    expect(seul.etapes.slice(0, 2)).toMatchObject([
      { id: 'inviter', nous: true },
      { id: 'travail-u', texte: 'Indiquer mon lieu de travail', nous: true },
    ])
    const autre = bilan([annonce()], [membre({ travail: { label: 'x', lat: 1, lon: 1 } }), membre({ user_id: 'l', prenom: 'Lou' })], {}, '2026-12-16', 'u')
    expect(autre.etapes[0]).toMatchObject({ id: 'travail-l', texte: 'Lou : lieu de travail à indiquer' })
    expect(autre.etapes[0].nous).toBeUndefined()
  })

  it('reconnaît la fenêtre en cours ou dépassée', () => {
    expect(bilan([], [], {}, '2027-01-15').dansFenetre).toBe(true)
    expect(bilan([], [], {}, '2027-03-15').fenetreDepassee).toBe(true)
  })

  it('une fois accepté : les tâches datées, en retard en premier', () => {
    const a = annonce({ statut: 'accepte', disponible_le: '2027-02-01' })
    const b = bilan([a], [membre({ dossier: complet, situation: { contrat: 'cdi', conge: { aucun: true } } })], { taches: { bail: true } }, '2027-01-14')
    expect(b.phase).toBe('signature')
    expect(b.etapes[0]).toMatchObject({ id: 'demenageurs', retard: true })
    expect(b.etapes[1]).toMatchObject({ id: 'internet', retard: true })
    expect(b.etapes.map((e) => e.id)).not.toContain('bail')
    expect(b.etapes.map((e) => e.id)).not.toContain('preavis')
    expect(b.etapes.find((e) => e.id === 'edl')?.annonceId).toBe('a')
  })

  it('met les échéances à venir dans un agenda (.ics), sans celles en retard', () => {
    const a = annonce({ statut: 'accepte', disponible_le: '2027-02-01' })
    const b = bilan([a], [membre({ dossier: complet, situation: { contrat: 'cdi', conge: { aucun: true } } })], {}, '2027-01-14')
    const ics = agendaEtapes(b.etapes, new Date('2027-01-14T10:00:00Z'))!
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(ics).toContain('UID:etape-edl@moving-in')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270201')
    expect(ics).toContain('DTEND;VALUE=DATE:20270202')
    expect(ics).not.toContain('etape-demenageurs')
    expect(ics.split('BEGIN:VEVENT').length - 1).toBe(b.etapes.filter((e) => e.echeance && !e.retard).length)
    expect(ics).toContain('\r\n')
    expect(agendaEtapes([])).toBeNull()
  })

  it('après l’entrée : ce qu’il reste à faire chez nous', () => {
    const a = annonce({ statut: 'accepte', disponible_le: '2027-02-01' })
    const b = bilan([a], [membre()], {}, '2027-02-05')
    expect(b.phase).toBe('installes')
    expect(b.etapes.map((e) => e.id)).toContain('caf')
  })
})

describe('congé dans les étapes', () => {
  it('ne désigne personne quand les deux préavis tombent le même jour', () => {
    const a = annonce({ statut: 'accepte', disponible_le: '2027-02-01' })
    const deux = [membre(), membre({ user_id: 'l', prenom: 'Lou' })]
    expect(bilan([a], deux, {}, '2026-12-16').etapes.find((e) => e.id === 'preavis')?.detail).toMatch(/^Lettre recommandée/)
    deux[1] = membre({ user_id: 'l', prenom: 'Lou', situation: { conge: { zoneTendue: false } } })
    expect(bilan([a], deux, {}, '2026-10-01').etapes.find((e) => e.id === 'preavis')?.detail).toBe('Lou d’abord : lettre recommandée')
  })
})
