// Guide de recherche : secteurs, sites d'annonces, pièges à éviter.
// Contenu éditorial : ordres de grandeur et repères, à confirmer sur place.

export interface Secteur {
  id: string
  nom: string
  /** Secteur que vous visez, ou suggestion à considérer. */
  type: 'vise' | 'suggestion'
  lat: number
  lon: number
  resume: string
  plus: string[]
  moins: string[]
  transports: string
  stationnement: string
  encadre: boolean
  /** Communes et codes postaux, au format des recherches Leboncoin. */
  communes: string[]
}

export const SECTEURS: Secteur[] = [
  {
    id: 'vieux-lille',
    nom: 'Vieux-Lille',
    type: 'vise',
    lat: 50.6428,
    lon: 3.0634,
    resume: 'Le cœur historique : rues pavées, façades flamandes, commerces, restaurants, la Citadelle à deux pas.',
    plus: ['Tout se fait à pied', 'Le quartier le plus vivant et le plus beau de Lille', 'Loyer plafonné par l’encadrement'],
    moins: [
      'Parmi les loyers les plus élevés de Lille : à 800–900 €, plutôt un T2 compact',
      'Places de parking rares, souvent louées à part',
      'Immeubles anciens : DPE et isolation à surveiller',
      'Animé le soir près des bars',
    ],
    transports: 'Métro et tram à la gare Lille-Flandres ou Rihour, puis ligne 1 vers Villeneuve-d’Ascq. V’Lille partout.',
    stationnement: 'Difficile : stationnement payant, rues étroites. Exiger une place privée ou un box dans l’annonce, ou louer un box à part dans la rue (à compter dans le budget).',
    encadre: true,
    communes: ['Lille_59000'],
  },
  {
    id: 'camphin',
    nom: 'Camphin-en-Pévèle',
    type: 'vise',
    lat: 50.5958,
    lon: 3.2617,
    resume: 'Village résidentiel et vert de la Pévèle, entre Baisieux et Sainghin.',
    plus: ['Calme, maisons avec jardin', 'Plus d’espace pour le même budget (T3, petite maison)', 'Accès rapide à l’A27 vers Villeneuve-d’Ascq'],
    moins: ['Peu d’annonces : il faut des alertes', 'Peu de commerces sur place', 'Voiture indispensable'],
    transports: 'Bus seulement ; la gare la plus proche est à Baisieux.',
    stationnement: 'Facile : garages et places devant les maisons.',
    encadre: false,
    communes: ['Camphin-en-Pévèle_59780'],
  },
  {
    id: 'cysoing',
    nom: 'Cysoing',
    type: 'vise',
    lat: 50.5693,
    lon: 3.2156,
    resume: 'Petite ville de la Pévèle avec ses commerces, son marché et ses écoles.',
    plus: ['Vie de bourg : boulangerie, supermarché, médecins', 'Calme', 'Loyers plus doux qu’à Lille'],
    moins: ['Un peu plus loin de Villeneuve-d’Ascq', 'Transports en commun limités', 'Peu d’appartements récents'],
    transports: 'Bus ; voiture quasi indispensable au quotidien.',
    stationnement: 'Facile.',
    encadre: false,
    communes: ['Cysoing_59830'],
  },
  {
    id: 'baisieux',
    nom: 'Baisieux',
    type: 'vise',
    lat: 50.6085,
    lon: 3.2527,
    resume: 'Commune frontalière avec une gare, au bout de l’A27.',
    plus: ['Gare TER : Lille-Flandres en 15 minutes environ, certains trains s’arrêtent à Pont de Bois (Villeneuve-d’Ascq)', 'Calme, maisons et petites résidences', 'A27 directe vers Villeneuve-d’Ascq'],
    moins: ['Peu d’annonces', 'Commerces limités'],
    transports: 'TER Lille–Tournai, bus.',
    stationnement: 'Facile.',
    encadre: false,
    communes: ['Baisieux_59780'],
  },
  {
    id: 'vda',
    nom: 'Villeneuve-d’Ascq',
    type: 'suggestion',
    lat: 50.6406,
    lon: 3.1414,
    resume: 'Vous y travaillez tous les deux : Hôtel de Ville, Triolo, Annappes, Flers ou le Recueil mettent le travail à 5–10 minutes.',
    plus: ['Trajets très courts pour vous deux', 'Beaucoup de résidences avec parking', 'Lacs, parc du Héron, LaM', 'Métro ligne 1 vers Lille en 15–20 minutes'],
    moins: ['Architecture des années 70–80 inégale selon les quartiers', 'Quartiers étudiants autour de la Cité scientifique', 'Pas d’encadrement : comparer les prix au m²'],
    transports: 'Métro ligne 1, bus, pistes cyclables nombreuses.',
    stationnement: 'Plutôt facile, places souvent incluses.',
    encadre: false,
    communes: ["Villeneuve-d'Ascq_59650"],
  },
  {
    id: 'hellemmes-fives',
    nom: 'Hellemmes et Fives',
    type: 'suggestion',
    lat: 50.6285,
    lon: 3.0975,
    resume: 'Entre Lille et Villeneuve-d’Ascq : des quartiers en plein renouveau, plus abordables que le centre.',
    plus: ['Moins cher que le Vieux-Lille', 'Métro ligne 1 direct vers Villeneuve-d’Ascq', 'Résidences neuves (Fives-Cail) souvent avec parking', 'Loyer plafonné par l’encadrement'],
    moins: ['Moins de charme que le Vieux-Lille', 'Ambiance variable d’une rue à l’autre : visiter le soir'],
    transports: 'Métro ligne 1 (Fives, Marbrerie, Mairie d’Hellemmes).',
    stationnement: 'Moyen ; plus simple que dans le centre.',
    encadre: true,
    communes: ['Lille_59000'],
  },
  {
    id: 'sainghin',
    nom: 'Sainghin, Anstaing, Chéreng, Tressin',
    type: 'suggestion',
    lat: 50.6000,
    lon: 3.1850,
    resume: 'Les villages entre Villeneuve-d’Ascq et la Pévèle : le calme de la campagne à 10 minutes du travail.',
    plus: ['Le compromis entre Pévèle et Villeneuve-d’Ascq', 'Maisons et petites résidences', 'Stationnement facile'],
    moins: ['Peu d’annonces', 'Voiture nécessaire'],
    transports: 'Bus ; gare d’Ascq ou de Baisieux à proximité selon la commune.',
    stationnement: 'Facile.',
    encadre: false,
    communes: ['Sainghin-en-Mélantois_59262', 'Anstaing_59152', 'Chéreng_59152', 'Tressin_59152'],
  },
]

export interface Site {
  nom: string
  url: string
  note: string
}

export const SITES: Site[] = [
  { nom: 'Leboncoin', url: 'https://www.leboncoin.fr/c/locations', note: 'Le plus d’annonces, particuliers et agences. Activez les alertes.' },
  { nom: 'PAP', url: 'https://www.pap.fr/', note: 'Uniquement entre particuliers : pas de frais d’agence.' },
  { nom: 'SeLoger', url: 'https://www.seloger.com/', note: 'Surtout des agences ; bons filtres (parking, balcon).' },
  { nom: 'Bien’ici', url: 'https://www.bienici.com/', note: 'Recherche sur carte, pratique pour la Pévèle.' },
  { nom: 'Jinka', url: 'https://www.jinka.fr/', note: 'Regroupe les annonces de tous les sites dans une seule alerte.' },
  { nom: 'Locservice', url: 'https://www.locservice.fr/', note: 'Vous publiez votre profil, les propriétaires vous contactent.' },
  { nom: 'AL’in (Action Logement)', url: 'https://al-in.fr/', note: 'Logements réservés aux salariés du privé, loyers modérés.' },
]

/**
 * Agences qui ont publié des T2 non meublés avec parking dans le
 * Vieux-Lille (repérées dans les résultats de recherche, décembre 2026).
 * Beaucoup de biens avec place de parking y partent avant d'arriver sur
 * les grands sites : un appel pour laisser ses critères vaut le coup.
 */
export const AGENCES: Site[] = [
  { nom: 'Le Lion Immobilier', url: 'https://www.le-lion-immobilier.fr/', note: 'Plusieurs T2 non meublés avec parking dans le Vieux-Lille.' },
  { nom: 'Requin Immobilier', url: 'https://requin-immobilier.com/', note: 'Locations dans le Vieux-Lille.' },
  { nom: 'GLV Immobilier', url: 'https://www.glv-immobilier.fr/', note: 'Petites surfaces et T2 du Vieux-Lille.' },
  { nom: 'Lille Immo', url: 'https://www.lille-immo.fr/', note: 'Locations à Lille, dont des T2.' },
]

/** Recherches complémentaires déjà ciblées (ouvertes telles quelles, sans filtre de loyer). */
export const RECHERCHES: Site[] = [
  { nom: 'SeLoger · T2 à Lille', url: 'https://www.seloger.com/recherche/location/appartement/piece-2/hauts-de-france/lille-59000/ad08fr23619', note: 'Ajoutez les filtres parking et non meublé.' },
  { nom: 'Logic-immo · Cysoing', url: 'https://www.logic-immo.com/recherche-immo/location/immobilier/hauts-de-france/cysoing-59830/ad08fr23440', note: 'Peu d’annonces dans la Pévèle : regardez aussi les maisons.' },
  { nom: 'Trovit · T2 Vieux-Lille', url: 'https://immo.trovit.fr/location-t2-vieux-lille', note: 'Agrégateur : retrouve des annonces d’agences absentes ailleurs.' },
]

/**
 * Recherche Leboncoin déjà filtrée : location, appartement ou maison, non
 * meublé, loyer maximum, nombre de pièces minimum, communes choisies.
 */
export function lienLeboncoin({
  communes,
  loyerMax,
  piecesMin = 2,
  maisons = true,
}: {
  communes: string[]
  loyerMax: number
  piecesMin?: number
  maisons?: boolean
}): string {
  // Virgules laissées telles quelles entre les valeurs, comme sur le site.
  const p: [string, string[]][] = [
    ['category', ['10']],
    ['locations', [...new Set(communes)]],
    ['real_estate_type', maisons ? ['1', '2'] : ['2']],
    ['furnished', ['2']],
    ['price', [`min-${Math.round(loyerMax)}`]],
    ['rooms', [`${piecesMin}-max`]],
  ]
  return `https://www.leboncoin.fr/recherche?${p.map(([k, v]) => `${k}=${v.map(encodeURIComponent).join(',')}`).join('&')}`
}

/** « Villeneuve-d'Ascq_59650 » → « villeneuve-d-ascq-59650 », le format des adresses de Bien'ici. */
export function slugBienici(commune: string): string {
  return commune
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Recherche Bien'ici : une commune par lien, appartements, loyer maximum. */
export function lienBienici(commune: string, loyerMax: number): string {
  return `https://www.bienici.com/recherche/location/${slugBienici(commune)}/appartement?prix-max=${Math.round(loyerMax)}`
}

export const FILTRES = [
  'Location · Appartement ou maison',
  'Lille, Villeneuve-d’Ascq + 10 km (ou chaque commune visée)',
  'Loyer charges comprises : 900 € maximum',
  '2 pièces minimum (chambre séparée)',
  'Non meublé',
  'Parking ou garage',
]

export const CONSEILS = [
  'Répondez dans l’heure : les bonnes annonces partent en un jour. Gardez le message type de chaque fiche prêt à envoyer.',
  'Ayez le dossier complet en un seul lien (DossierFacile) avant de commencer les visites.',
  'Visitez à deux quand c’est possible ; sinon, l’un filme la visite pour l’autre.',
  'Posez les questions qui fâchent avant de vous déplacer : parking, charges, DPE, date d’entrée.',
  'Vérifiez sur place le stationnement le soir, quand tout le monde est rentré.',
  'À Lille, Lomme et Hellemmes, comparez le loyer au loyer de référence majoré : au-delà, il est contestable.',
]

export const ARNAQUES = [
  'On vous demande de l’argent (virement, mandat, carte prépayée) avant la visite ou la signature : arnaque.',
  'Le propriétaire est « à l’étranger » et propose d’envoyer les clés : arnaque.',
  'Le loyer est nettement sous le prix du quartier, avec de belles photos : méfiance.',
  'On exige vos papiers d’identité avant toute visite : envoyez-les filigranés (DossierFacile le fait).',
  'Un « chèque de réservation » est interdit.',
  'Signez le bail et l’état des lieux avant de remettre le dépôt de garantie.',
]
