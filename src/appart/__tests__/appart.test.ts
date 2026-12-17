import { describe, expect, it } from 'vitest'
import { lireAnnonce } from '../parse'
import {
  alertes,
  coutEntree,
  coutMensuel,
  coutTrajets,
  depasseEncadrement,
  energieMensuelle,
  loyerMaxRevenus,
  plafondHonoraires,
  score,
  scorePrix,
  scoreTrajet,
  slugVille,
  trajet,
} from '../calcul'
import type { Annonce, Avis, Membre } from '../types'

function annonce(p: Partial<Annonce> = {}): Annonce {
  return {
    id: 'a', foyer_id: 'f', titre: '', url: null, adresse: null, ville: 'Lille',
    lat: null, lon: null, loyer_hc: 750, charges: 50, surface: 45, pieces: 2,
    meuble: false, parking: 'souterrain', stationnement: null, balcon: null,
    etage: null, dpe: 'D', chauffage: null, frais_agence: null, depot: null,
    loyer_ref_majore: null, disponible_le: null, statut: 'a_contacter',
    visite_le: null, contact: null, notes: null, checklist: {}, texte_source: null,
    photos: [], cuisine: null, ascenseur: null, statut_le: '', edl: {},
    created_by: null, created_at: '', updated_at: '',
    ...p,
  }
}

describe('lecture d’une annonce collée', () => {
  it('extrait les champs principaux d’une annonce type', () => {
    const a = lireAnnonce(`Appartement 2 pièces 46 m²
Lille 59800 — Vieux-Lille
Loyer 890 € charges comprises dont 60 € de provisions sur charges
Non meublé, 3e étage avec balcon. Place de parking en sous-sol.
Chauffage individuel gaz. DPE : D
Dépôt de garantie : 830 €
Honoraires à la charge du locataire : 552 €
Loyer de référence majoré : 19,90 €/m²
https://www.leboncoin.fr/ad/locations/123456789`)
    expect(a.surface).toBe(46)
    expect(a.pieces).toBe(2)
    expect(a.charges).toBe(60)
    expect(a.loyer_hc).toBe(830)
    expect(a.meuble).toBe(false)
    expect(a.balcon).toBe(true)
    expect(a.parking).toBe('souterrain')
    expect(a.etage).toBe('3e')
    expect(a.dpe).toBe('D')
    expect(a.depot).toBe(830)
    expect(a.frais_agence).toBe(552)
    expect(a.loyer_ref_majore).toBeCloseTo(19.9)
    expect(a.chauffage).toBe('gaz')
    expect(a.url).toBe('https://www.leboncoin.fr/ad/locations/123456789')
    expect(a.titre).toContain('T2')
  })

  it('comprend un loyer hors charges, le format T3 et les espaces insécables', () => {
    const a = lireAnnonce('Location T3 62m2 Baisieux. Loyer HC : 1 050 € + 80 € de charges. Garage. Classe énergétique C')
    expect(a.pieces).toBe(3)
    expect(a.surface).toBe(62)
    expect(a.loyer_hc).toBe(1050)
    expect(a.charges).toBe(80)
    expect(a.parking).toBe('box')
    expect(a.dpe).toBe('C')
    expect(a.ville).toBe('Baisieux')
  })

  it('reconnaît une ville par son code postal', () => {
    expect(lireAnnonce('Maison 59830 Cysoing, 3 pièces').ville).toBe('Cysoing')
  })

  it('ne confond pas le loyer de référence au m² avec la surface', () => {
    const a = lireAnnonce('Loyer de référence majoré : 18,50 €/m². Surface 40 m²')
    expect(a.surface).toBe(40)
  })

  it('repère un meublé et l’absence de parking', () => {
    const a = lireAnnonce('Studio meublé, pas de parking, 650 €/mois')
    expect(a.meuble).toBe(true)
    expect(a.parking).toBe('aucun')
    expect(a.pieces).toBe(1)
    expect(a.loyer_hc).toBe(650)
  })
})

describe('calculs', () => {
  it('normalise les noms de ville', () => {
    expect(slugVille("Villeneuve d'Ascq")).toBe('villeneuve-d-ascq')
    expect(slugVille('Marcq-en-Barœul')).toBe('marcq-en-baroeul')
  })

  it('estime l’énergie selon le DPE', () => {
    expect(energieMensuelle({ dpe: 'D', surface: 45 })).toBe(161)
    expect(energieMensuelle({ dpe: null, surface: 45 })).toBeNull()
  })

  it('compte le parking loué en plus dans le budget, le score et le coût réel', () => {
    const sans = annonce({ loyer_hc: 800, charges: 60 })
    const avec = annonce({ loyer_hc: 800, charges: 60, parking_prix: 70 })
    expect(alertes(sans).some((x) => x.niveau === 'bloquant')).toBe(false)
    expect(alertes(avec).filter((x) => x.niveau === 'bloquant').map((x) => x.texte)).toEqual(['30 € au-dessus du budget (parking compris)'])
    expect(coutMensuel(avec)! - coutMensuel(sans)!).toBe(70)
    expect(score(avec, [], [], {}).prix!).toBeLessThan(score(sans, [], [], {}).prix!)
    expect(coutEntree(avec).total - coutEntree(sans).total).toBe(70)
  })

  it('accepte un box loué à côté, compté dans le budget', () => {
    const box = annonce({ parking: 'a_cote', parking_prix: 80 })
    expect(alertes(box).filter((x) => x.niveau === 'bloquant')).toEqual([])
    expect(alertes(annonce({ parking: 'a_cote' })).find((x) => x.texte.startsWith('Box loué à part'))?.niveau).toBe('attention')
    expect(score(box, [], [], {}).atouts).toBeGreaterThan(score(annonce({ parking: 'exterieur' }), [], [], {}).atouts)
    expect(score(box, [], [], {}).atouts).toBeLessThan(score(annonce({ parking: 'box' }), [], [], {}).atouts)
    expect(alertes(annonce({ parking: 'aucun' })).some((x) => x.niveau === 'info' && x.texte.includes('Box loué à côté'))).toBe(true)
  })

  it('signale les critères éliminatoires', () => {
    const textes = alertes(annonce({ meuble: true, pieces: 1, parking: 'aucun', loyer_hc: 900 }))
      .filter((x) => x.niveau === 'bloquant')
      .map((x) => x.texte)
    expect(textes).toEqual([
      'Meublé',
      'Pas de chambre séparée',
      'Pas de place de parking',
      '50 € au-dessus du budget',
    ])
  })

  it('détecte un dépassement de l’encadrement des loyers à Lille seulement', () => {
    expect(depasseEncadrement(annonce({ loyer_ref_majore: 15, surface: 45, loyer_hc: 750 }))).toBe(75)
    expect(depasseEncadrement(annonce({ loyer_ref_majore: 17, surface: 45, loyer_hc: 750 }))).toBeNull()
    expect(depasseEncadrement(annonce({ ville: 'Cysoing', loyer_ref_majore: 15 }))).toBeNull()
  })

  it('plafonne les honoraires selon la zone', () => {
    expect(plafondHonoraires({ surface: 40, ville: 'Lille' })).toBe(520)
    expect(plafondHonoraires({ surface: 40, ville: 'Cysoing' })).toBe(440)
  })

  it('note le prix et le trajet', () => {
    expect(scorePrix(780)).toBe(100)
    expect(scorePrix(950)).toBe(0)
    expect(scorePrix(875)).toBe(50)
    expect(scoreTrajet([15])).toBe(100)
    expect(scoreTrajet([45])).toBe(0)
  })

  it('estime un trajet plausible entre Lille et Villeneuve-d’Ascq', () => {
    const t = trajet({ lat: 50.6405, lon: 3.0635 }, { label: 'VdA', lat: 50.6405, lon: 3.1430 })
    expect(t.km).toBeGreaterThan(6)
    expect(t.km).toBeLessThan(9)
    expect(t.voiture).toBeGreaterThan(14)
    expect(t.voiture).toBeLessThan(22)
  })

  it('ignore une composante inconnue au lieu de la compter pour zéro', () => {
    const sansAvis = score(annonce(), [], [])
    expect(sansAvis.avis).toBeNull()
    expect(sansAvis.trajet).toBeNull()
    expect(sansAvis.total).not.toBeNull()
    const avis: Avis[] = [{ annonce_id: 'a', user_id: 'u', foyer_id: 'f', notes: { coeur: 5, calme: 5 }, commentaire: null }]
    const m: Membre[] = [{ foyer_id: 'f', user_id: 'u', prenom: 'Lou', travail: { label: 'x', lat: 50.64, lon: 3.07 }, revenu: null, dossier: {}, situation: {} }]
    const complet = score(annonce({ lat: 50.64, lon: 3.06 }), avis, m)
    expect(complet.avis).toBe(100)
    expect(complet.trajet).toBe(100)
    expect(complet.total!).toBeGreaterThan(sansAvis.total!)
  })

  it('applique la règle du tiers', () => {
    expect(loyerMaxRevenus([2000, 1600])).toBe(1200)
  })

  it('calcule le coût d’entrée', () => {
    expect(coutEntree(annonce({ frais_agence: 500 }), 300)).toEqual({
      depot: 750, agence: 500, premierLoyer: 800, demenagement: 300, cuisine: 0, total: 2350,
    })
    expect(coutEntree(annonce({}), 300, 900).total).toBe(750 + 800 + 300 + 900)
  })
})

describe('coût des trajets', () => {
  const membre = (prenom: string, lat: number, lon: number): Membre =>
    ({ foyer_id: 'f', user_id: prenom, prenom, travail: { label: prenom, lat, lon }, revenu: null, dossier: {}, created_at: '' }) as unknown as Membre

  it('compte le carburant aller-retour de chacun, et le trajet commun', () => {
    const a = annonce({ lat: 50.6405, lon: 3.0635 })
    const c = coutTrajets(a, [membre('Thibault', 50.6466, 3.1443), membre('Lou', 50.6224, 3.1397)])!
    expect(c.parMembre).toHaveLength(2)
    // 5,8 km à vol d'oiseau, × 1,35 : 7,8 km, aller-retour 19 jours à 0,117 €/km ≈ 34 €.
    expect(c.parMembre[0].km).toBeCloseTo(7.8, 0)
    expect(c.parMembre[0].euros).toBe(34)
    expect(c.total).toBe(c.parMembre[0].euros + c.parMembre[1].euros)
    expect(c.ensemble).toBe(Math.max(...c.parMembre.map((m) => m.euros)))
    expect(c.reel).toBe(false)
  })

  it('ne dit rien sans adresse ni lieu de travail', () => {
    expect(coutTrajets(annonce(), [membre('Lou', 50.6, 3.1)])).toBeNull()
    expect(coutTrajets(annonce({ lat: 50.6, lon: 3 }), [])).toBeNull()
  })
})
