import { describe, expect, it } from 'vitest'
import { bilanCartons, chercherCartons, couleurPiece, pageEtiquettes, PIECES_CARTON, statutSuivant, texteSur } from '../cartons'
import type { Carton } from '../types'

let n = 0
const carton = (c: Partial<Carton>): Carton => ({
  id: `c${++n}`,
  foyer_id: 'f',
  numero: n,
  piece: 'Divers',
  contenu: '',
  chez: null,
  fragile: false,
  urgent: false,
  statut: 'pret',
  created_by: null,
  created_at: '2027-01-20',
  updated_at: '2027-01-20',
  ...c,
})

const cartons = [
  carton({ numero: 1, piece: 'Cuisine', contenu: 'Bouilloire, cafetière, 4 tasses', urgent: true, fragile: true }),
  carton({ numero: 2, piece: 'Chambre', contenu: 'Draps, couette, oreillers', urgent: true, chez: 'Lou' }),
  carton({ numero: 3, piece: 'Salon', contenu: 'Livres de poche', statut: 'arrive' }),
  carton({ numero: 12, piece: 'Cuisine', contenu: 'Verres à pied', fragile: true, statut: 'deballe' }),
]

describe('cartons', () => {
  it('retrouve un objet, sans accents ni majuscules, au singulier comme au pluriel', () => {
    expect(chercherCartons(cartons, 'bouilloire').map((c) => c.numero)).toEqual([1])
    expect(chercherCartons(cartons, 'Cafetiere').map((c) => c.numero)).toEqual([1])
    expect(chercherCartons(cartons, 'drap').map((c) => c.numero)).toEqual([2])
    expect(chercherCartons(cartons, 'verre').map((c) => c.numero)).toEqual([12])
    expect(chercherCartons(cartons, 'livres poche').map((c) => c.numero)).toEqual([3])
    expect(chercherCartons(cartons, 'cuisine').map((c) => c.numero)).toEqual([1, 12])
    expect(chercherCartons(cartons, 'lou').map((c) => c.numero)).toEqual([2])
    expect(chercherCartons(cartons, '  ')).toHaveLength(4)
  })

  it('trouve un carton par son numéro', () => {
    expect(chercherCartons(cartons, '12').map((c) => c.contenu)).toEqual(['Verres à pied'])
    expect(chercherCartons(cartons, 'n° 2').map((c) => c.numero)).toEqual([2])
    expect(chercherCartons(cartons, '99')).toEqual([])
  })

  it('fait le bilan : fragiles, à ouvrir en premier, arrivés, par pièce dans l’ordre des couleurs', () => {
    expect(bilanCartons(cartons)).toEqual({
      total: 4,
      fragiles: 2,
      urgents: 2,
      arrives: 2,
      deballes: 1,
      parPiece: [
        { piece: 'Cuisine', n: 2 },
        { piece: 'Salon', n: 1 },
        { piece: 'Chambre', n: 1 },
      ],
    })
  })

  it('passe d’un statut au suivant', () => {
    expect(statutSuivant('pret')).toBe('arrive')
    expect(statutSuivant('arrive')).toBe('deballe')
    expect(statutSuivant('deballe')).toBe('pret')
  })

  it('imprime une étiquette par carton, dans l’ordre, sans laisser passer de HTML', () => {
    const page = pageEtiquettes([...cartons, carton({ numero: 5, contenu: '<script>alert(1)</script> & co', piece: 'Bureau' })])
    expect(page.match(/class="e"/g)).toHaveLength(5)
    expect(page).not.toContain('<script>alert')
    expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; co')
    expect(page.indexOf('>12<')).toBeGreaterThan(page.indexOf('>5<'))
    expect(page).toContain(`background:${couleurPiece('Cuisine')}`)
    expect(page).toContain('FRAGILE')
    expect(page).toContain('À OUVRIR EN PREMIER')
  })

  it('écrit en blanc ou en noir selon la couleur de la pièce, toujours lisible', () => {
    expect(texteSur('#2f6fd0')).toBe('#ffffff')
    expect(texteSur('#d4b106')).toBe('#111111')
    for (const p of PIECES_CARTON) {
      const lum = (h: string) =>
        [1, 3, 5]
          .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
          .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
          .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
      const [a, b] = [lum(p.couleur), lum(texteSur(p.couleur))].sort((x, y) => y - x)
      expect((a + 0.05) / (b + 0.05), p.nom).toBeGreaterThanOrEqual(4.5)
    }
  })
})
