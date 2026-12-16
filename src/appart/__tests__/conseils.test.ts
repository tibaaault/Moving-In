import { describe, expect, it } from 'vitest'
import {
  aides,
  doublon,
  dureeMois,
  invitationVisite,
  lettre,
  messageAnnonceur,
  moisAnnee,
  piecesDossier,
  presentation,
  questionsManquantes,
} from '../conseils'
import { SECTEURS } from '../guide'
import type { Annonce, Membre } from '../types'

const thibault: Membre = {
  foyer_id: 'f', user_id: 't', prenom: 'Thibault', travail: null, revenu: 2300, dossier: {},
  situation: { contrat: 'cdi', employeur: 'Unis', poste: 'chef de projet', debut: '2025-03-01', moins30: true },
}
const lou: Membre = {
  foyer_id: 'f', user_id: 'l', prenom: 'Lou', travail: null, revenu: 1500, dossier: {},
  situation: { contrat: 'alternance', employeur: 'Decathlon', debut: '2026-09-01', fin: '2028-08-31', moins30: true },
}

function annonce(p: Partial<Annonce> = {}): Annonce {
  return {
    id: 'a1', foyer_id: 'f', titre: 'T2 · 46 m² · Lille', url: 'https://www.leboncoin.fr/ad/locations/1?x=2', adresse: 'rue Royale', ville: 'Lille',
    lat: null, lon: null, loyer_hc: 790, charges: 60, surface: 46, pieces: 2, meuble: false, parking: null,
    stationnement: null, balcon: null, etage: null, dpe: null, chauffage: null, frais_agence: null, depot: null,
    loyer_ref_majore: null, disponible_le: null, statut: 'visite_prevue', visite_le: '2026-12-20T14:30',
    contact: 'Agence Martin', notes: null, checklist: {}, texte_source: null, photos: [], cuisine: null, ascenseur: null, statut_le: '', edl: {},
    created_by: null, created_at: '', updated_at: '',
    ...p,
  }
}

describe('situation', () => {
  it('formate les dates et les durées', () => {
    expect(moisAnnee('2028-08-31')).toBe('août 2028')
    expect(moisAnnee(undefined)).toBeNull()
    expect(dureeMois('2026-09-01', '2028-08-31')).toBe(24)
  })

  it('présente un CDI et une alternance', () => {
    expect(presentation(thibault)).toBe('Thibault, chef de projet, en CDI chez Unis depuis mars 2025')
    expect(presentation(lou)).toBe('Lou, en alternance chez Decathlon (contrat de 2 ans, jusqu’en août 2028)')
  })
})

describe('dossier et aides', () => {
  it('adapte les pièces au contrat', () => {
    const alternance = piecesDossier('alternance', true).map((p) => p.id)
    expect(alternance).toContain('scolarite')
    expect(alternance).toContain('visale')
    expect(alternance).not.toContain('garant')
    const cdi = piecesDossier('cdi', false).map((p) => p.id)
    expect(cdi).toContain('garant')
    expect(cdi).not.toContain('scolarite')
  })

  it('propose Visale, Mobili-Jeune et Loca-Pass à une alternante de moins de 30 ans', () => {
    const liste = aides([thibault, lou])
    const visale = liste.find((a) => a.id === 'visale')!
    expect(visale.verdict).toBe('oui')
    expect(visale.pour).toBe('Thibault et Lou')
    const mobili = liste.find((a) => a.id.startsWith('mobili'))!
    expect(mobili.pour).toBe('Lou')
    expect(mobili.verdict).toBe('oui')
    expect(liste.some((a) => a.id === 'locapass')).toBe(true)
    expect(liste.some((a) => a.id === 'apl')).toBe(true)
  })

  it('ne propose pas Mobili-Jeune sans alternance', () => {
    expect(aides([thibault]).some((a) => a.id.startsWith('mobili'))).toBe(false)
  })
})

describe('textes', () => {
  it('rédige la lettre avec les deux situations et les revenus', () => {
    const t = lettre([thibault, lou], { entree: 'février 2027' }, annonce())
    expect(t).toContain('Nous sommes Thibault et Lou')
    expect(t).toContain('février 2027')
    expect(t).toContain('en alternance chez Decathlon')
    expect(t.replace(/[\u00a0\u202f]/g, ' ')).toContain('3 800 €')
    expect(t).toContain('4,5 fois le loyer')
    expect(t).toContain('Visale')
  })

  it('pose les questions qui manquent à la fiche', () => {
    const q = questionsManquantes(annonce())
    expect(q.some((x) => x.includes('parking'))).toBe(true)
    expect(q.some((x) => x.includes('DPE'))).toBe(true)
    expect(q.some((x) => x.includes('loyer de référence'))).toBe(true)
    expect(questionsManquantes(annonce({ parking: 'box', dpe: 'C', chauffage: 'gaz', disponible_le: '2027-01-15', loyer_ref_majore: 18 }))).toEqual([])
  })

  it('écrit un message à l’annonceur signé par l’auteur', () => {
    const m = messageAnnonceur(annonce(), [thibault, lou], lou)
    expect(m).toContain('« T2 · 46 m² · Lille » à Lille')
    expect(m.trim().split('\n').slice(-2)[0]).toBe('Lou')
  })
})

describe('agenda et doublons', () => {
  it('génère une invitation de visite valide', () => {
    const ics = invitationVisite(annonce(), new Date('2026-12-15T10:00:00Z'))!
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('DTSTART:20261220T143000')
    expect(ics).toContain('DTEND:20261220T151500')
    expect(ics).toContain('LOCATION:rue Royale\\, Lille')
    expect(ics.split('\r\n').length).toBeGreaterThan(10)
    expect(invitationVisite(annonce({ visite_le: null }))).toBeNull()
  })

  it('repère une annonce déjà enregistrée', () => {
    const existantes = [annonce()]
    expect(doublon({ url: 'https://www.leboncoin.fr/ad/locations/1' }, existantes)).not.toBeNull()
    expect(doublon({ url: 'https://www.leboncoin.fr/ad/locations/1' }, existantes, 'a1')).toBeNull()
    expect(doublon({ titre: 'T2 · 46 m² · Lille', loyer_hc: 790 }, existantes)).not.toBeNull()
    expect(doublon({ url: 'https://www.pap.fr/x' }, existantes)).toBeNull()
  })
})

describe('guide', () => {
  it('place tous les secteurs dans la métropole lilloise', () => {
    for (const s of SECTEURS) {
      expect(s.lat).toBeGreaterThan(50.5)
      expect(s.lat).toBeLessThan(50.7)
      expect(s.lon).toBeGreaterThan(3.0)
      expect(s.lon).toBeLessThan(3.3)
    }
  })
})
