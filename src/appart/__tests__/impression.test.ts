import { describe, expect, it } from 'vitest'
import { inventaire, miseEnPage, pagePlan, svgPlan } from '../impression'
import { exemple, type Plan } from '../plan'

describe('plan à imprimer', () => {
  it('prend la plus grande échelle qui tient sur une A4', () => {
    // Un T2 de 8 m × 6 m : 1:50 en paysage (9,4 m × 7,4 m de dessin avec les marges).
    expect(miseEnPage(800, 600)).toEqual({ echelle: 50, sens: 'paysage' })
    // Un logement tout en longueur passe en portrait.
    expect(miseEnPage(500, 1100).sens).toBe('portrait')
    // Une maison de 20 m : 1:100.
    expect(miseEnPage(2000, 1000).echelle).toBe(100)
    // Hors des échelles usuelles : juste à la taille.
    expect(miseEnPage(6000, 3000).echelle).toBeGreaterThan(200)
  })

  it('dessine à la taille réelle sur la feuille', () => {
    const plan = exemple()
    const svg = svgPlan(plan, 50)!
    const largeur = Number(svg.match(/width="([\d.]+)mm"/)![1])
    const vue = Number(svg.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+)/)![1])
    // 1:50 : 1 cm du plan = 0,2 mm sur la feuille.
    expect(largeur).toBeCloseTo(vue * 0.2, 0)
    expect(svg).toContain('Séjour')
    expect(svg).not.toContain('undefined')
    expect(svg).not.toContain('NaN')
  })

  it('liste les meubles avec leurs dimensions, sans la douche ni l’évier', () => {
    const plan: Plan = {
      pieces: { s: { id: 's', nom: 'Séjour', type: 'sejour', x: 0, y: 0, l: 400, p: 500 } },
      meubles: {
        c: { id: 'c', type: 'canape3', nom: 'Canapé', x: 200, y: 100, l: 210, p: 95, h: 85, rot: 0 },
        e: { id: 'e', type: 'evier', nom: 'Évier', x: 50, y: 400, l: 120, p: 60, h: 90, rot: 0 },
      },
    }
    expect(inventaire(plan)).toEqual([{ nom: 'Canapé', dims: '210 × 95 × 85 cm', piece: 'Séjour' }])
  })

  it('écrit une page complète, échappée', () => {
    const plan = exemple()
    const page = pagePlan({ ...plan, nord: 30 }, 'T2 <Vieux-Lille>')!
    expect(page).toContain('T2 &lt;Vieux-Lille&gt;')
    expect(page).toContain('Échelle 1:')
    expect(page).toContain('rotate(30')
    expect(page).toContain('Meubles posés')
    expect(pagePlan({}, 'vide')).toBeNull()
  })
})
