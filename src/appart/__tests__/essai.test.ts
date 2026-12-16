import { afterEach, describe, expect, it } from 'vitest'
import { annonceEssai, ecrirePlanEssai, ID_ESSAI, lirePlanEssai, oublierPlanEssai, planEssaiNeuf } from '../essai'
import { estFixe, liste, poser, nouveauMeuble } from '../plan'

// Un localStorage minimal : les tests tournent sous Node.
const stock = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => stock.get(k) ?? null,
    setItem: (k: string, v: string) => void stock.set(k, v),
    removeItem: (k: string) => void stock.delete(k),
  },
})

describe('plan d’essai', () => {
  afterEach(() => stock.clear())

  it('part du T2 d’exemple sans nos meubles, mais avec la salle de bain et la cuisine', () => {
    const p = planEssaiNeuf()
    expect(liste(p.pieces).length).toBeGreaterThan(3)
    expect(liste(p.ouvertures).length).toBeGreaterThan(3)
    const m = liste(p.meubles)
    expect(m.length).toBeGreaterThan(0)
    expect(m.every((x) => estFixe(x.type))).toBe(true)
    expect(m.some((x) => x.type === 'wc')).toBe(true)
  })

  it('se garde sur le téléphone et s’oublie à la déconnexion', () => {
    expect(lirePlanEssai()).toBeNull()
    expect(liste(annonceEssai('f').plan?.meubles).every((x) => estFixe(x.type))).toBe(true)
    const p = poser('meubles', { ...nouveauMeuble('lit160', 100, 100), id: 'lit' })(planEssaiNeuf())
    ecrirePlanEssai(p)
    expect(lirePlanEssai()).toEqual(p)
    const a = annonceEssai('f')
    expect(a.id).toBe(ID_ESSAI)
    expect(a.plan?.meubles?.lit?.type).toBe('lit160')
    oublierPlanEssai()
    expect(lirePlanEssai()).toBeNull()
  })

  it('ignore un contenu illisible', () => {
    stock.set('moving-in.plan-essai', '{pas du json')
    expect(lirePlanEssai()).toBeNull()
    stock.set('moving-in.plan-essai', '[1,2]')
    expect(lirePlanEssai()).toBeNull()
  })
})
