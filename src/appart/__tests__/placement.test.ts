import { describe, expect, it } from 'vitest'
import { placerTous, trouverPlace } from '../placement'
import { boite, boitePiece, estFixe, exemple, gene, liste, meublesDepuisNom, nouveauMeuble, pieceEn, verifier, type Meuble, type Plan, type TypeMeuble, type TypePiece } from '../plan'
import { coutPlan, LISTE_DE_BASE } from '../meubler'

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

  it('pose toute la liste de base, chaises avec leur table et leur bureau', () => {
    const PIECES: Record<string, TypePiece[]> = { Chambre: ['chambre'], Salon: ['sejour'], Cuisine: ['cuisine', 'sejour'], 'Salle de bain': ['sdb'], Entrée: ['entree'], Bureau: ['autre', 'chambre', 'sejour'] }
    const items = LISTE_DE_BASE.flatMap((a, i) => {
      const types = meublesDepuisNom(a.nom)
      return types.map((t, j) => ({ meuble: { ...nouveauMeuble(t, 0, 0), id: `${i}-${j}` }, pieces: PIECES[a.piece] ?? [], pres: j ? `${i}-0` : undefined }))
    })
    // Un seul lit (matelas et sommier sont le même meuble), deux chevets, la table et ses deux chaises, le bureau et la sienne.
    expect(items.filter((x) => x.meuble.type === 'lit160')).toHaveLength(1)
    expect(items.filter((x) => x.meuble.type === 'chevet')).toHaveLength(2)
    expect(items.filter((x) => x.meuble.type === 'chaise')).toHaveLength(3)
    expect(items.some((x) => x.meuble.type === 'tapis' && x.pieces.includes('sdb'))).toBe(false)
    const poses = placerTous(vide(), items)
    const p = avec(vide(), poses)
    expect(graves(p).map((r) => r.texte)).toEqual([])
    expect(verifier(p).map((r) => r.texte)).toEqual([])
    const bureau = boite(poses.find((m) => m.type === 'bureau')!)
    const saChaise = poses.find((m) => m.type === 'chaise' && m.id.endsWith('-1') && items.find((x) => x.meuble.id === m.id)?.pres === `${poses.find((q) => q.type === 'bureau')!.id}`)!
    const c = boite(saChaise)
    expect(Math.min(c.x2, bureau.x2) - Math.max(c.x1, bureau.x1) >= 0 && Math.min(c.y2, bureau.y2) - Math.max(c.y1, bureau.y1) >= 0).toBe(true)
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

describe('chaque chose dans sa pièce', () => {
  /** Le T2 d'exemple sans aucun meuble. */
  const nu = (): Plan => ({ ...exemple(), meubles: {} })

  it('les toilettes vont dans les WC, même demandées depuis le séjour', () => {
    const wc = { ...nouveauMeuble('wc', 300, 200), id: 'wc-x' }
    const p = trouverPlace(nu(), wc, ['sejour'], 'sejour')!
    expect(pieceEn(nu(), p.x, p.y)?.type).toBe('wc')
  })

  it('jamais dans le séjour ni la chambre quand les WC et la salle de bain sont pleins', () => {
    // Le T2 d'exemple a déjà ses toilettes, sa douche, son lavabo et son lave-linge.
    const p = exemple()
    for (let i = 0; i < 4; i++) {
      const m = { ...nouveauMeuble('wc', 300, 200), id: `wc-${i}` }
      const ici = trouverPlace(p, m, ['sejour'], 'sejour')
      if (!ici) break
      expect(['wc', 'sdb']).toContain(pieceEn(p, ici.x, ici.y)?.type)
      p.meubles = { ...p.meubles, [m.id]: { ...m, ...ici } }
    }
    const baignoire = { ...nouveauMeuble('baignoire', 300, 200), id: 'b' }
    const ici = trouverPlace(p, baignoire)
    if (ici) expect(pieceEn(p, ici.x, ici.y)?.type).toBe('sdb')
  })

  it('un plan sans salle de bain ni WC : pas de place pour une douche', () => {
    const p = nu()
    const sans = { ...p, pieces: Object.fromEntries(liste(p.pieces).filter((q) => q.type !== 'sdb' && q.type !== 'wc').map((q) => [q.id, q])) }
    expect(trouverPlace(sans, { ...nouveauMeuble('douche', 0, 0), id: 'd' })).toBeNull()
    // Un évier peut aller dans le séjour (cuisine ouverte), jamais dans la chambre.
    const evier = trouverPlace(sans, { ...nouveauMeuble('evier', 0, 0), id: 'e' }, ['chambre'], 'chambre')!
    expect(pieceEn(sans, evier.x, evier.y)?.type).toBe('sejour')
  })

  it('emprise rouge et remarque quand on la pose à la main au mauvais endroit', () => {
    const p = nu()
    const wc = { ...nouveauMeuble('wc', 300, 200), id: 'wc-x' }
    expect(gene(p, wc)).toBe('Va dans les WC ou la salle de bain')
    expect(verifier({ ...p, meubles: { [wc.id]: wc } }).map((r) => r.texte)).toContain('Toilettes dans le séjour : à mettre dans les WC ou la salle de bain.')
    const ll = { ...nouveauMeuble('lave_linge', 165, 585), id: 'll' }
    expect(gene(p, ll)).toBe('Pas dans la chambre')
    // Le T2 d'exemple, lui, est en ordre.
    expect(verifier(exemple()).filter((r) => / à mettre /.test(r.texte))).toEqual([])
  })
})

describe('radiateurs', () => {
  it('signale un meuble haut devant un radiateur, et le placement le laisse libre', () => {
    const p = exemple()
    const rad = liste(p.meubles).find((m) => m.type === 'radiateur' && m.y < 50)!
    const devant = { ...nouveauMeuble('bibliotheque', rad.x, rad.y + 25), id: 'bib' }
    expect(verifier({ ...p, meubles: { ...p.meubles, bib: devant } }).some((r) => r.texte.includes('devant le radiateur'))).toBe(true)
    const vide2: Plan = { ...p, meubles: Object.fromEntries(liste(p.meubles).filter((m) => estFixe(m.type)).map((m) => [m.id, m])) }
    const poses = placerTous(vide2, (['canape3', 'bibliotheque', 'buffet', 'armoire', 'commode', 'lit160'] as TypeMeuble[]).map((t, i) => ({ meuble: { ...nouveauMeuble(t, 0, 0), id: `${t}-${i}` } })))
    const q = { ...vide2, meubles: { ...vide2.meubles, ...Object.fromEntries(poses.map((m) => [m.id, m])) } }
    expect(verifier(q).filter((r) => r.texte.includes('radiateur'))).toEqual([])
  })

  it('reconnaît les plaques de cuisson', () => {
    expect(meublesDepuisNom('Plaques de cuisson')).toEqual(['cuisiniere'])
  })
})

describe('déco', () => {
  it('rideaux devant les fenêtres, cadres au-dessus du canapé, suspension au-dessus de la table', () => {
    const base = placerTous(vide(), (['canape3', 'table4'] as TypeMeuble[]).map((t, i) => ({ meuble: neuf(t, i) })))
    const p0 = avec(vide(), base)
    const deco = placerTous(p0, (['rideaux', 'rideaux', 'cadres', 'suspension', 'miroir', 'etagere_murale'] as TypeMeuble[]).map((t, i) => ({ meuble: neuf(t, 10 + i), pieces: ['sejour' as const] })))
    const p = avec(p0, deco)
    expect(verifier(p).map((r) => r.texte)).toEqual([])
    const de = (t: TypeMeuble) => deco.filter((m) => m.type === t)
    // Les deux fenêtres du séjour, en haut du plan.
    expect(de('rideaux').map((r) => r.x).sort((a, b) => a - b)).toEqual([140, 460])
    expect(de('rideaux').every((r) => r.rot === 0 && r.y === 7.5)).toBe(true)
    const canape = base.find((m) => m.type === 'canape3')!
    const cadres = de('cadres')[0]
    expect(cadres.rot).toBe(canape.rot)
    expect(Math.hypot(cadres.x - canape.x, cadres.y - canape.y)).toBeLessThan(60)
    const table = base.find((m) => m.type === 'table4')!
    expect([de('suspension')[0].x, de('suspension')[0].y]).toEqual([table.x, table.y])
    // Tout est au mur, rien devant une porte ou une fenêtre.
    for (const m of [...de('miroir'), ...de('etagere_murale')]) expect(pieceEn(p, m.x, m.y)?.type).toBe('sejour')
  })
})

describe('budget des meubles posés', () => {
  it('prix de la liste une fois par objet, sinon prix indicatif ; rien pour ce qu’on a déjà ni pour la douche', () => {
    const achat = (id: string, statut: 'a_acheter' | 'achete' | 'deja', prix_estime: number | null, prix_reel: number | null = null) => ({ id, statut, prix_estime, prix_reel })
    const achats = [achat('t', 'a_acheter', 180), achat('c', 'achete', 600, 520), achat('l', 'deja', 350)]
    const meubles: { type: TypeMeuble; achat?: string }[] = [
      { type: 'table4', achat: 't' },
      // Les chaises de « Table + 2 chaises » : déjà dans le prix de la table.
      { type: 'chaise', achat: 't' },
      { type: 'chaise', achat: 't' },
      { type: 'canape3', achat: 'c' },
      { type: 'lit160', achat: 'l' },
      { type: 'cadre' },
      { type: 'douche' },
    ]
    expect(coutPlan(meubles, achats)).toEqual({ total: 180 + 520 + 25, paye: 520, indicatif: 25, aNous: 1 })
    // Sans prix dans la liste, le prix indicatif.
    expect(coutPlan([{ type: 'fauteuil' as const, achat: 'x' }], [achat('x', 'a_acheter', null)]).total).toBe(150)
  })
})
