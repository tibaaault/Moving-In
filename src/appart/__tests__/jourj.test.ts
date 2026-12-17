import { describe, expect, it } from 'vitest'
import { couleurPiece } from '../cartons'
import { esquisser, gabaritDe } from '../esquisse'
import { panneaux, pagePanneaux, svgArrivee, volumeDemenagement, volumeMeuble, CARTONS_PAR_PERSONNE, VOLUME_CARTON } from '../jourj'
import { LISTE_DE_BASE } from '../meubler'
import type { Achat, Carton } from '../types'

const achat = (nom: string, statut: Achat['statut'] = 'deja', dimensions: Achat['dimensions'] = null) => ({ nom, statut, dimensions })
const carton = (numero: number, piece: string, chez: string | null = null): Pick<Carton, 'numero' | 'piece' | 'chez'> => ({ numero, piece, chez })

const t2 = (cuisineSeparee: boolean) => esquisser({ ...gabaritDe({ pieces: 2, surface: 46, balcon: false, cuisine: null, chauffage: null }), cuisineSeparee })

describe('jour J', () => {
  it('estime le volume d’un meuble par son nom, ou par ses dimensions', () => {
    expect(volumeMeuble(achat('Canapé 3 places'))).toBe(2)
    expect(volumeMeuble(achat('Matelas 160×200'))).toBe(0.6)
    expect(volumeMeuble(achat('Sommier + cadre de lit'))).toBe(1)
    expect(volumeMeuble(achat('Table + 2 chaises'))).toBe(0.8)
    expect(volumeMeuble(achat('Tables de chevet + lampes'))).toBe(0.15)
    expect(volumeMeuble(achat('Bureau + chaise'))).toBe(0.6)
    expect(volumeMeuble(achat('Lave-linge'))).toBe(0.5)
    expect(volumeMeuble(achat('Réfrigérateur'))).toBe(0.8)
    // Le linge et la vaisselle partent en carton.
    expect(volumeMeuble(achat('Couette, oreillers, linge de lit (2 jeux)'))).toBeNull()
    expect(volumeMeuble(achat('Vaisselle, couverts, verres'))).toBeNull()
    // Les dimensions mesurées l'emportent.
    expect(volumeMeuble(achat('Canapé', 'deja', { l: 200, p: 90, h: 80 }))).toBeCloseTo(1.44)
    expect(volumeMeuble(achat('Coffre de grand-mère', 'deja', { l: 100, p: 50 }))).toBeCloseTo(0.4)
  })

  it('choisit le plus petit camion où tout tient, en gardant de la marge', () => {
    // Rien encore : 2 × 15 cartons estimés, un petit utilitaire suffit.
    const vide = volumeDemenagement([], [])
    expect(vide.cartonsEstimes).toBe(true)
    expect(vide.cartons).toBe(2 * CARTONS_PAR_PERSONNE)
    expect(vide.volumeCartons).toBeCloseTo(2 * CARTONS_PAR_PERSONNE * VOLUME_CARTON, 1)
    expect(vide.camion.m3).toBe(3)

    // Le lit, le canapé, le frigo, le lave-linge, la table et 30 cartons : un 12 m³.
    const essentiel = volumeDemenagement(
      Array.from({ length: 30 }, () => ({ chez: null })),
      ['Matelas 160×200', 'Sommier + cadre de lit', 'Canapé', 'Réfrigérateur', 'Lave-linge', 'Table + 2 chaises'].map((nom) => achat(nom)),
    )
    expect(essentiel.cartonsEstimes).toBe(false)
    expect(essentiel.total).toBeGreaterThan(6 * 0.8)
    expect(essentiel.camion.m3).toBe(12)
    expect(essentiel.voyages).toBe(1)
    expect(essentiel.meubles[0].nom).toBe('Canapé')

    // Toute la liste de base et 40 cartons : un T2 entièrement meublé, il faut le 20 m³.
    const complet = volumeDemenagement(Array.from({ length: 40 }, () => ({ chez: null })), LISTE_DE_BASE.map((m) => achat(m.nom)))
    expect(complet.camion.m3).toBe(20)
    expect(complet.voyages).toBe(1)

    // Ce qui reste à acheter ne voyage pas.
    expect(volumeDemenagement([], [achat('Canapé', 'a_acheter'), achat('Armoire', 'trouve')]).volumeMeubles).toBe(0)

    // Trop pour un seul 20 m³ : deux voyages.
    const enorme = volumeDemenagement(Array.from({ length: 200 }, () => ({ chez: null })), Array.from({ length: 6 }, () => achat('Armoire')))
    expect(enorme.camion.m3).toBe(20)
    expect(enorme.voyages).toBe(2)
  })

  it('compte au moins l’estimation tant que tout n’est pas numéroté', () => {
    const debut = volumeDemenagement([{ chez: 'Lou' }, { chez: null }, { chez: null }], [])
    expect(debut.cartons).toBe(2 * CARTONS_PAR_PERSONNE)
    expect(debut.numerotes).toBe(3)
    expect(debut.cartonsEstimes).toBe(true)
  })

  it('compte les cartons par lieu de départ', () => {
    const v = volumeDemenagement([{ chez: 'Lou' }, { chez: 'Thibault' }, { chez: 'Lou' }, { chez: null }], [])
    expect(v.parLieu).toEqual([
      { chez: 'Lou', n: 2 },
      { chez: 'Thibault', n: 1 },
      { chez: null, n: 1 },
    ])
  })

  it('fait un panneau par pièce qui attend des cartons, et dit où elle est sur le plan', () => {
    const cartons = [carton(4, 'Cuisine'), carton(1, 'Cuisine'), carton(2, 'Chambre'), carton(3, 'Garage de papi')]
    const ouverte = panneaux(cartons, t2(false))
    expect(ouverte.map((p) => p.piece)).toEqual(['Cuisine', 'Chambre', 'Garage de papi'])
    expect(ouverte[0].numeros).toEqual([1, 4])
    expect(ouverte[0].ou).toEqual([expect.stringMatching(/^Séjour.* \(coin cuisine\)$/)])
    expect(ouverte[1].ou).toEqual(['Chambre'])
    expect(ouverte[2].ou).toEqual([])

    expect(panneaux(cartons, t2(true))[0].ou).toEqual(['Cuisine'])
    // Pas encore de cartons : toutes les couleurs, pour préparer les panneaux.
    expect(panneaux([], null).length).toBeGreaterThanOrEqual(8)
  })

  it('colore le plan selon les cartons et échappe les noms', () => {
    const plan = t2(false)
    const svg = svgArrivee(plan)!
    expect(svg).toContain(couleurPiece('Salon'))
    expect(svg).toContain(couleurPiece('Chambre'))
    // Cuisine ouverte : une pastille rouge sur l'évier.
    expect(svg).toContain(`fill="${couleurPiece('Cuisine')}"`)
    expect(svgArrivee({})).toBeNull()
    // Seulement les couleurs qui attendent des cartons : la chambre seule.
    const chambre = svgArrivee(plan, ['Chambre'])!
    expect(chambre).toContain(couleurPiece('Chambre'))
    expect(chambre).not.toContain(couleurPiece('Salon'))
    expect(chambre).not.toContain(couleurPiece('Cuisine'))

    const piege = { ...plan, pieces: Object.fromEntries(Object.entries(plan.pieces!).map(([k, p]) => [k, { ...p, nom: p.type === 'chambre' ? '<b>Nid</b>' : p.nom }])) }
    const page = pagePanneaux(panneaux([carton(1, 'Chambre'), carton(2, '<script>')], piege), piege)
    expect(page).toContain('&lt;b&gt;Nid&lt;/b&gt;')
    expect(page).not.toContain('<script>')
    expect(page).toContain('<svg')
    expect(page).toContain('Cartons 1')
    expect(pagePanneaux(panneaux([], null), null)).not.toContain('<svg')
  })
})
