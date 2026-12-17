// Référentiel : statuts, critères, listes de visite et de dossier.
// Tout ce qui relève du contenu plutôt que du code vit ici.

import type { Cuisine, Parking, Poids, Stationnement, Statut } from './types'

export const STATUTS: { id: Statut; label: string; icon: string }[] = [
  { id: 'a_contacter', label: 'À contacter', icon: '📞' },
  { id: 'contacte', label: 'Contacté', icon: '✉️' },
  { id: 'visite_prevue', label: 'Visite prévue', icon: '📅' },
  { id: 'visite', label: 'Visité', icon: '👀' },
  { id: 'dossier_envoye', label: 'Dossier envoyé', icon: '📨' },
  { id: 'accepte', label: 'Accepté', icon: '🎉' },
  { id: 'refuse', label: 'Refusé', icon: '✖️' },
  { id: 'abandonne', label: 'Écarté', icon: '🗑️' },
]

export const STATUTS_ACTIFS: Statut[] = [
  'a_contacter',
  'contacte',
  'visite_prevue',
  'visite',
  'dossier_envoye',
  'accepte',
]

export const PARKINGS: { id: Parking; label: string }[] = [
  { id: 'box', label: 'Box / garage fermé' },
  { id: 'souterrain', label: 'Place en sous-sol' },
  { id: 'exterieur', label: 'Place extérieure privée' },
  { id: 'a_cote', label: 'Box loué à côté' },
  { id: 'aucun', label: 'Aucun' },
]

export const STATIONNEMENTS: { id: Stationnement; label: string }[] = [
  { id: 'facile', label: 'Facile' },
  { id: 'moyen', label: 'Moyen' },
  { id: 'difficile', label: 'Difficile' },
]

export const CUISINES: { id: Cuisine; label: string; court: string }[] = [
  { id: 'equipee', label: 'Équipée', court: 'Équipée' },
  { id: 'amenagee', label: 'Aménagée sans électroménager', court: 'Aménagée' },
  { id: 'nue', label: 'À équiper', court: 'À équiper' },
]

/** Emménagement en janvier ou février 2027. */
export const FENETRE_DEFAUT = { du: '2027-01-01', au: '2027-02-28' }

/** Après ce nombre de jours sans réponse, une annonce contactée est à relancer. */
export const JOURS_RELANCE = 3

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

/** À mesurer pendant la visite : c'est ce qui manque toujours au moment d'acheter les meubles. */
export const MESURES: { id: string; label: string; aide?: string; exemple?: string }[] = [
  { id: 'm_salon', label: 'Salon : le plus grand mur libre', aide: 'Pour le canapé et le meuble TV' },
  { id: 'm_chambre', label: 'Chambre : largeur × longueur', aide: 'Un lit 160×200 demande environ 60 cm de passage de chaque côté. Pour un T2, l’esquisse du plan reprend ces mesures.', exemple: 'ex. 3,2 × 3,8' },
  { id: 'm_fenetres', label: 'Fenêtres : largeur × hauteur', aide: 'Pour les rideaux et les tringles' },
  { id: 'm_frigo', label: 'Cuisine : place du frigo (l × h)' },
  { id: 'm_lavelinge', label: 'Emplacement du lave-linge (largeur)' },
  { id: 'm_acces', label: 'Porte d’entrée et escalier : largeur', aide: 'Un canapé doit pouvoir passer' },
  { id: 'm_exposition', label: 'Fenêtres du séjour : vers où ?', aide: 'Pour voir où entre le soleil, sur le plan en 3D', exemple: 'ex. sud-ouest' },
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

/**
 * Rétroplanning du déménagement. `jours` : échéance par rapport au jour
 * d'entrée (négatif = avant). Le congé est calculé à part, d'après le
 * préavis de chacun.
 */
export const TACHES: { groupe: string; items: { id: string; label: string; jours?: number; aide?: string }[] }[] = [
  {
    groupe: 'Avant de signer',
    items: [
      { id: 'criteres', label: 'Se mettre d’accord sur les critères et le budget' },
      { id: 'dossiers', label: 'Préparer nos deux dossiers (DossierFacile, Visale)' },
      { id: 'simulations', label: 'Simuler les APL et vérifier Mobili-Jeune (onglet « Aides »)' },
      { id: 'alertes', label: 'Créer des alertes : Leboncoin, SeLoger, PAP, Bien’ici' },
    ],
  },
  {
    groupe: 'À la signature',
    items: [
      { id: 'bail', label: 'Relire le bail : loyer, charges, durée, dépôt', jours: -10, aide: 'Liste dans « Préparer › Bail »' },
      { id: 'preavis', label: 'Donner congé de nos logements actuels (1 mois en zone tendue)' },
      { id: 'assurance', label: 'Souscrire l’assurance habitation (exigée à la remise des clés)', jours: -3 },
      { id: 'demenageurs', label: 'Réserver camion, déménageurs ou amis', jours: -21, aide: 'Les week-ends de début de mois partent vite. Taille du camion : « Préparer › Jour J »' },
      { id: 'stationnement', label: 'Réserver la place du camion devant l’immeuble', jours: -14, aide: 'Demande à la mairie (occupation du domaine public), à faire tôt' },
    ],
  },
  {
    groupe: 'Avant d’emménager',
    items: [
      { id: 'electricite', label: 'Ouvrir le compteur d’électricité (et de gaz)', jours: -7, aide: 'Relevez l’index le jour de l’état des lieux' },
      { id: 'internet', label: 'Commander la box internet (délai de 2 à 4 semaines)', jours: -21 },
      { id: 'eau', label: 'Vérifier l’abonnement à l’eau', jours: -7 },
      { id: 'edl', label: 'État des lieux d’entrée : tout photographier', jours: 0 },
    ],
  },
  {
    groupe: 'Après',
    items: [
      { id: 'adresse', label: 'Changement d’adresse (service-public.fr), La Poste', jours: 7 },
      { id: 'caf', label: 'Demande d’APL à la CAF (simulation avant)', jours: 7, aide: 'Dès l’entrée dans le logement' },
      { id: 'sortie', label: 'Rendre nos anciens logements : ménage, état des lieux de sortie', jours: 10, aide: 'À faire avant, pas à pas : « Préparer › Bail »' },
      { id: 'depots', label: 'Dépôts de garantie des anciens logements revenus ?', jours: 42, aide: '1 mois après la remise des clés (2 si l’état des lieux diffère) ; sinon, mise en demeure prête dans « Préparer › Bail »' },
      { id: 'mobili', label: 'Demande Mobili-Jeune et Loca-Pass sur actionlogement.fr', jours: 45, aide: 'Avance Loca-Pass : au plus tard 2 mois après l’entrée' },
      { id: 'carte_grise', label: 'Changer l’adresse de la carte grise (1 mois)', jours: 30 },
      { id: 'banques', label: 'Banque, employeur, mutuelle, impôts', jours: 30 },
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
