import { describe, expect, it } from 'vitest'
import { alertes, aRelancer, joursDepuis, numeroEtage, scoreAtouts } from '../calcul'
import { messageRelance } from '../conseils'
import { lireAnnonce } from '../parse'
import type { Annonce, Membre } from '../types'

function annonce(p: Partial<Annonce> = {}): Annonce {
  return {
    id: 'a', foyer_id: 'f', titre: 'T2 Vieux-Lille', url: null, adresse: null, ville: 'Lille',
    lat: null, lon: null, loyer_hc: 750, charges: 50, surface: 45, pieces: 2,
    meuble: false, parking: 'souterrain', stationnement: null, balcon: null,
    etage: null, dpe: 'D', chauffage: null, frais_agence: null, depot: null,
    loyer_ref_majore: null, disponible_le: null, statut: 'a_contacter',
    visite_le: null, contact: null, notes: null, checklist: {}, texte_source: null,
    photos: [], cuisine: null, ascenseur: null, statut_le: '',
    created_by: null, created_at: '', updated_at: '',
    ...p,
  }
}

const moi: Membre = { foyer_id: 'f', user_id: 'u', prenom: 'Thibault', travail: null, revenu: null, dossier: {}, situation: {} }

describe('étage, ascenseur et cuisine', () => {
  it('lit le numéro d’étage', () => {
    expect(numeroEtage('3e')).toBe(3)
    expect(numeroEtage('RDC')).toBe(0)
    expect(numeroEtage('4ème étage')).toBe(4)
    expect(numeroEtage(null)).toBeNull()
    expect(numeroEtage('dernier')).toBeNull()
  })

  it('prévient pour un 3e étage sans ascenseur, pas pour un 2e', () => {
    const sans = (etage: string) => alertes(annonce({ etage, ascenseur: false })).some((x) => x.texte.includes('ascenseur'))
    expect(sans('3e')).toBe(true)
    expect(sans('2e')).toBe(false)
    expect(alertes(annonce({ etage: '5e', ascenseur: true })).some((x) => x.texte.includes('ascenseur'))).toBe(false)
  })

  it('compte une cuisine équipée comme un atout', () => {
    expect(scoreAtouts(annonce({ cuisine: 'equipee' }))).toBeGreaterThan(scoreAtouts(annonce({ cuisine: 'nue' })))
  })

  it('repère cuisine et ascenseur dans le texte d’une annonce', () => {
    expect(lireAnnonce('Bel appartement, cuisine entièrement équipée, ascenseur').cuisine).toBe('equipee')
    expect(lireAnnonce('Bel appartement, cuisine entièrement équipée, ascenseur').ascenseur).toBe(true)
    expect(lireAnnonce('Cuisine aménagée. 4e étage sans ascenseur').cuisine).toBe('amenagee')
    expect(lireAnnonce('Cuisine aménagée. 4e étage sans ascenseur').ascenseur).toBe(false)
    expect(lireAnnonce('Joli T2 lumineux').cuisine).toBeUndefined()
  })
})

describe('relances', () => {
  const maintenant = new Date('2027-01-10T12:00:00Z')

  it('compte les jours écoulés', () => {
    expect(joursDepuis('2027-01-07T12:00:00Z', maintenant)).toBe(3)
    expect(joursDepuis(null, maintenant)).toBeNull()
    expect(joursDepuis('pas une date', maintenant)).toBeNull()
  })

  it('propose de relancer après 3 jours sans réponse', () => {
    expect(aRelancer({ statut: 'contacte', statut_le: '2027-01-07T11:00:00Z' }, maintenant)).toBe(true)
    expect(aRelancer({ statut: 'contacte', statut_le: '2027-01-09T11:00:00Z' }, maintenant)).toBe(false)
    expect(aRelancer({ statut: 'visite_prevue', statut_le: '2027-01-01T11:00:00Z' }, maintenant)).toBe(false)
  })

  it('écrit une relance courte et signée', () => {
    const m = messageRelance(annonce(), moi)
    expect(m).toContain('T2 Vieux-Lille')
    expect(m).toContain('à Lille')
    expect(m.trim().endsWith('Thibault')).toBe(true)
  })
})
