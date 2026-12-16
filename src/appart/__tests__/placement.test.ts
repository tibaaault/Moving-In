import { describe, expect, it } from 'vitest'
import { placerTous, trouverPlace } from '../placement'
import { boite, boitePiece, estFixe, exemple, liste, nouveauMeuble, pieceEn, verifier, type Meuble, type Plan, type TypeMeuble } from '../plan'

/** Le T2 d'exemple sans nos meubles. */
function vide(): Plan {
  const p = exemple()
  return { ...p, meubles: Object.fromEntries(liste(p.meubles).filter((m) => estFixe(m.type)).map((m) => [m.id, m])) }
}
const neuf = (type: TypeMeuble, i: number): Meuble => ({ ...nouveauMeuble(type, 0, 0), id: `${type}-${i}` })
const avec = (p: Plan, ms: Meuble[]): Plan => ({ ...p, meubles: { ...p.meubles, ...Object.fromEntries(ms.map((m) => [m.id, m])) } })
const graves = (p: Plan) => verifier(p).filter((r) => /chevauchent|heurte|masque|dépasse|à côté du plan|aucun côté/.test(r.texte))

describe('placement automatique', () => {
  it('meuble tout le T2 d’exemple sans rien qui coince', () => {
    const types: TypeMeuble[] = ['canape3', 'meuble_tv', 'table_basse', 'tapis', 'frigo', 'table4', 'chaise', 'chaise', 'chaise', 'chaise', 'armoire', 'lit160', 'chevet', 'chevet', 'lave_linge']
    const ms = types.map(neuf)
    const poses = placerTous(vide(), ms.map((meuble) => ({ meuble, pieces: meuble.type === 'lave_linge' ? ['sdb' as const] : [] })))
    expect(poses.map((m) => m.id)).toEqual(ms.map((m) => m.id))
    const p = avec(vide(), poses)
    expect(graves(p).map((r) => r.texte)).toEqual([])
    const ou = (id: string) => pieceEn(p, poses.find((m) => m.id === id)!.x, poses.find((m) => m.id === id)!.y)?.type
    expect(ou('lit160-11')).toBe('chambre')
    expect(ou('armoire-10')).toBe('chambre')
    expect(ou('canape3-0')).toBe('sejour')
    expect(ou('lave_linge-14')).toBe('sdb')
    // Les deux chevets de part et d'autre de la tête du lit.
    const lit = boite(poses.find((m) => m.type === 'lit160')!)
    const chevets = poses.filter((m) => m.type === 'chevet').map(boite)
    expect(chevets).toHaveLength(2)
    expect(chevets.every((c) => Math.min(Math.abs(c.x2 - lit.x1), Math.abs(c.x1 - lit.x2), Math.abs(c.y2 - lit.y1), Math.abs(c.y1 - lit.y2)) < 15)).toBe(true)
    expect(chevets[0].x1 < lit.x1 !== chevets[1].x1 < lit.x1 || chevets[0].y1 < lit.y1 !== chevets[1].y1 < lit.y1).toBe(true)
    // La télé regarde le canapé.
    const canape = poses.find((m) => m.type === 'canape3')!
    const tv = poses.find((m) => m.type === 'meuble_tv')!
    expect((canape.rot + 180) % 360).toBe(tv.rot)
    // Les chaises touchent la table.
    const table = boite(poses.find((m) => m.type === 'table4')!)
    expect(poses.filter((m) => m.type === 'chaise').every((c) => {
      const b = boite(c)
      return Math.min(b.x2, table.x2) - Math.max(b.x1, table.x1) >= 0 && Math.min(b.y2, table.y2) - Math.max(b.y1, table.y1) >= 0
    })).toBe(true)
  })

  it('met à côté du plan ce qui ne tient nulle part', () => {
    const p = vide()
    const enorme = { ...neuf('bloc', 0), l: 900, p: 900 }
    expect(trouverPlace(p, enorme)).toBeNull()
    const [m] = placerTous(p, [{ meuble: enorme }])
    const droite = Math.max(...liste(p.pieces).map((q) => boitePiece(q).x2))
    expect(boite(m).x1).toBeGreaterThanOrEqual(droite + 100 - 1)
  })

  it('retrouve une place à un meuble mal posé', () => {
    const p = avec(vide(), [{ ...neuf('armoire', 0), x: 380, y: 520 }])
    expect(graves(p).length).toBeGreaterThan(0)
    const m = p.meubles!['armoire-0']
    const q = avec(p, [{ ...m, ...trouverPlace(p, m)! }])
    expect(graves(q)).toEqual([])
  })

  it('donne toujours la même place', () => {
    const m = neuf('canape3', 0)
    expect(trouverPlace(vide(), m)).toEqual(trouverPlace(vide(), m))
  })
})
