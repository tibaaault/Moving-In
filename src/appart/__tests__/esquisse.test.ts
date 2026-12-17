import { describe, expect, it } from 'vitest'
import { esquisser, gabaritDe, lireMesure, nomType, type Gabarit } from '../esquisse'
import { LISTE_DE_BASE } from '../meubler'
import { placerTous } from '../placement'
import { boitePiece, liste, ligneOuverture, meublesDepuisNom, nouveauMeuble, pieceEn, recouvre, surface, verifier, type Plan, type TypePiece } from '../plan'

const g = (pieces: number, surface: number, autres: Partial<Gabarit> = {}): Gabarit => ({
  ...gabaritDe({ pieces, surface, balcon: false, cuisine: null, chauffage: null }),
  ...autres,
})

const CAS: [string, Gabarit][] = [
  ['studio de 18 m²', g(1, 18)],
  ['studio de 28 m²', g(1, 28)],
  ['studio, cuisine à part', g(1, 30, { cuisineSeparee: true })],
  ['T2 de 38 m² sans WC séparé', g(2, 38, { wcSepare: false })],
  ['T2 de 45 m² avec balcon', g(2, 45, { balcon: true })],
  ['T2 de 60 m², cuisine à part', g(2, 60, { cuisineSeparee: true })],
  ['T3 de 63 m²', g(3, 63, { balcon: true })],
  ['T3 de 55 m² sans WC séparé', g(3, 55, { wcSepare: false })],
  ['T4 de 82 m², cuisine à part', g(4, 82, { cuisineSeparee: true })],
  ['T5 de 100 m²', g(5, 100)],
]

/** De pièce en pièce par les portes, depuis la porte d'entrée. */
function accessibles(plan: Plan): Set<string> {
  const voisins = new Map<string, Set<string>>()
  for (const o of liste(plan.ouvertures)) {
    const p = plan.pieces![o.piece]
    const l = ligneOuverture(o, p)
    const m = (l.a + l.b) / 2
    const d = 5
    const autre =
      o.cote === 'n' ? pieceEn(plan, m, l.c - d) : o.cote === 's' ? pieceEn(plan, m, l.c + d) : o.cote === 'o' ? pieceEn(plan, l.c - d, m) : pieceEn(plan, l.c + d, m)
    if (!autre || autre.id === p.id || o.type === 'fenetre') continue
    for (const [a, b] of [[p.id, autre.id], [autre.id, p.id]]) voisins.set(a, (voisins.get(a) ?? new Set()).add(b))
  }
  const depart = liste(plan.ouvertures).find((o) => o.type === 'porte_entree')!.piece
  const vus = new Set([depart])
  const file = [depart]
  while (file.length)
    for (const v of voisins.get(file.shift()!) ?? [])
      if (!vus.has(v)) {
        vus.add(v)
        file.push(v)
      }
  return vus
}

describe('esquisse d’après l’annonce', () => {
  it.each(CAS)('%s : la bonne surface, tout desservi, rien qui coince', (_nom, gab) => {
    const plan = esquisser(gab)
    const pieces = liste(plan.pieces)
    expect(plan.esquisse).toBe(true)
    expect(Math.abs(surface(plan) - gab.surface) / gab.surface).toBeLessThan(0.08)
    // Des pièces qui ne se chevauchent pas, aux dimensions plausibles.
    for (let i = 0; i < pieces.length; i++)
      for (let j = i + 1; j < pieces.length; j++) expect(recouvre(boitePiece(pieces[i]), boitePiece(pieces[j])), `${pieces[i].nom} / ${pieces[j].nom}`).toBe(false)
    for (const p of pieces.filter((p) => p.type === 'chambre' || p.type === 'sejour')) expect(Math.min(p.l, p.p), p.nom).toBeGreaterThanOrEqual(240)
    expect(pieces.filter((p) => p.type === 'chambre')).toHaveLength(gab.pieces - 1)
    expect(pieces.some((p) => p.type === 'balcon')).toBe(gab.balcon)
    expect(pieces.some((p) => p.type === 'cuisine')).toBe(gab.cuisineSeparee)
    expect(pieces.some((p) => p.type === 'wc')).toBe(gab.wcSepare && gab.pieces > 1)
    // Chaque ouverture tient dans son mur.
    for (const o of liste(plan.ouvertures)) {
      const p = plan.pieces![o.piece]
      expect(o.pos, o.id).toBeGreaterThanOrEqual(0)
      expect(o.pos + o.largeur, o.id).toBeLessThanOrEqual(o.cote === 'n' || o.cote === 's' ? p.l : p.p)
    }
    // On entre, et l'on va partout.
    const vus = accessibles(plan)
    expect(pieces.filter((p) => !vus.has(p.id)).map((p) => p.nom)).toEqual([])
    // Évier, douche, lavabo et WC à leur place, sans remarque.
    const ou = (t: string) => liste(plan.meubles).filter((m) => m.type === t).map((m) => pieceEn(plan, m.x, m.y)?.type)
    expect(ou('evier')).toEqual([gab.cuisineSeparee ? 'cuisine' : 'sejour'])
    expect(ou('douche')).toEqual(['sdb'])
    expect(ou('lavabo')).toEqual(['sdb'])
    expect(ou('wc')).toEqual([gab.wcSepare && gab.pieces > 1 ? 'wc' : 'sdb'])
    expect(ou('radiateur').length).toBeGreaterThanOrEqual(gab.pieces)
    expect(verifier(plan).map((r) => r.texte)).toEqual([])
  })

  it('pose la liste de base dans un T2 esquissé', () => {
    const plan = esquisser(g(2, 45, { balcon: true }))
    const PIECES: Record<string, TypePiece[]> = { Chambre: ['chambre'], Salon: ['sejour'], Cuisine: ['cuisine', 'sejour'], 'Salle de bain': ['sdb'], Entrée: ['entree'] }
    const items = LISTE_DE_BASE.flatMap((a, i) =>
      meublesDepuisNom(a.nom).map((t, j) => ({ meuble: { ...nouveauMeuble(t, 0, 0), id: `${i}-${j}` }, pieces: PIECES[a.piece] ?? [], pres: j ? `${i}-0` : undefined })),
    )
    const poses = placerTous(plan, items)
    const p = { ...plan, meubles: { ...plan.meubles, ...Object.fromEntries(poses.map((m) => [m.id, m])) } }
    expect(verifier(p).filter((r) => /chevauchent|heurte|masque|dépasse|à côté du plan|aucun côté/.test(r.texte)).map((r) => r.texte)).toEqual([])
  })

  it('lit une mesure notée en visite', () => {
    expect(lireMesure('3,2 × 3,8')).toEqual({ a: 320, b: 380 })
    expect(lireMesure('3.20 x 3.80 m')).toEqual({ a: 320, b: 380 })
    expect(lireMesure('320 × 410 cm')).toEqual({ a: 320, b: 410 })
    expect(lireMesure('3m20 sur 3m85')).toEqual({ a: 320, b: 385 })
    expect(lireMesure('environ 3 m')).toBeNull()
    expect(lireMesure('12 x 30')).toBeNull()
    expect(lireMesure('')).toBeNull()
    expect(gabaritDe({ pieces: 2, surface: 45, balcon: null, cuisine: null, chauffage: null, checklist: { m_chambre: '3,2 × 3,8' } }).chambre).toEqual({ a: 320, b: 380 })
    // Seulement pour un T2 : une chambre parmi plusieurs, on ne sait pas laquelle.
    expect(gabaritDe({ pieces: 3, surface: 63, balcon: null, cuisine: null, chauffage: null, checklist: { m_chambre: '3,2 × 3,8' } }).chambre).toBeUndefined()
  })

  it.each([
    [{ a: 320, b: 380 }, true],
    [{ a: 420, b: 290 }, true],
    [{ a: 250, b: 270 }, false],
  ])('dessine la chambre mesurée %o', (chambre, wcSepare) => {
    const gab = g(2, 46, { chambre, wcSepare })
    const plan = esquisser(gab)
    const pieces = liste(plan.pieces)
    const ch = pieces.find((p) => p.type === 'chambre')!
    expect([ch.l, ch.p].sort()).toEqual([chambre.a, chambre.b].sort())
    for (let i = 0; i < pieces.length; i++)
      for (let j = i + 1; j < pieces.length; j++) expect(recouvre(boitePiece(pieces[i]), boitePiece(pieces[j]))).toBe(false)
    const vus = accessibles(plan)
    expect(pieces.filter((p) => !vus.has(p.id)).map((p) => p.nom)).toEqual([])
    expect(verifier(plan).map((r) => r.texte)).toEqual([])
    expect(Math.abs(surface(plan) - 46) / 46).toBeLessThan(0.15)
  })

  it('un balcon toujours accessible, des radiateurs sous les fenêtres, quelle que soit la surface', () => {
    const rates: string[] = []
    for (const avecBalcon of [true, false])
    for (const pieces of [1, 2, 3, 4])
      for (let surf = 22 + pieces * 8; surf <= 100; surf += 3) {
        const plan = esquisser(g(pieces, surf, { balcon: avecBalcon }))
        const vus = accessibles(plan)
        for (const p of liste(plan.pieces)) if (!vus.has(p.id)) rates.push(`${pieces} pièces, ${surf} m² : ${p.nom} inaccessible`)
        const remarques = verifier(plan).map((r) => r.texte)
        if (remarques.length) rates.push(`${pieces} pièces, ${surf} m² : ${remarques.join(' ; ')}`)
        // Deux radiateurs ne se touchent pas.
        const rads = liste(plan.meubles).filter((m) => m.type === 'radiateur')
        for (let i = 0; i < rads.length; i++)
          for (let j = i + 1; j < rads.length; j++)
            if (Math.hypot(rads[i].x - rads[j].x, rads[i].y - rads[j].y) < 100) rates.push(`${pieces} pièces, ${surf} m² : radiateurs collés`)
      }
    expect(rates).toEqual([])
  })

  it('toujours la même esquisse pour la même annonce', () => {
    const gab = g(3, 63, { balcon: true, cuisineSeparee: true })
    expect(JSON.stringify(esquisser(gab))).toBe(JSON.stringify(esquisser(gab)))
  })

  it('lit l’annonce : pièces, surface, balcon, cuisine, chauffage au sol', () => {
    expect(gabaritDe({ pieces: 2, surface: 46, balcon: true, cuisine: 'equipee', chauffage: 'Collectif' })).toEqual({
      surface: 46,
      pieces: 2,
      cuisineSeparee: false,
      balcon: true,
      wcSepare: true,
      radiateurs: true,
      cuisineNue: false,
    })
    expect(gabaritDe({ pieces: null, surface: null, balcon: null, cuisine: null, chauffage: null })).toMatchObject({ pieces: 2, surface: 45 })
    expect(gabaritDe({ pieces: 3, surface: null, balcon: null, cuisine: null, chauffage: null }).surface).toBe(63)
    expect(gabaritDe({ pieces: null, surface: 26, balcon: null, cuisine: null, chauffage: null })).toMatchObject({ pieces: 1, wcSepare: false })
    expect(gabaritDe({ pieces: 2, surface: 40, balcon: null, cuisine: 'nue', chauffage: 'Chauffage au sol' })).toMatchObject({ radiateurs: false, cuisineNue: true })
    expect(gabaritDe({ pieces: 2, surface: 40, balcon: null, cuisine: null, chauffage: 'Électrique, plancher chauffant' }).radiateurs).toBe(false)
    expect(nomType(1)).toBe('Studio')
    expect(nomType(3)).toBe('T3')
  })

  it('sans radiateurs au chauffage au sol, et l’évier seul dans une cuisine nue', () => {
    const plan = esquisser(g(2, 45, { radiateurs: false, cuisineNue: true }))
    const types = liste(plan.meubles).map((m) => m.type)
    expect(types).not.toContain('radiateur')
    expect(types).not.toContain('plan_travail')
    expect(types).toContain('evier')
  })
})
