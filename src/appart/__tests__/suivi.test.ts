import { describe, expect, it } from 'vitest'
import { alertes, aRelancer, disponibilite, joursDepuis, numeroEtage, scoreAtouts } from '../calcul'
import { messageRelance, texteEntree, texteFenetre } from '../conseils'
import { lireAnnonce } from '../parse'
import { bilanAchats, LISTE_DE_BASE, manquants } from '../meubler'
import type { Achat, Annonce, Membre } from '../types'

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

describe('meubler', () => {
  const achat = (p: Partial<Achat>): Achat => ({
    id: Math.random().toString(), foyer_id: 'f', nom: 'x', piece: 'Salon', priorite: 'vite',
    prix_estime: null, prix_reel: null, statut: 'a_acheter', lien: null, notes: null,
    created_by: null, created_at: '', updated_at: '', ...p,
  })

  it('fait le bilan : reste, dépensé, indispensables', () => {
    const b = bilanAchats([
      achat({ prix_estime: 300, priorite: 'jour1' }),
      achat({ prix_estime: 500, prix_reel: 200 }),
      achat({ prix_estime: 400, prix_reel: 350, statut: 'achete' }),
      achat({ prix_estime: 150, statut: 'deja' }),
    ])
    expect(b.reste).toBe(500)
    expect(b.depense).toBe(350)
    expect(b.faits).toBe(2)
    expect(b.total).toBe(4)
    expect(b.jour1Restants).toBe(1)
  })

  it('ne repropose pas ce qui est déjà dans la liste', () => {
    expect(manquants([])).toHaveLength(LISTE_DE_BASE.length)
    expect(manquants([{ nom: 'canapé' }, { nom: ' Aspirateur ' }]).map((m) => m.nom)).not.toContain('Canapé')
    expect(manquants([{ nom: 'Aspirateur' }])).toHaveLength(LISTE_DE_BASE.length - 1)
  })
})

describe('fenêtre d’emménagement', () => {
  const r = { fenetre: { du: '2027-01-01', au: '2027-02-28' } }

  it('écrit la fenêtre en toutes lettres', () => {
    expect(texteFenetre(r.fenetre)).toBe('janvier ou février 2027')
    expect(texteFenetre({ du: '2027-03-01', au: '2027-03-31' })).toBe('mars 2027')
    expect(texteFenetre({ du: '2026-12-01', au: '2027-02-28' })).toBe('entre décembre 2026 et février 2027')
    expect(texteFenetre({ du: '2027-01-01', au: '2027-04-30' })).toBe('entre janvier et avril 2027')
    expect(texteEntree({})).toBe('janvier ou février 2027')
    expect(texteEntree({ entree: 'début mars', fenetre: r.fenetre })).toBe('début mars')
  })

  it('situe la date de disponibilité', () => {
    expect(disponibilite(annonce({ disponible_le: '2027-02-01' }), r)?.niveau).toBe('ok')
    expect(disponibilite(annonce({ disponible_le: '2027-03-15' }), r)?.niveau).toBe('attention')
    const tot = disponibilite(annonce({ disponible_le: '2026-12-15' }), r)!
    expect(tot.niveau).toBe('info')
    expect(tot.texte).toContain('17 jours')
    expect(tot.texte).toContain('450 €')
    expect(disponibilite(annonce({ disponible_le: '2026-10-01' }), r)?.niveau).toBe('attention')
    expect(disponibilite(annonce(), r)).toBeNull()
  })
})
