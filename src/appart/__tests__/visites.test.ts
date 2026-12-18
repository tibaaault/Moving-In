import { describe, expect, it } from 'vitest'
import { reperePrix } from '../calcul'
import { journees, lienJournee } from '../visites'
import type { Annonce } from '../types'

function annonce(p: Partial<Annonce> = {}): Annonce {
  return {
    id: 'a', foyer_id: 'f', titre: 'T2', url: null, adresse: null, ville: 'Lille',
    lat: null, lon: null, loyer_hc: 750, charges: 50, surface: 45, pieces: 2,
    meuble: false, parking: 'souterrain', stationnement: null, balcon: null,
    etage: null, dpe: 'D', chauffage: null, frais_agence: null, depot: null,
    loyer_ref_majore: null, disponible_le: null, statut: 'visite_prevue',
    visite_le: null, contact: null, notes: null, checklist: {}, texte_source: null,
    photos: [], cuisine: null, ascenseur: null, statut_le: '', edl: {},
    created_by: null, created_at: '', updated_at: '',
    ...p,
  }
}

const lille = { lat: 50.6405, lon: 3.0635, adresse: 'Rue de la Monnaie' }
const baisieux = { lat: 50.608, lon: 3.252, ville: 'Baisieux' }

describe('journée de visites', () => {
  it('regroupe par jour, dans l’ordre, sans les visites passées', () => {
    const j = journees(
      [
        annonce({ id: 'b', visite_le: '2026-12-20T16:00', ...baisieux }),
        annonce({ id: 'a', visite_le: '2026-12-20T14:30', ...lille }),
        annonce({ id: 'c', visite_le: '2026-12-22T10:00' }),
        annonce({ id: 'd', visite_le: '2026-12-10T10:00' }),
        annonce({ id: 'e', visite_le: '2026-12-21T10:00', statut: 'visite' }),
      ],
      '2026-12-16',
    )
    expect(j.map((x) => [x.jour, x.visites.map((v) => v.id)])).toEqual([
      ['2026-12-20', ['a', 'b']],
      ['2026-12-22', ['c']],
    ])
    expect(j[0].enchainements[0].route).toBeGreaterThan(20)
    expect(j[0].enchainements[0].marge).toBe(90 - 30 - j[0].enchainements[0].route)
    expect(j[1].lien).toBeNull()
  })

  it('repère deux visites trop rapprochées', () => {
    const [j] = journees(
      [annonce({ id: 'a', visite_le: '2026-12-20T14:30', ...lille }), annonce({ id: 'b', visite_le: '2026-12-20T15:00', ...baisieux })],
      '2026-12-16',
    )
    expect(j.enchainements[0].marge).toBeLessThan(0)
  })

  it('construit l’itinéraire avec les étapes intermédiaires', () => {
    const lien = lienJournee([annonce({ ...lille }), annonce({ id: 'x', lat: 50.6, lon: 3.1 }), annonce({ ...baisieux })])!
    const p = new URL(lien).searchParams
    expect(p.get('origin')).toBe('Rue de la Monnaie, Lille')
    expect(p.get('waypoints')).toBe('50.6,3.1')
    expect(p.get('destination')).toBe('50.608,3.252')
  })
})

describe('repère de prix', () => {
  const autres = [
    annonce({ id: 'x', loyer_hc: 700, surface: 50 }), // 14 €/m²
    annonce({ id: 'y', loyer_hc: 640, surface: 40 }), // 16 €/m²
    annonce({ id: 'z', loyer_hc: 560, surface: 20 }), // studio : écarté
  ]

  it('compare aux annonces de taille proche', () => {
    expect(reperePrix(annonce({ loyer_hc: 765, surface: 45 }), autres)).toEqual({ mediane: 15, ecart: 13, n: 2 })
  })

  it('ne dit rien sans assez de points de comparaison', () => {
    expect(reperePrix(annonce(), autres.slice(0, 1))).toBeNull()
    expect(reperePrix(annonce({ surface: null }), autres)).toBeNull()
  })
})

describe('export', async () => {
  const { annoncesCsv, sauvegardeJson } = await import('../export')
  const d = {
    foyer: { id: 'f', nom: 'Nous', code: 'X', reglages: {} },
    membres: [{ foyer_id: 'f', user_id: 'u', prenom: 'Lou', travail: { label: 'Decathlon', lat: 50.6224, lon: 3.1397 }, revenu: null, dossier: {}, situation: {} }],
    annonces: [annonce({ titre: 'T2 "lumineux"; calme', loyer_hc: 790.5, lat: 50.6405, lon: 3.0635, url: 'https://x' })],
    avis: [],
    achats: [],
    cartons: [],
  inspirations: [],
  }

  it('produit un CSV lisible par Excel en français', () => {
    const csv = annoncesCsv(d)
    expect(csv.startsWith('﻿Titre;Ville;')).toBe(true)
    const [entetes, ligne] = csv.slice(1).split('\r\n')
    expect(entetes).toContain('Voiture Lou (min)')
    expect(ligne.startsWith('"T2 ""lumineux""; calme";Lille;;Visite prévue;')).toBe(true)
    expect(ligne).toContain(';790,5;50;840,5;')
  })

  it('sauvegarde tout en JSON', () => {
    const j = JSON.parse(sauvegardeJson(d, new Date('2026-12-16T10:00:00Z')))
    expect(j).toMatchObject({ application: 'Moving In', exporte_le: '2026-12-16T10:00:00.000Z' })
    expect(j.annonces).toHaveLength(1)
  })
})
