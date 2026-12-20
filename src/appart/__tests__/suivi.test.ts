import { describe, expect, it } from 'vitest'
import { alertes, aRelancer, disponibilite, joursDepuis, numeroEtage, scoreAtouts } from '../calcul'
import { messageRelance, texteEntree, texteFenetre } from '../conseils'
import { lireAnnonce } from '../parse'
import { bilanAchats, cuisineAEquiper, dimensionsValides, LISTE_DE_BASE, manquants, resteHorsCuisine, texteDimensions } from '../meubler'
import { avancementEdl, defauts, lettreComplement, limiteComplement, photosEdl, PIECES_EDL, recapitulatif } from '../edl'
import { AVANT_SORTIE, envoiAuPlusTard, finPreavis, lettreConge, lettreDepot, limiteDepot, majoration, moisDeRetard, moisPreavis } from '../bail'
import { lienBienici, lienLeboncoin, SECTEURS, slugBienici } from '../guide'
import { analyser, bruits, distanceALigne, minutesAPied, requete } from '../quartier'
import type { Achat, Annonce, Edl, Membre } from '../types'

function annonce(p: Partial<Annonce> = {}): Annonce {
  return {
    id: 'a', foyer_id: 'f', titre: 'T2 Vieux-Lille', url: null, adresse: null, ville: 'Lille',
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

const moi: Membre = { foyer_id: 'f', user_id: 'u', prenom: 'Thibault', travail: null, revenu: null, dossier: {}, situation: {} }

describe('étage, ascenseur et cuisine', () => {
  it('lit le numéro d’étage', () => {
    expect(numeroEtage('3e')).toBe(3)
    expect(numeroEtage('RDC')).toBe(0)
    expect(numeroEtage('4ème étage')).toBe(4)
    expect(numeroEtage(null)).toBeNull()
    expect(numeroEtage('dernier')).toBeNull()
  })

  it('prévient pour un 3e étage sans ascenseur, pas pour un 2e', () => {
    const sans = (etage: string) => alertes(annonce({ etage, ascenseur: false })).some((x) => x.texte.includes('ascenseur'))
    expect(sans('3e')).toBe(true)
    expect(sans('2e')).toBe(false)
    expect(alertes(annonce({ etage: '5e', ascenseur: true })).some((x) => x.texte.includes('ascenseur'))).toBe(false)
  })

  it('compte une cuisine équipée comme un atout', () => {
    expect(scoreAtouts(annonce({ cuisine: 'equipee' }))).toBeGreaterThan(scoreAtouts(annonce({ cuisine: 'nue' })))
  })

  it('repère cuisine et ascenseur dans le texte d’une annonce', () => {
    expect(lireAnnonce('Bel appartement, cuisine entièrement équipée, ascenseur').cuisine).toBe('equipee')
    expect(lireAnnonce('Bel appartement, cuisine entièrement équipée, ascenseur').ascenseur).toBe(true)
    expect(lireAnnonce('Cuisine aménagée. 4e étage sans ascenseur').cuisine).toBe('amenagee')
    expect(lireAnnonce('Cuisine aménagée. 4e étage sans ascenseur').ascenseur).toBe(false)
    expect(lireAnnonce('Joli T2 lumineux').cuisine).toBeUndefined()
  })
})

describe('relances', () => {
  const maintenant = new Date('2027-01-10T12:00:00Z')

  it('compte les jours écoulés', () => {
    expect(joursDepuis('2027-01-07T12:00:00Z', maintenant)).toBe(3)
    expect(joursDepuis(null, maintenant)).toBeNull()
    expect(joursDepuis('pas une date', maintenant)).toBeNull()
  })

  it('propose de relancer après 3 jours sans réponse', () => {
    expect(aRelancer({ statut: 'contacte', statut_le: '2027-01-07T11:00:00Z' }, maintenant)).toBe(true)
    expect(aRelancer({ statut: 'contacte', statut_le: '2027-01-09T11:00:00Z' }, maintenant)).toBe(false)
    expect(aRelancer({ statut: 'visite_prevue', statut_le: '2027-01-01T11:00:00Z' }, maintenant)).toBe(false)
  })

  it('écrit une relance courte et signée', () => {
    const m = messageRelance(annonce(), moi)
    expect(m).toContain('T2 Vieux-Lille')
    expect(m).toContain('à Lille')
    expect(m.trim().endsWith('Thibault')).toBe(true)
  })
})

describe('meubler', () => {
  const achat = (p: Partial<Achat>): Achat => ({
    id: Math.random().toString(), foyer_id: 'f', nom: 'x', piece: 'Salon', priorite: 'vite',
    prix_estime: null, prix_reel: null, statut: 'a_acheter', lien: null, notes: null,
    created_by: null, created_at: '', updated_at: '', ...p,
  })

  it('fait le bilan : reste, dépensé, indispensables', () => {
    const b = bilanAchats([
      achat({ prix_estime: 300, priorite: 'jour1' }),
      achat({ prix_estime: 500, prix_reel: 200 }),
      achat({ prix_estime: 400, prix_reel: 350, statut: 'achete' }),
      achat({ prix_estime: 150, statut: 'deja' }),
    ])
    expect(b.reste).toBe(500)
    expect(b.depense).toBe(350)
    expect(b.faits).toBe(2)
    expect(b.total).toBe(4)
    expect(b.jour1Restants).toBe(1)
    // Ce qu'on a déjà ne compte ni dans le dépensé ni dans le reste.
    expect(b.aNous).toBe(1)
    expect(b.economise).toBe(150)
  })

  it('ne repropose pas ce qui est déjà dans la liste', () => {
    expect(manquants([])).toHaveLength(LISTE_DE_BASE.length)
    expect(manquants([{ nom: 'canapé' }, { nom: ' Aspirateur ' }]).map((m) => m.nom)).not.toContain('Canapé')
    expect(manquants([{ nom: 'Aspirateur' }])).toHaveLength(LISTE_DE_BASE.length - 1)
  })

  it('compte la cuisine à équiper selon le logement et ce qu’on a déjà', () => {
    // Frigo 450 + plaques 250 + four 200, d'après la liste de base.
    expect(cuisineAEquiper({ cuisine: 'nue' }, [])).toBe(900)
    expect(cuisineAEquiper({ cuisine: 'equipee' }, [])).toBe(0)
    expect(cuisineAEquiper({ cuisine: null }, [])).toBe(0)
    const achats = [
      achat({ nom: 'Frigo de Lou', statut: 'deja' }),
      achat({ nom: 'Plaque induction', prix_estime: 180 }),
      achat({ nom: 'Fourchettes et couteaux', prix_estime: 40 }),
      achat({ nom: 'Canapé', prix_estime: 600 }),
    ]
    // Le frigo est là, les plaques au prix noté, le four au prix de base ; les fourchettes ne sont pas un four.
    expect(cuisineAEquiper({ cuisine: 'nue' }, achats)).toBe(380)
    expect(resteHorsCuisine(achats)).toBe(640)
  })

  it('garde des dimensions utilisables', () => {
    expect(dimensionsValides({ l: 219.6, p: 95, h: 84.5 })).toEqual({ l: 220, p: 95, h: 85 })
    expect(dimensionsValides({ l: 160, p: 200, h: null })).toEqual({ l: 160, p: 200 })
    expect(dimensionsValides({ l: 160 })).toBeNull()
    expect(dimensionsValides(null)).toBeNull()
    expect(texteDimensions({ l: 220, p: 95, h: 85 })).toBe('220 × 95 × 85 cm')
    expect(texteDimensions({ l: 160, p: 200 })).toBe('160 × 200 cm')
  })
})

describe('fenêtre d’emménagement', () => {
  const r = { fenetre: { du: '2027-01-01', au: '2027-02-28' } }

  it('écrit la fenêtre en toutes lettres', () => {
    expect(texteFenetre(r.fenetre)).toBe('janvier ou février 2027')
    expect(texteFenetre({ du: '2027-03-01', au: '2027-03-31' })).toBe('mars 2027')
    expect(texteFenetre({ du: '2026-12-01', au: '2027-02-28' })).toBe('entre décembre 2026 et février 2027')
    expect(texteFenetre({ du: '2027-01-01', au: '2027-04-30' })).toBe('entre janvier et avril 2027')
    expect(texteEntree({})).toBe('janvier ou février 2027')
    expect(texteEntree({ entree: 'début mars', fenetre: r.fenetre })).toBe('début mars')
  })

  it('situe la date de disponibilité', () => {
    expect(disponibilite(annonce({ disponible_le: '2027-02-01' }), r)?.niveau).toBe('ok')
    expect(disponibilite(annonce({ disponible_le: '2027-03-15' }), r)?.niveau).toBe('attention')
    const tot = disponibilite(annonce({ disponible_le: '2026-12-15' }), r)!
    expect(tot.niveau).toBe('info')
    expect(tot.texte).toContain('17 jours')
    expect(tot.texte).toContain('450 €')
    expect(disponibilite(annonce({ disponible_le: '2026-10-01' }), r)?.niveau).toBe('attention')
    expect(disponibilite(annonce(), r)).toBeNull()
  })
})

describe('état des lieux', () => {
  const edl: Edl = {
    fait_le: '2027-01-30',
    cles: '3 clés, 1 badge',
    compteurs: { elec: '012345' },
    pieces: {
      sejour: { elements: { sol: { etat: 'bon' }, murs: { etat: 'abime', note: 'trou près de la fenêtre' } } },
      cuisine: { elements: { evier: { etat: 'use' } }, photos: ['f/a/1.jpg'] },
      balcon: { absente: true, elements: { sol: { etat: 'abime' } } },
    },
  }

  it('liste les défauts sans les pièces absentes', () => {
    const d = defauts(edl)
    expect(d.map((x) => x.element)).toEqual(['Murs', 'Évier, robinet'])
    expect(d[0].note).toBe('trou près de la fenêtre')
  })

  it('compte l’avancement hors pièces absentes', () => {
    const [faits, total] = avancementEdl(edl)
    expect(faits).toBe(3)
    expect(total).toBe(PIECES_EDL.filter((p) => p.id !== 'balcon').reduce((s, p) => s + p.elements.length, 0))
  })

  it('donne la date limite de complément (10 jours)', () => {
    expect(limiteComplement('2027-01-30')).toBe('2027-02-09')
    expect(limiteComplement(undefined)).toBeNull()
  })

  it('rassemble les photos et rédige récapitulatif et lettre', () => {
    expect(photosEdl(edl)).toEqual(['f/a/1.jpg'])
    const a = annonce({ edl, adresse: '12 rue de la Monnaie', contact: 'Agence du Vieux-Lille' })
    const r = recapitulatif(a)
    expect(r).toContain('Séjour · Murs : abîmé (trou près de la fenêtre)')
    expect(r).toContain('Électricité : 012345')
    expect(r).toContain('3 clés, 1 badge')
    const l = lettreComplement(a, [moi])
    expect(l).toContain('article 3-2')
    expect(l).toContain('30 janvier 2027')
    expect(l).toContain('Agence du Vieux-Lille')
    expect(l).toContain('- Cuisine, évier, robinet : usé')
  })
})

describe('autour du logement', () => {
  const ici = { lat: 50.6405, lon: 3.0635 }
  const el = (dLat: number, tags: Record<string, string>) => ({ type: 'node', lat: ici.lat + dLat, lon: ici.lon, tags })

  it('trie les lieux par catégorie et garde le plus proche', () => {
    const q = analyser(
      [
        el(0.004, { railway: 'station', station: 'subway', name: 'Rihour' }),
        el(0.002, { railway: 'station', station: 'subway', name: 'Gare Lille Flandres' }),
        el(0.01, { railway: 'station', name: 'Lille-Flandres' }),
        el(0.003, { railway: 'tram_stop', name: 'Gare Lille Flandres' }),
        el(0.001, { highway: 'bus_stop', name: 'Monnaie' }),
        el(0.0012, { highway: 'bus_stop', name: 'Monnaie' }),
        el(0.002, { highway: 'bus_stop', name: 'Conservatoire' }),
        el(0.001, { shop: 'bakery' }),
        el(0.002, { shop: 'supermarket', brand: 'Carrefour City', name: 'Carrefour City Monnaie' }),
        { type: 'way', center: { lat: ici.lat + 0.005, lon: ici.lon }, tags: { leisure: 'park', name: 'Jardin Vauban' } },
      ],
      ici.lat,
      ici.lon,
    )
    expect(q.metro?.nom).toBe('Gare Lille Flandres')
    expect(q.metro?.m).toBeGreaterThan(200)
    expect(q.metro?.m).toBeLessThan(240)
    expect(q.train?.nom).toBe('Lille-Flandres')
    expect(q.tram?.nom).toBe('Gare Lille Flandres')
    expect(q.bus).toBe(2)
    expect(q.boulangerie?.nom).toBe('Boulangerie')
    expect(q.supermarche?.nom).toBe('Carrefour City Monnaie')
    expect(q.parc?.nom).toBe('Jardin Vauban')
    expect(q.pharmacie).toBeUndefined()
  })

  it('repère autoroute, voie ferrée, grande rue et bars', () => {
    // Une ligne est-ouest qui passe à 0,002° (≈ 220 m) au nord du logement.
    const ligne = (dLat: number, tags: Record<string, string>) => ({
      type: 'way',
      tags,
      geometry: [{ lat: ici.lat + dLat, lon: ici.lon - 0.01 }, null, { lat: ici.lat + dLat, lon: ici.lon + 0.01 }],
    })
    const q = analyser(
      [
        ligne(0.002, { highway: 'motorway', ref: 'A 27' }),
        ligne(0.0009, { railway: 'rail', name: 'Ligne de Lille à Tournai' }),
        ligne(0.004, { railway: 'rail' }),
        ligne(0.0003, { highway: 'primary', name: 'Boulevard Carnot' }),
        el(0.0005, { amenity: 'bar' }),
        el(0.0007, { amenity: 'pub' }),
        el(0.003, { amenity: 'bar' }),
      ],
      ici.lat,
      ici.lon,
    )
    expect(q.autoroute?.nom).toBe('A27')
    expect(q.autoroute?.m).toBeGreaterThan(210)
    expect(q.autoroute?.m).toBeLessThan(235)
    expect(q.rail?.nom).toBe('Ligne de Lille à Tournai')
    expect(q.rail?.m).toBeLessThan(110)
    expect(q.axe?.nom).toBe('Boulevard Carnot')
    expect(q.bars).toBe(2)
    const b = bruits(q)
    expect(b.map((x) => x.icone)).toEqual(['🛣️', '🚆', '🚗', '🍻'])
    expect(b[0].texte).toBe('A27 à 220 m')
    expect(b[3].texte).toBe('2 bars à moins de 100 m')
    expect(bruits(analyser([], ici.lat, ici.lon))).toEqual([])
  })

  it('mesure la distance au plus près d’une ligne', () => {
    const l = [{ lat: 50, lon: 3 }, { lat: 50, lon: 3.01 }]
    expect(distanceALigne(50.001, 3.005, l)).toBeCloseTo(110.5, 0)
    // Au-delà du bout de la ligne : distance au point final.
    expect(Math.round(distanceALigne(50, 3.02, l))).toBe(716)
  })

  it('compte les minutes à pied', () => {
    expect(minutesAPied(400)).toBe(7)
    expect(minutesAPied(10)).toBe(1)
  })

  it('construit une requête centrée sur le logement', () => {
    const r = requete(50.64, 3.06)
    expect(r).toContain('around:1500,50.64,3.06')
    expect(r).toContain('[out:json]')
    expect(r).toContain('out tags geom;')
    expect(r).toContain('[railway=rail][!service]')
  })
})

describe('bail et congé', () => {
  it('calcule le préavis selon le logement quitté', () => {
    expect(moisPreavis({})).toBe(1)
    expect(moisPreavis({ zoneTendue: false })).toBe(3)
    expect(moisPreavis({ zoneTendue: false, meuble: true })).toBe(1)
  })

  it('calcule la fin du préavis et la date d’envoi', () => {
    expect(finPreavis('2026-12-20', 1)).toBe('2027-01-20')
    expect(finPreavis('2027-01-31', 1)).toBe('2027-02-28')
    expect(finPreavis('2026-11-15', 3)).toBe('2027-02-15')
    expect(envoiAuPlusTard('2027-02-01', 1)).toBe('2026-12-29')
    expect(envoiAuPlusTard('2027-03-31', 1)).toBe('2027-02-25')
  })

  it('rédige la lettre de congé avec le bon motif', () => {
    const tendue = lettreConge(moi, { adresse: '3 rue Esquermoise, Lille', bailleur: 'M. Dupont' })
    expect(tendue).toContain('zone tendue')
    expect(tendue).toContain('3 rue Esquermoise, Lille')
    expect(tendue).toContain('M. Dupont')
    expect(lettreConge(moi, { zoneTendue: false })).toContain('trois mois')
    expect(lettreConge(moi, { meuble: true })).toContain('meublé')
  })
})

describe('recherche prête', () => {
  it('construit une recherche Leboncoin filtrée', () => {
    const u = new URL(lienLeboncoin({ communes: ['Lille_59000', "Villeneuve-d'Ascq_59650", 'Lille_59000'], loyerMax: 900 }))
    expect(u.origin + u.pathname).toBe('https://www.leboncoin.fr/recherche')
    expect(u.searchParams.get('category')).toBe('10')
    expect(u.searchParams.get('locations')).toBe("Lille_59000,Villeneuve-d'Ascq_59650")
    expect(u.searchParams.get('furnished')).toBe('2')
    expect(u.searchParams.get('price')).toBe('min-900')
    expect(u.searchParams.get('rooms')).toBe('2-max')
  })

  it('a une commune pour chaque secteur', () => {
    for (const s of SECTEURS) for (const c of s.communes) expect(c).toMatch(/^[A-Za-zÀ-ÿ' -]+_\d{5}$/)
  })
})

describe('Bien’ici', () => {
  it('met les communes au format de ses adresses', () => {
    expect(slugBienici('Camphin-en-Pévèle_59780')).toBe('camphin-en-pevele-59780')
    expect(slugBienici('Villeneuve-d\'Ascq_59650')).toBe('villeneuve-d-ascq-59650')
    expect(lienBienici('Lille_59000', 900)).toBe('https://www.bienici.com/recherche/location/lille-59000/appartement?prix-max=900')
  })
})

describe('dépôt de garantie', () => {
  it('donne un mois, ou deux si l’état des lieux diffère', () => {
    expect(limiteDepot('2027-02-01', true)).toBe('2027-03-01')
    expect(limiteDepot('2027-01-31', true)).toBe('2027-02-28')
    expect(limiteDepot('2027-02-01', false)).toBe('2027-04-01')
  })

  it('compte les mois de retard commencés et la majoration', () => {
    expect(moisDeRetard('2027-03-01', '2027-03-01')).toBe(0)
    expect(moisDeRetard('2027-03-01', '2027-03-02')).toBe(1)
    expect(moisDeRetard('2027-03-01', '2027-04-01')).toBe(1)
    expect(moisDeRetard('2027-03-01', '2027-04-02')).toBe(2)
    expect(majoration(620, 2)).toBe(124)
    expect(majoration(null, 2)).toBeNull()
    expect(majoration(620, 0)).toBe(0)
  })

  it('écrit la mise en demeure avec les montants', () => {
    const l = lettreDepot(moi, { adresse: '3 rue Solférino, Lille', cles: '2027-02-01', conforme: true, depot: 620, loyerHc: 620 }, '2027-04-10')
    expect(l).toContain('1 mars 2027')
    expect(l).toContain('2 × 62 € = 124 €')
    expect(l).toContain('soit 744 € au total')
    expect(l).toContain('article 22')
    expect(l).not.toContain('undefined')
  })

  it('a une liste avant l’état des lieux de sortie aux identifiants uniques', () => {
    expect(new Set(AVANT_SORTIE.map((x) => x.id)).size).toBe(AVANT_SORTIE.length)
  })
})
