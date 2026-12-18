import { describe, expect, it } from 'vitest'
import { appliquer, estHorsLigne, mettreEnAttente, type Operation } from '../attente'
import type { Donnees } from '../db'
import type { Annonce } from '../types'

const annonce = { id: 'a', checklist: { humidite: true }, notes: null, photos: ['p1.jpg'], edl: {} } as unknown as Annonce
const donnees = {
  foyer: { id: 'f', nom: '', code: '', reglages: {} },
  membres: [],
  annonces: [annonce, { ...annonce, id: 'b' }],
  avis: [{ annonce_id: 'a', user_id: 'u', foyer_id: 'f', notes: { calme: 2 }, commentaire: null }],
  achats: [],
  cartons: [],
  inspirations: [],
} as Donnees

describe('file d’attente hors ligne', () => {
  it('réunit les cases cochées d’une même annonce, avec un nouvel identifiant', () => {
    let f: Operation[] = []
    f = mettreEnAttente(f, { type: 'checklist', annonceId: 'a', valeurs: { bruit: true } })
    const premier = f[0].id
    f = mettreEnAttente(f, { type: 'checklist', annonceId: 'a', valeurs: { fenetres: false } })
    f = mettreEnAttente(f, { type: 'checklist', annonceId: 'b', valeurs: { bruit: true } })
    expect(f).toHaveLength(2)
    expect(f[0]).toMatchObject({ annonceId: 'a', valeurs: { bruit: true, fenetres: false } })
    expect(f[0].id).not.toBe(premier)
  })

  it('garde la dernière version des notes et de l’avis, toutes les photos', () => {
    let f: Operation[] = []
    f = mettreEnAttente(f, { type: 'notes', annonceId: 'a', notes: 'un' })
    f = mettreEnAttente(f, { type: 'notes', annonceId: 'a', notes: 'deux' })
    f = mettreEnAttente(f, { type: 'photo', annonceId: 'a', chemin: 'p2.jpg' })
    f = mettreEnAttente(f, { type: 'photo', annonceId: 'a', chemin: 'p3.jpg' })
    expect(f.map((o) => o.type)).toEqual(['notes', 'photo', 'photo'])
    expect(f[0]).toMatchObject({ notes: 'deux' })
  })

  it('montre les données telles qu’elles seront une fois envoyées', () => {
    const f = [
      { id: '1', type: 'checklist', annonceId: 'a', valeurs: { bruit: true } },
      { id: '2', type: 'notes', annonceId: 'a', notes: 'Proprio sympa' },
      { id: '3', type: 'avis', avis: { annonce_id: 'a', user_id: 'u', foyer_id: 'f', notes: { calme: 5 }, commentaire: 'Calme' } },
      { id: '4', type: 'photo', annonceId: 'a', chemin: 'p2.jpg' },
      { id: '5', type: 'photo', annonceId: 'a', chemin: 'e1.jpg', piece: 'cuisine' },
    ] as Operation[]
    const d = appliquer(donnees, f)
    const a = d.annonces[0]
    expect(a.checklist).toEqual({ humidite: true, bruit: true })
    expect(a.notes).toBe('Proprio sympa')
    expect(a.photos).toEqual(['p1.jpg', 'p2.jpg'])
    expect(a.edl.pieces?.cuisine?.photos).toEqual(['e1.jpg'])
    expect(d.avis).toHaveLength(1)
    expect(d.avis[0].notes).toEqual({ calme: 5 })
    expect(d.annonces[1]).toBe(donnees.annonces[1])
    expect(appliquer(donnees, [])).toBe(donnees)
  })

  it('distingue une coupure réseau d’un refus du serveur', () => {
    expect(estHorsLigne(new TypeError('Failed to fetch'))).toBe(true)
    expect(estHorsLigne(new Error('Pas de connexion internet.'))).toBe(true)
    expect(estHorsLigne(new Error('new row violates row-level security policy'))).toBe(false)
  })
})
