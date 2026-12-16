import { describe, expect, it } from 'vitest'
import { exemple } from '../plan'
import {
  capDeFenetre,
  capNote,
  expositionDe,
  decalageParis,
  expositionAnnoncee,
  fenetreReference,
  instantParis,
  leverCoucher,
  nomCap,
  nordDepuisFenetre,
  positionSoleil,
  texteHeure,
  versLeSoleil,
} from '../soleil'

describe('soleil à Lille', () => {
  it('monte à 63° le 21 juin et à 16° le 21 décembre, plein sud vers 13 h 45 l’été', () => {
    const juin = positionSoleil(instantParis(2027, 5, 21, 13.75))
    expect(juin.hauteur).toBeGreaterThan(62)
    expect(juin.hauteur).toBeLessThan(63.5)
    expect(Math.abs(juin.azimut - 180)).toBeLessThan(3)
    const decembre = positionSoleil(instantParis(2026, 11, 21, 12.75))
    expect(decembre.hauteur).toBeGreaterThan(15)
    expect(decembre.hauteur).toBeLessThan(16.5)
    // Le matin, à l'est ; le soir, à l'ouest.
    expect(positionSoleil(instantParis(2027, 5, 21, 8)).azimut).toBeLessThan(110)
    expect(positionSoleil(instantParis(2027, 5, 21, 19)).azimut).toBeGreaterThan(260)
  })

  it('se lève et se couche à l’heure de Paris, heure d’été comprise', () => {
    expect(decalageParis(2027, 2, 27)).toBe(1)
    expect(decalageParis(2027, 2, 28)).toBe(2)
    expect(decalageParis(2027, 9, 30)).toBe(2)
    expect(decalageParis(2027, 9, 31)).toBe(1)
    const hiver = leverCoucher(2026, 11, 21)!
    // Lille : environ 8 h 47 et 16 h 45 (midi solaire à 12 h 46, 7 h 58 de jour).
    expect(Math.abs(hiver.lever - 8.78)).toBeLessThan(0.1)
    expect(Math.abs(hiver.coucher - 16.75)).toBeLessThan(0.1)
    const ete = leverCoucher(2027, 5, 21)!
    // Environ 5 h 35 et 22 h 04 (16 h 29 de jour).
    expect(Math.abs(ete.lever - 5.58)).toBeLessThan(0.1)
    expect(Math.abs(ete.coucher - 22.07)).toBeLessThan(0.1)
    expect(texteHeure(8.75)).toBe('8 h 45')
    expect(texteHeure(14)).toBe('14 h')
    expect(texteHeure(9.999)).toBe('10 h')
  })

  it('oriente le plan d’après les fenêtres du séjour', () => {
    // Fenêtres en haut du plan, plein sud : le nord est en bas.
    expect(nordDepuisFenetre('n', 180)).toBe(180)
    // Fenêtres à droite, plein sud : le nord est à gauche.
    expect(nordDepuisFenetre('e', 180)).toBe(270)
    expect(capDeFenetre('e', 270)).toBe(180)
    expect(capDeFenetre('o', 0)).toBe(270)
    expect(nomCap(215).label).toBe('sud-ouest')
    expect(nomCap(200).label).toBe('sud')
    expect(nomCap(350).label).toBe('nord')
    expect(expositionAnnoncee('Beau T2 lumineux, exposé Sud-Ouest, au 2e étage')).toBe(225)
    expect(expositionAnnoncee('séjour plein sud avec balcon')).toBe(180)
    expect(expositionAnnoncee('Orientation : est')).toBe(90)
    expect(expositionAnnoncee('exposition nord est')).toBe(45)
    // « est » tout seul, c'est le verbe.
    expect(expositionAnnoncee('Le séjour est lumineux, il est au calme')).toBeNull()
    expect(expositionAnnoncee(null)).toBeNull()
    expect(capNote('sud-ouest (224°)')).toBe(224)
    expect(capNote('Sud Est')).toBe(135)
    expect(capNote('SW')).toBe(225)
    expect(capNote('est')).toBe(90)
    expect(capNote('je ne sais pas')).toBeNull()
    // La mesure de la visite passe avant ce que dit l'annonce.
    expect(expositionDe({ checklist: { m_exposition: 'ouest (268°)' }, texte_source: 'exposé sud' })).toEqual({ deg: 268, source: 'visite' })
    expect(expositionDe({ checklist: {}, texte_source: 'exposé sud' })).toEqual({ deg: 180, source: 'annonce' })
    expect(expositionDe({ checklist: {}, texte_source: null })).toBeNull()
    const ref = fenetreReference(exemple())!
    expect(ref.piece).toBe('Séjour et cuisine')
  })

  it('donne la direction du soleil dans le repère du plan', () => {
    // Nord en haut, soleil plein sud à l'horizon : vers le bas du plan.
    const sud = versLeSoleil({ azimut: 180, hauteur: 0 }, 0)
    expect(sud.x).toBeCloseTo(0)
    expect(sud.y).toBeCloseTo(1)
    expect(sud.z).toBeCloseTo(0)
    // Nord à gauche : l'est est en haut.
    const est = versLeSoleil({ azimut: 90, hauteur: 30 }, 270)
    expect(est.x).toBeCloseTo(0)
    expect(est.y).toBeCloseTo(-Math.cos(Math.PI / 6))
    expect(est.z).toBeCloseTo(0.5)
  })
})
