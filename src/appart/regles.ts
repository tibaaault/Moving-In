// Référentiel : statuts, critères, listes de visite et de dossier.
// Tout ce qui relève du contenu plutôt que du code vit ici.

import type { Parking, Poids, Stationnement, Statut } from './types'

export const STATUTS: { id: Statut; label: string; icon: string }[] = [
  { id: 'a_contacter', label: 'À contacter', icon: '📞' },
  { id: 'visite_prevue', label: 'Visite prévue', icon: '📅' },
  { id: 'visite', label: 'Visité', icon: '👀' },
  { id: 'dossier_envoye', label: 'Dossier envoyé', icon: '📨' },
  { id: 'accepte', label: 'Accepté', icon: '🎉' },
  { id: 'refuse', label: 'Refusé', icon: '✖️' },
  { id: 'abandonne', label: 'Écarté', icon: '🗑️' },
]

export const STATUTS_ACTIFS: Statut[] = [
  'a_contacter',
  'visite_prevue',
  'visite',
  'dossier_envoye',
  'accepte',
]

export const PARKINGS: { id: Parking; label: string }[] = [
  { id: 'box', label: 'Box / garage fermé' },
  { id: 'souterrain', label: 'Place en sous-sol' },
  { id: 'exterieur', label: 'Place extérieure privée' },
  { id: 'aucun', label: 'Aucun' },
]

export const STATIONNEMENTS: { id: Stationnement; label: string }[] = [
  { id: 'facile', label: 'Facile' },
  { id: 'moyen', label: 'Moyen' },
  { id: 'difficile', label: 'Difficile' },
]

export const DPE = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const

export const BUDGET_IDEAL = 800
export const BUDGET_MAX = 900

export const POIDS_DEFAUT: Poids = { prix: 30, trajet: 20, avis: 35, atouts: 15 }

/** Ce que chacun note de 1 à 5 après une visite. */
export const CRITERES: { id: string; label: string }[] = [
  { id: 'quartier', label: 'Quartier, environnement' },
  { id: 'lumiere', label: 'Luminosité' },
  { id: 'calme', label: 'Calme' },
  { id: 'etat', label: 'État, propreté' },
  { id: 'agencement', label: 'Agencement, rangements' },
  { id: 'deco', label: 'Potentiel déco' },
  { id: 'coeur', label: 'Coup de cœur' },
]

/** Ce qu'on vérifie ou demande pendant la visite. */
export const CHECKLIST: { groupe: string; items: { id: string; label: string }[] }[] = [
  {
    groupe: 'À demander',
    items: [
      { id: 'q_charges', label: 'Que couvrent les charges ? Régularisation l’an dernier ?' },
      { id: 'q_chauffage', label: 'Type de chauffage, montant des factures d’énergie' },
      { id: 'q_dispo', label: 'Date de disponibilité, date d’entrée possible' },
      { id: 'q_depart', label: 'Pourquoi le locataire actuel part-il ?' },
      { id: 'q_parking', label: 'Place de parking incluse ? Fermée, sécurisée ?' },
      { id: 'q_rue', label: 'Stationnement dans la rue le soir ? Payant ?' },
      { id: 'q_internet', label: 'Fibre disponible dans l’immeuble ?' },
      { id: 'q_travaux', label: 'Travaux prévus dans l’immeuble (ravalement, ascenseur) ?' },
      { id: 'q_cave', label: 'Cave, local vélo, local poubelles ?' },
      { id: 'q_dossier', label: 'Quelles pièces pour le dossier ? Garant exigé ?' },
    ],
  },
  {
    groupe: 'À vérifier',
    items: [
      { id: 'v_humidite', label: 'Humidité, moisissures (angles, salle de bain, placards)' },
      { id: 'v_fenetres', label: 'Fenêtres : double vitrage, ferment bien, pas de courant d’air' },
      { id: 'v_eau', label: 'Pression et eau chaude (ouvrir douche et robinets)' },
      { id: 'v_elec', label: 'Prises en nombre suffisant, tableau électrique récent' },
      { id: 'v_reseau', label: 'Réseau mobile dans toutes les pièces' },
      { id: 'v_bruit', label: 'Bruit : rue, voisins, ascenseur, bars' },
      { id: 'v_exposition', label: 'Exposition, soleil, vis-à-vis' },
      { id: 'v_cuisine', label: 'Cuisine : place pour frigo, lave-linge, lave-vaisselle' },
      { id: 'v_rangements', label: 'Rangements, place pour nos meubles' },
      { id: 'v_parties', label: 'Parties communes propres et entretenues' },
      { id: 'v_parking', label: 'Voir la place de parking, accès facile' },
    ],
  },
]

/** Pièces du dossier locataire, par personne (décret 2015-1437). */
export const DOSSIER: { id: string; label: string; aide?: string }[] = [
  { id: 'identite', label: 'Pièce d’identité (recto verso)' },
  { id: 'domicile', label: 'Justificatif de domicile actuel', aide: '3 dernières quittances, attestation d’hébergement ou taxe foncière' },
  { id: 'contrat', label: 'Contrat de travail ou attestation employeur', aide: 'Avec la date d’embauche, le poste et la période d’essai éventuelle' },
  { id: 'bulletins', label: '3 derniers bulletins de salaire' },
  { id: 'impots', label: 'Dernier avis d’imposition' },
  { id: 'rib', label: 'RIB', aide: 'Pour le prélèvement du loyer, pas pour évaluer le dossier' },
  { id: 'garant', label: 'Garantie : Visale ou dossier du garant', aide: 'Visale est gratuite (moins de 31 ans ou salarié récent) et rassure les propriétaires' },
  { id: 'dossierfacile', label: 'Dossier déposé sur DossierFacile', aide: 'Service de l’État : un seul lien à envoyer, documents filigranés' },
]

/** Ce qu'un bailleur n'a pas le droit d'exiger (décret 2015-1437). */
export const INTERDITS: string[] = [
  'Photo d’identité, carte Vitale',
  'Relevés de compte bancaire ou attestation de bonne tenue de compte',
  'Chèque de réservation ou dépôt avant la signature du bail',
  'Attestation de l’ancien bailleur à jour des loyers, si les quittances suffisent',
  'Dossier médical, extrait de casier judiciaire',
  'Contrat de mariage, jugement de divorce',
  'Autorisation de prélèvement automatique',
]

/** Rétroplanning du déménagement. */
export const TACHES: { groupe: string; items: { id: string; label: string }[] }[] = [
  {
    groupe: 'Avant de signer',
    items: [
      { id: 'criteres', label: 'Se mettre d’accord sur les critères et le budget' },
      { id: 'dossiers', label: 'Préparer nos deux dossiers (DossierFacile, Visale)' },
      { id: 'alertes', label: 'Créer des alertes : Leboncoin, SeLoger, PAP, Bien’ici' },
    ],
  },
  {
    groupe: 'À la signature',
    items: [
      { id: 'bail', label: 'Relire le bail : loyer, charges, durée, dépôt' },
      { id: 'preavis', label: 'Donner congé de nos logements actuels (1 mois en zone tendue)' },
      { id: 'assurance', label: 'Souscrire l’assurance habitation (exigée à la remise des clés)' },
      { id: 'demenageurs', label: 'Réserver camion, déménageurs ou amis' },
    ],
  },
  {
    groupe: 'Avant d’emménager',
    items: [
      { id: 'electricite', label: 'Ouvrir le compteur d’électricité (et de gaz)' },
      { id: 'internet', label: 'Commander la box internet (délai de 2 à 4 semaines)' },
      { id: 'eau', label: 'Vérifier l’abonnement à l’eau' },
      { id: 'edl', label: 'État des lieux d’entrée : tout photographier' },
    ],
  },
  {
    groupe: 'Après',
    items: [
      { id: 'adresse', label: 'Changement d’adresse (service-public.fr), La Poste' },
      { id: 'caf', label: 'Demande d’APL à la CAF (simulation avant)' },
      { id: 'carte_grise', label: 'Changer l’adresse de la carte grise (1 mois)' },
      { id: 'banques', label: 'Banque, employeur, mutuelle, impôts' },
    ],
  },
]

/** Villes où le loyer est encadré (Lille et ses communes associées). */
export const VILLES_ENCADREES = ['lille', 'hellemmes', 'lomme']

/**
 * Communes de l'agglomération lilloise en zone tendue : honoraires plafonnés
 * à 10 €/m² (8 €/m² ailleurs), plus 3 €/m² pour l'état des lieux.
 * Liste volontairement limitée aux communes proches de notre recherche.
 */
export const VILLES_ZONE_TENDUE = [
  'lille', 'hellemmes', 'lomme', 'villeneuve-d-ascq', 'lambersart',
  'la-madeleine', 'marcq-en-baroeul', 'mons-en-baroeul', 'saint-andre-lez-lille',
  'lezennes', 'ronchin', 'faches-thumesnil', 'loos', 'croix', 'wasquehal',
  'roubaix', 'tourcoing', 'marquette-lez-lille', 'hem', 'lys-lez-lannoy',
]
