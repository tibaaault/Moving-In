import { describe, expect, it } from 'vitest'
import { esquisser, gabaritDe } from '../esquisse'
import { aimanterMeuble, chevauchements, etirer, liste, pieceEn, surface, verifier, type Plan } from '../plan'

const t2 = (cuisineSeparee = false): Plan => ({
  ...esquisser({ ...gabaritDe({ pieces: 2, surface: 46, balcon: true, cuisine: null, chauffage: null }), cuisineSeparee }),
  dispositions: {},
})
const piece = (p: Plan, type: string) => liste(p.pieces).find((x) => x.type === type)!

describe('étirer le logement', () => {
  it('élargit la chambre : l’entrée, la salle de bain et le WC se décalent, le séjour s’allonge', () => {
    const avant = t2()
    const ch = piece(avant, 'chambre')
    const a = ch.x + ch.l
    const apres = etirer('x', a, 40)(avant)
    expect(piece(apres, 'chambre').l).toBe(ch.l + 40)
    for (const t of ['entree', 'sdb', 'wc']) expect(piece(apres, t).x, t).toBe(piece(avant, t).x + 40)
    expect(piece(apres, 'sejour').l).toBe(piece(avant, 'sejour').l + 40)
    expect(piece(apres, 'balcon')).toEqual(piece(avant, 'balcon'))
    expect(chevauchements(apres)).toEqual([])
    expect(verifier(apres).map((r) => r.texte)).toEqual([])
    // Les équipements restent dans leur pièce.
    for (const m of liste(apres.meubles)) expect(pieceEn(apres, m.x, m.y)?.id, m.type).toBe(pieceEn(avant, liste(avant.meubles).find((x) => x.id === m.id)!.x, liste(avant.meubles).find((x) => x.id === m.id)!.y)?.id)
    const profondeur = Math.max(...liste(avant.pieces).filter((p) => p.type !== 'balcon').map((p) => p.y + p.p)) - Math.min(...liste(avant.pieces).filter((p) => p.type !== 'balcon').map((p) => p.y))
    expect(surface(apres) - surface(avant)).toBeCloseTo((40 * profondeur) / 1e4, 1)
  })

  it('se défait exactement', () => {
    const avant = t2(true)
    const ch = piece(avant, 'chambre')
    const a = ch.x + ch.l
    expect(JSON.stringify(etirer('x', a + 60, -60)(etirer('x', a, 60)(avant)))).toBe(JSON.stringify(avant))
    const s = piece(avant, 'sejour')
    const b = s.y + s.p
    expect(JSON.stringify(etirer('y', b + 30, -30)(etirer('y', b, 30)(avant)))).toBe(JSON.stringify(avant))
    // Raccourci, un mur garde ses portes : celle qui dépasse est ramenée dedans.
    const court = etirer('y', b, -30)(avant)
    for (const o of liste(court.ouvertures)) expect(o.pos + o.largeur, o.id).toBeLessThanOrEqual(o.cote === 'n' || o.cote === 's' ? court.pieces![o.piece].l : court.pieces![o.piece].p)
  })

  it('allonge le séjour : tout l’arrière recule, le balcon reste devant', () => {
    const avant = t2(true)
    const s = piece(avant, 'sejour')
    const apres = etirer('y', s.y + s.p, 50)(avant)
    expect(piece(apres, 'sejour').p).toBe(s.p + 50)
    expect(piece(apres, 'cuisine').p).toBe(piece(avant, 'cuisine').p + 50)
    for (const t of ['chambre', 'entree', 'sdb', 'wc']) expect(piece(apres, t).y, t).toBe(piece(avant, t).y + 50)
    expect(piece(apres, 'balcon')).toEqual(piece(avant, 'balcon'))
    expect(chevauchements(apres)).toEqual([])
    expect(verifier(apres).map((r) => r.texte)).toEqual([])
  })

  it('ne réduit pas une pièce sous 50 cm', () => {
    const avant = t2()
    const ch = piece(avant, 'chambre')
    const apres = etirer('x', ch.x + ch.l, -10_000)(avant)
    expect(piece(apres, 'chambre').l).toBe(50)
    expect(etirer('x', 0, 0)(avant)).toBe(avant)
  })

  it('aimante un radiateur au mur sans le faire passer de l’autre côté', () => {
    const plan = t2()
    const ch = piece(plan, 'chambre')
    const rad = liste(plan.meubles).find((m) => m.type === 'radiateur' && pieceEn(plan, m.x, m.y)?.id === ch.id)!
    const bas = ch.y + ch.p
    // Glissé un peu : il revient contre le mur, côté chambre.
    expect(aimanterMeuble(plan, rad, rad.x + 60, bas - 3)).toEqual({ x: rad.x + 60, y: bas - 5 })
    expect(aimanterMeuble(plan, rad, rad.x + 60, bas - 9)).toEqual({ x: rad.x + 60, y: bas - 5 })
  })
})
