import { describe, expect, it } from 'vitest'
import { dateDisponible, lireAnnonce } from '../parse'

const exemples = {
  leboncoin: `Appartement 2 pièces 48 m²
Lille 59800 Vieux-Lille
850 €
Charges comprises
Critères
Type de bien
Appartement
Surface habitable
48 m²
Nombre de pièces
2
Nombre de chambres
1
Classe énergie
D
GES
C
Meublé / Non meublé
Meublé
Étage de votre bien
2
Nombre d'étages dans l'immeuble
4
Ascenseur
Non
Places de parking
1
Extérieur
Balcon
Charges
60 €
Dépôt de garantie
790 €
Description
Bel appartement lumineux proche de la place Louise de Bettignies. Chauffage individuel gaz. Libre au 1er février 2027.`,
  seloger: `Location Appartement 3 pièces 65 m² Villeneuve-d'Ascq (59650)
895 € CC/mois
Loyer : 815 € /mois + 80 € de provisions sur charges (régularisation annuelle)
Dépôt de garantie : 815 €
Honoraires à la charge du locataire : 650 € dont 195 € pour l'état des lieux
2 chambres · Cuisine équipée · Cave · Parking
Bâtiment de 2015, 3ème étage avec ascenseur
DPE : C (120 kWh/m²/an)
Disponibilité : 01/02/2027`,
  pap: `Location appartement 2 pièces 42 m²
Cysoing (59830)
720 € / mois charges comprises
Lumineux T2 en rez-de-chaussée surélevé, jardinet. Garage fermé. Chauffage électrique. Libre le 15 janvier.
Classe énergie : E`,
  agence: `À LOUER - LILLE VIEUX-LILLE - Rue de la Monnaie
Appartement de type 2 de 46,5m² au 2ème étage sans ascenseur
Loyer hors charges : 790 € - Charges : 60 € - Total : 850 €
Complément de loyer : 0 €. Loyer de référence majoré : 17,30 €/m²
Honoraires de location : 604,50 € TTC dont état des lieux 139,50 €
Disponible le 1er février 2027
Non meublé. Parking en sous-sol en supplément 70 €/mois.`,
  wazemmes: `T2 59000 Wazemmes 40m2, 690€ charges comprises, disponible début février, non meublé, pas de parking`,
}


const JOUR = '2026-12-16'

describe('annonces réelles', () => {
  it('Leboncoin : critères en colonnes, intitulé « Meublé / Non meublé »', () => {
    expect(lireAnnonce(exemples.leboncoin, JOUR)).toMatchObject({
      surface: 48, pieces: 2, loyer_hc: 790, charges: 60, depot: 790, dpe: 'D', meuble: true,
      ascenseur: false, etage: '2e', balcon: true, ville: 'Lille', adresse: 'Vieux-Lille, Lille',
      disponible_le: '2027-02-01', titre: 'T2 · 48 m² · Vieux-Lille',
    })
  })

  it('SeLoger : « 815 € + 80 € de charges », honoraires avec état des lieux', () => {
    expect(lireAnnonce(exemples.seloger, JOUR)).toMatchObject({
      loyer_hc: 815, charges: 80, frais_agence: 650, depot: 815, dpe: 'C', etage: '3e', ascenseur: true,
      ville: 'Villeneuve-d’Ascq', disponible_le: '2027-02-01', cuisine: 'equipee',
    })
  })

  it('PAP : charges comprises, date sans année, jardinet', () => {
    expect(lireAnnonce(exemples.pap, JOUR)).toMatchObject({
      loyer_hc: 720, dpe: 'E', etage: 'RDC', parking: 'box', balcon: true, disponible_le: '2027-01-15', ville: 'Cysoing',
    })
  })

  it('agence : « hors charges : 790 € » n’est pas un montant de charges', () => {
    const a = lireAnnonce(exemples.agence, JOUR)
    expect(a).toMatchObject({
      pieces: 2, surface: 46.5, loyer_hc: 790, charges: 60, frais_agence: 604.5, loyer_ref_majore: 17.3,
      meuble: false, parking: 'souterrain', ascenseur: false, etage: '2e', ville: 'Lille', adresse: 'Rue de la Monnaie',
    })
    expect(a.titre).toBe('T2 · 46,5 m² · Vieux-Lille')
  })

  it('« 690 € charges comprises » donne un loyer, pas des charges', () => {
    expect(lireAnnonce(exemples.wazemmes, JOUR)).toMatchObject({ loyer_hc: 690, ville: 'Lille', adresse: 'Wazemmes, Lille', disponible_le: '2027-02-01' })
    expect(lireAnnonce(exemples.wazemmes, JOUR).charges).toBeUndefined()
  })
})

describe('détails', () => {
  it('lit les dates de disponibilité', () => {
    expect(dateDisponible('Disponible le 01/02/27', JOUR)).toBe('2027-02-01')
    expect(dateDisponible('Libre au 1er février 2027', JOUR)).toBe('2027-02-01')
    expect(dateDisponible('Disponibilité : fin janvier', JOUR)).toBe('2027-01-31')
    expect(dateDisponible('dispo mi-décembre', JOUR)).toBe('2026-12-15')
    expect(dateDisponible('Logement libre de suite', JOUR)).toBe(JOUR)
    expect(dateDisponible('Appartement lumineux', JOUR)).toBeUndefined()
    expect(dateDisponible('Disponibilité immédiate', JOUR)).toBe(JOUR)
    // « entrée » la pièce, puis la vraie date plus loin.
    expect(dateDisponible('Comprenant entrée, séjour et chambre. Libre au 1er février 2027.', JOUR)).toBe('2027-02-01')
  })

  it('lit la cuisine quelle que soit sa forme', () => {
    expect(lireAnnonce('séjour avec cuisine ouverte équipée (plaque, four)').cuisine).toBe('equipee')
    expect(lireAnnonce('cuisine américaine entièrement équipée').cuisine).toBe('equipee')
    expect(lireAnnonce('Cuisine séparée aménagée').cuisine).toBe('amenagee')
    expect(lireAnnonce('cuisine non équipée').cuisine).toBe('nue')
    expect(lireAnnonce('Cuisine à équiper, grand séjour').cuisine).toBe('nue')
  })

  it('lit les fiches d’agence et les annonces de particuliers', () => {
    const bienici = lireAnnonce('Lille (59000)\n850 € par mois charges comprises\nLoyer : 800 €/mois\nCharges : 50 €/mois')
    expect([bienici.loyer_hc, bienici.charges]).toEqual([800, 50])
    const agence = lireAnnonce('Appartement T2 · 47 m² · Lille 59000\nLoyer charges comprises 812 €\ndont charges 52 €\nmeublé : non')
    expect([agence.ville, agence.loyer_hc, agence.charges, agence.meuble]).toEqual(['Lille', 760, 52, false])
    const particulier = lireAnnonce('je loue mon 2 pièces de 42m2 à Baisieux, 750e/mois + 30e charges, garage fermé, 2e étage')
    expect([particulier.loyer_hc, particulier.charges, particulier.etage]).toEqual([750, 30, '2e'])
  })

  it('lit les charges forfaitaires de SeLoger', () => {
    const a = lireAnnonce('Lille (59000) Vieux Lille\n890 € CC/mois\nCharges forfaitaires : 50 €/mois\nNon meublé')
    expect(a.charges).toBe(50)
    expect(a.loyer_hc).toBe(840)
  })

  it('trouve la rue sans prendre « dans la rue le soir »', () => {
    expect(lireAnnonce('12 rue de la Monnaie, 59800 Lille').adresse).toBe('12 Rue de la Monnaie')
    expect(lireAnnonce('45, avenue du Peuple Belge - Vieux-Lille').adresse).toBe('45 Avenue du Peuple Belge')
    expect(lireAnnonce('RUE ROYALE LILLE').adresse).toBe('Rue ROYALE')
    expect(lireAnnonce('Stationnement facile dans la rue le soir. Lille').adresse).toBeUndefined()
    expect(lireAnnonce('Lille, à deux pas de la place du Concert').adresse).toBeUndefined()
    expect(lireAnnonce('Proche de la place du Concert, au 8 rue Royale, Lille').adresse).toBe('8 Rue Royale')
  })

  it('ramène les variantes de noms de ville au nom connu', () => {
    expect(lireAnnonce('T2 59260 Hellemmes-Lille').ville).toBe('Hellemmes')
    expect(lireAnnonce("59650 Villeneuve d'Ascq, T3").ville).toBe('Villeneuve-d’Ascq')
    expect(lireAnnonce('59830 Cysoing').ville).toBe('Cysoing')
  })

  it('lit les pièces écrites en lettres ou en « type »', () => {
    expect(lireAnnonce('Bel appartement deux pièces').pieces).toBe(2)
    expect(lireAnnonce('Appartement de type 3').pieces).toBe(3)
  })

  it('prend un montant seul comme loyer en dernier recours', () => {
    expect(lireAnnonce('Appartement 2 pièces 45 m² Lille 720 €').loyer_hc).toBe(720)
    expect(lireAnnonce('Dépôt de garantie 700 €, T2 Lille').loyer_hc).toBeUndefined()
    expect(lireAnnonce('T2 Lille 690 €. Charges : 40 €').loyer_hc).toBe(650)
  })

  it('« Ascenseur : non », « Places de parking : 0 »', () => {
    const a = lireAnnonce('Ascenseur : non. Places de parking : 0')
    expect(a.ascenseur).toBe(false)
    expect(a.parking).toBe('aucun')
  })
})

describe('partage depuis une autre application', async () => {
  const { lirePartage } = await import('../partage')
  it('réunit titre, texte et lien sans doublon', () => {
    expect(lirePartage('?titre=T2%2048%20m%C2%B2&texte=Appartement%202%20pi%C3%A8ces%2048%20m%C2%B2%20Lille%20https%3A%2F%2Fwww.leboncoin.fr%2Fad%2Flocations%2F123&lien=https%3A%2F%2Fwww.leboncoin.fr%2Fad%2Flocations%2F123'))
      .toBe('T2 48 m²\nAppartement 2 pièces 48 m² Lille https://www.leboncoin.fr/ad/locations/123')
    expect(lirePartage('?lien=https%3A%2F%2Fx.fr%2F1')).toBe('https://x.fr/1')
    expect(lirePartage('?annonce=abc')).toBeNull()
  })
})

describe('lien d’invitation', async () => {
  const { codeDuLien, lienInvitation } = await import('../invitation')
  it('lit le code du lien, en majuscules', () => {
    expect(codeDuLien('?invitation=k7rm2q')).toBe('K7RM2Q')
    expect(codeDuLien(new URL(lienInvitation('https://x.github.io/Moving-In/', 'K7RM2Q')).search)).toBe('K7RM2Q')
  })
  it('ignore un code mal formé ou absent', () => {
    expect(codeDuLien('?invitation=<script>')).toBeNull()
    expect(codeDuLien('?annonce=a1')).toBeNull()
  })
})

describe('parking loué en plus', () => {
  const prix = (t: string) => lireAnnonce(t, JOUR).parking_prix
  it('lit le prix du parking en supplément', () => {
    expect(prix(exemples.agence)).toBe(70)
    expect(prix('T2 46 m², loyer 750 € + 50 € de charges. Garage fermé : 90 € par mois.')).toBe(90)
    expect(prix('Loyer 790 € CC. Possibilité de place de parking en option 55 €/mois.')).toBe(55)
    expect(prix('Loyer 790 € CC + 60 € pour la place de parking.')).toBe(60)
    expect(prix('Parking en sous-sol en sus : 75,50 € mensuels.')).toBe(75.5)
  })
  it('reconnaît un box à louer à part, tout près', () => {
    const a = lireAnnonce('T2 Vieux-Lille 45 m², 780 € CC. Possibilité de louer un box à proximité : 85 € par mois.', JOUR)
    expect(a.parking).toBe('a_cote')
    expect(a.parking_prix).toBe(85)
    expect(lireAnnonce('Garage à louer dans la rue, 90 €/mois en supplément.', JOUR).parking).toBe('a_cote')
    expect(lireAnnonce('Box fermé au sous-sol de la résidence.', JOUR).parking).toBe('box')
  })

  it('ne prend ni le loyer ni un nombre de places', () => {
    expect(prix(exemples.leboncoin)).toBeUndefined()
    expect(prix(exemples.seloger)).toBeUndefined()
    expect(prix('Appartement avec parking. Loyer 850 € charges comprises.')).toBeUndefined()
    expect(prix('Pas de parking. Loyer 700 € + 50 € de charges.')).toBeUndefined()
  })
})
