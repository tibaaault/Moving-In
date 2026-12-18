// Plan de l'appartement, pour placer les meubles avant d'emménager.
//
// Tout est en centimètres, vu de dessus : x vers la droite, y vers le bas.
// Les pièces sont des rectangles (une pièce en L = deux rectangles reliés par
// un passage). Les portes et fenêtres sont rattachées au mur d'une pièce. Les
// meubles sont repérés par leur centre et tournent par quarts de tour.
//
// Chaque collection est un dictionnaire par identifiant : deux personnes qui
// modifient le plan en même temps touchent des objets différents, et les
// modifications se réunissent sans s'écraser (voir majPlan dans db.ts).

export type TypePiece = 'sejour' | 'chambre' | 'cuisine' | 'sdb' | 'wc' | 'entree' | 'balcon' | 'autre'

export const TYPES_PIECE: Record<TypePiece, { label: string; sol: string; sol3d: string }> = {
  sejour: { label: 'Séjour', sol: '#ead9bf', sol3d: '#c9a77c' },
  chambre: { label: 'Chambre', sol: '#e6d3b8', sol3d: '#b98f62' },
  cuisine: { label: 'Cuisine', sol: '#dfe1e3', sol3d: '#b9bdc1' },
  sdb: { label: 'Salle de bain', sol: '#d5e3ea', sol3d: '#a9c0cc' },
  wc: { label: 'WC', sol: '#d5e3ea', sol3d: '#a9c0cc' },
  entree: { label: 'Entrée, couloir', sol: '#e4dccf', sol3d: '#bfae96' },
  balcon: { label: 'Balcon', sol: '#d9dbd5', sol3d: '#9fa39a' },
  autre: { label: 'Autre', sol: '#e5e2dc', sol3d: '#bdb7ab' },
}

// --- Déco ----------------------------------------------------------------------

export type Revetement = 'parquet_clair' | 'parquet_fonce' | 'stratifie_gris' | 'carrelage' | 'carrelage_fonce' | 'beton' | 'moquette'

export const REVETEMENTS: Record<Revetement, { label: string; couleur: string }> = {
  parquet_clair: { label: 'Parquet clair', couleur: '#cfa97c' },
  parquet_fonce: { label: 'Parquet foncé', couleur: '#7b5639' },
  stratifie_gris: { label: 'Stratifié gris', couleur: '#a59d93' },
  carrelage: { label: 'Carrelage clair', couleur: '#dedad2' },
  carrelage_fonce: { label: 'Carrelage anthracite', couleur: '#5e5f61' },
  beton: { label: 'Béton ciré', couleur: '#a9a7a1' },
  moquette: { label: 'Moquette', couleur: '#b7aa98' },
}

export const PEINTURES: { nom: string; couleur: string }[] = [
  { nom: 'Blanc', couleur: '#f3f0ea' },
  { nom: 'Blanc cassé', couleur: '#ece3d3' },
  { nom: 'Lin', couleur: '#dbcfba' },
  { nom: 'Gris clair', couleur: '#d2d2cf' },
  { nom: 'Vert sauge', couleur: '#b3bfa5' },
  { nom: 'Bleu ciel', couleur: '#c3d2db' },
  { nom: 'Rose poudré', couleur: '#e2c4ba' },
  { nom: 'Terracotta', couleur: '#cf9475' },
  { nom: 'Bleu nuit', couleur: '#3c4a63' },
  { nom: 'Vert forêt', couleur: '#4d6150' },
]

export const COULEURS_MEUBLE: { nom: string; couleur: string }[] = [
  { nom: 'Lin', couleur: '#d6cab6' },
  { nom: 'Gris perle', couleur: '#b8babc' },
  { nom: 'Anthracite', couleur: '#4a4d52' },
  { nom: 'Bleu nuit', couleur: '#2f4160' },
  { nom: 'Bleu canard', couleur: '#2f6b73' },
  { nom: 'Vert sauge', couleur: '#9aab8d' },
  { nom: 'Vert forêt', couleur: '#3f5e45' },
  { nom: 'Terracotta', couleur: '#bf6640' },
  { nom: 'Moutarde', couleur: '#cf9f38' },
  { nom: 'Rose poudré', couleur: '#d8b0a6' },
  { nom: 'Blanc', couleur: '#f1f0eb' },
  { nom: 'Noir', couleur: '#28282b' },
  { nom: 'Chêne clair', couleur: '#caa57c' },
  { nom: 'Noyer', couleur: '#6e4c35' },
]

/** Meubles dont on peut choisir la couleur, et ce qu'elle change. */
export const TEINTABLES: Partial<Record<TypeMeuble, string>> = {
  canape3: 'Tissu',
  canape2: 'Tissu',
  canape_angle: 'Tissu',
  pouf: 'Tissu',
  fauteuil: 'Tissu',
  buffet: 'Finition',
  table_ronde: 'Plateau',
  console: 'Finition',
  chaussures: 'Finition',
  banc: 'Finition',
  lit90: 'Housse de couette',
  table_basse: 'Plateau',
  table4: 'Plateau',
  table6: 'Plateau',
  bureau: 'Plateau',
  chaise: 'Assise',
  meuble_tv: 'Finition',
  bibliotheque: 'Finition',
  tapis: 'Couleur',
  tapis_rond: 'Couleur',
  rideaux: 'Tissu',
  cadre: 'Cadre',
  cadres: 'Cadres',
  miroir: 'Cadre',
  etagere_murale: 'Bois',
  suspension: 'Abat-jour',
  applique: 'Abat-jour',
  lit160: 'Housse de couette',
  lit140: 'Housse de couette',
  chevet: 'Finition',
  armoire: 'Finition',
  commode: 'Finition',
  dressing: 'Finition',
  plan_travail: 'Façades',
  bloc: 'Couleur',
}

/** Côté d'une pièce, vu sur le plan : haut, bas, gauche, droite. */
export type Cote = 'n' | 's' | 'o' | 'e'
export const COTES: Record<Cote, string> = { n: 'en haut', s: 'en bas', o: 'à gauche', e: 'à droite' }

export type TypeOuverture = 'porte' | 'porte_entree' | 'fenetre' | 'porte_fenetre' | 'passage'

/** Largeur par défaut, et hauteurs du bas et du haut de l'ouverture (cm). */
export const OUVERTURES: Record<TypeOuverture, { label: string; largeur: number; bas: number; haut: number }> = {
  porte: { label: 'Porte', largeur: 83, bas: 0, haut: 204 },
  porte_entree: { label: 'Porte d’entrée', largeur: 90, bas: 0, haut: 215 },
  fenetre: { label: 'Fenêtre', largeur: 120, bas: 95, haut: 215 },
  porte_fenetre: { label: 'Porte-fenêtre', largeur: 140, bas: 0, haut: 215 },
  passage: { label: 'Ouverture sans porte', largeur: 120, bas: 0, haut: 1000 },
}

export interface Piece {
  id: string
  nom: string
  type: TypePiece
  x: number
  y: number
  /** Largeur (le long de x) et longueur (le long de y). */
  l: number
  p: number
  /** Peinture des murs, côté intérieur. */
  mur?: string
  revetement?: Revetement
}

export interface Ouverture {
  id: string
  type: TypeOuverture
  piece: string
  cote: Cote
  /** Distance depuis le coin gauche (murs du haut et du bas) ou du haut (murs de gauche et de droite). */
  pos: number
  largeur: number
  /** Portes : charnière au bout le plus loin du coin (sinon au plus près). */
  charniereFin?: boolean
  /** Portes : s'ouvre vers l'extérieur de la pièce (sinon vers l'intérieur). */
  exterieur?: boolean
}

export type Rotation = 0 | 90 | 180 | 270

export interface Meuble {
  id: string
  type: TypeMeuble
  nom: string
  /** Centre du meuble. */
  x: number
  y: number
  /** Dimensions sans rotation : largeur (façade), profondeur, hauteur. */
  l: number
  p: number
  h: number
  /** Quart de tour dans le sens des aiguilles d'une montre ; 0 = façade vers le bas du plan. */
  rot: Rotation
  /** Tissu, bois ou laque choisis (voir TEINTABLES). */
  couleur?: string
  /** Objet de la liste « Meubler » qu'il représente. */
  achat?: string
}

/** Image du plan de l'annonce glissée sous le dessin, pour le calquer. */
export interface Fond {
  /** Chemin de la photo dans l'espace de stockage du foyer. */
  photo: string
  /** Coin haut gauche et largeur de l'image, en cm. */
  x: number
  y: number
  l: number
  /** Hauteur divisée par largeur. */
  ratio: number
}

/**
 * Met le calque à l'échelle : la distance entre a et b (deux points touchés
 * sur l'image) devient `longueur` cm, et le point a ne bouge pas.
 */
export function etalonner(f: Fond, a: { x: number; y: number }, b: { x: number; y: number }, longueur: number): Fond {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  if (d < 1 || !(longueur > 0)) return f
  const k = longueur / d
  const r = (v: number) => Math.round(v * 10) / 10
  return { ...f, l: r(f.l * k), x: r(a.x - (a.x - f.x) * k), y: r(a.y - (a.y - f.y) * k) }
}

export interface Plan {
  /** Hauteur sous plafond. */
  hauteur?: number
  /** Esquissé d'après l'annonce (esquisse.ts) : dimensions à vérifier. */
  esquisse?: boolean
  fond?: Fond
  /** Où pointe le nord, en degrés depuis le haut du plan (sens horaire). */
  nord?: number
  /** Des façons de meubler gardées pour comparer (« canapé face à la fenêtre »). */
  dispositions?: Record<string, Disposition>
  pieces?: Record<string, Piece>
  ouvertures?: Record<string, Ouverture>
  meubles?: Record<string, Meuble>
}

/** Les meubles posés à un moment donné, gardés sous un nom. */
export interface Disposition {
  nom: string
  /** Date (ISO) à laquelle on l'a gardée. */
  le: string
  meubles: Record<string, Meuble>
}

export const HAUTEUR = 250

// --- Catalogue ----------------------------------------------------------------

export type Categorie = 'Salon' | 'Chambre' | 'Cuisine' | 'Salle de bain' | 'Divers' | 'Déco'

export interface ModeleMeuble {
  nom: string
  categorie: Categorie
  l: number
  p: number
  h: number
  /** Mots qui le reconnaissent dans la liste « Meubler ». */
  mots?: string[]
  /** Posé sur le sol, on peut marcher dessus (tapis) : ni chevauchement ni passage. */
  plat?: boolean
  /**
   * Accroché au mur (dos au mur le plus proche) ou au plafond : ne prend pas
   * de place au sol, ne gêne ni les passages ni les autres meubles.
   */
  accroche?: 'mur' | 'plafond'
  /** Hauteur du bas de l'objet accroché, en cm. */
  bas?: number
  /** Prix indicatif neuf, en entrée de gamme (€), quand la liste « Meubler » n'en dit rien. */
  prix?: number
}

export const CATALOGUE = {
  canape3: { nom: 'Canapé 3 places', categorie: 'Salon', l: 210, p: 92, h: 80, mots: ['canapé', 'canape'], prix: 450 },
  canape2: { nom: 'Canapé 2 places', categorie: 'Salon', l: 165, p: 88, h: 80, prix: 350 },
  canape_angle: { nom: 'Canapé d’angle', categorie: 'Salon', l: 250, p: 160, h: 80, mots: ['canapé d’angle', "canapé d'angle", 'canapé angle'], prix: 700 },
  pouf: { nom: 'Pouf', categorie: 'Salon', l: 45, p: 45, h: 40, mots: ['pouf'], prix: 40 },
  buffet: { nom: 'Buffet', categorie: 'Salon', l: 160, p: 45, h: 80, mots: ['buffet', 'enfilade'], prix: 200 },
  table_ronde: { nom: 'Table ronde', categorie: 'Salon', l: 110, p: 110, h: 75, mots: ['table ronde'], prix: 150 },
  lampadaire: { nom: 'Lampadaire', categorie: 'Salon', l: 30, p: 30, h: 170, mots: ['lampadaire'], prix: 50 },
  fauteuil: { nom: 'Fauteuil', categorie: 'Salon', l: 80, p: 80, h: 85, mots: ['fauteuil'], prix: 150 },
  table_basse: { nom: 'Table basse', categorie: 'Salon', l: 100, p: 55, h: 40, mots: ['table basse'], prix: 60 },
  meuble_tv: { nom: 'Meuble TV', categorie: 'Salon', l: 160, p: 40, h: 50, mots: ['meuble tv'], prix: 100 },
  bibliotheque: { nom: 'Bibliothèque', categorie: 'Salon', l: 80, p: 30, h: 180, mots: ['étagère', 'bibliothèque'], prix: 80 },
  table4: { nom: 'Table 4 personnes', categorie: 'Salon', l: 120, p: 80, h: 75, mots: ['table +', 'table et', 'table à manger'], prix: 150 },
  table6: { nom: 'Table 6 personnes', categorie: 'Salon', l: 170, p: 90, h: 75, prix: 250 },
  chaise: { nom: 'Chaise', categorie: 'Salon', l: 45, p: 50, h: 90, mots: ['chaise'], prix: 35 },
  bureau: { nom: 'Bureau', categorie: 'Salon', l: 120, p: 60, h: 75, mots: ['bureau'], prix: 100 },
  tapis: { nom: 'Tapis', categorie: 'Salon', l: 160, p: 230, h: 1, mots: ['tapis'], plat: true, prix: 80 },
  lit160: { nom: 'Lit 160×200', categorie: 'Chambre', l: 165, p: 210, h: 55, mots: ['160', 'matelas', 'lit double'], prix: 600 },
  lit140: { nom: 'Lit 140×190', categorie: 'Chambre', l: 145, p: 200, h: 55, prix: 450 },
  chevet: { nom: 'Table de chevet', categorie: 'Chambre', l: 45, p: 35, h: 50, mots: ['chevet'], prix: 40 },
  armoire: { nom: 'Armoire', categorie: 'Chambre', l: 100, p: 60, h: 200, mots: ['armoire', 'penderie'], prix: 200 },
  dressing: { nom: 'Dressing ouvert', categorie: 'Chambre', l: 150, p: 50, h: 200, prix: 150 },
  commode: { nom: 'Commode', categorie: 'Chambre', l: 80, p: 45, h: 85, mots: ['commode'], prix: 120 },
  lit90: { nom: 'Lit 90×190 (amis)', categorie: 'Chambre', l: 95, p: 200, h: 55, mots: ['lit d’appoint', 'lit 90'], prix: 250 },
  plan_travail: { nom: 'Meuble de cuisine', categorie: 'Cuisine', l: 120, p: 60, h: 90 },
  evier: { nom: 'Évier', categorie: 'Cuisine', l: 120, p: 60, h: 90 },
  cuisiniere: { nom: 'Plaques et four', categorie: 'Cuisine', l: 60, p: 60, h: 90, mots: ['plaques', 'cuisinière', 'cuisiniere', 'gazinière'], prix: 300 },
  frigo: { nom: 'Réfrigérateur', categorie: 'Cuisine', l: 60, p: 65, h: 180, mots: ['réfrigérateur', 'frigo'], prix: 450 },
  lave_linge: { nom: 'Lave-linge', categorie: 'Cuisine', l: 60, p: 60, h: 85, mots: ['lave-linge'], prix: 380 },
  lave_vaisselle: { nom: 'Lave-vaisselle', categorie: 'Cuisine', l: 60, p: 60, h: 85, mots: ['lave-vaisselle'], prix: 350 },
  seche_linge: { nom: 'Sèche-linge', categorie: 'Cuisine', l: 60, p: 60, h: 85, mots: ['sèche-linge', 'seche-linge'], prix: 350 },
  douche: { nom: 'Douche', categorie: 'Salle de bain', l: 90, p: 90, h: 200 },
  baignoire: { nom: 'Baignoire', categorie: 'Salle de bain', l: 170, p: 75, h: 55 },
  lavabo: { nom: 'Meuble lavabo', categorie: 'Salle de bain', l: 70, p: 45, h: 85 },
  wc: { nom: 'Toilettes', categorie: 'Salle de bain', l: 40, p: 65, h: 75 },
  velo: { nom: 'Vélo', categorie: 'Divers', l: 175, p: 60, h: 100, mots: ['vélo'] },
  console: { nom: 'Console d’entrée', categorie: 'Divers', l: 100, p: 35, h: 80, mots: ['console'], prix: 70 },
  chaussures: { nom: 'Meuble à chaussures', categorie: 'Divers', l: 80, p: 30, h: 100, mots: ['chaussures'], prix: 50 },
  banc: { nom: 'Banc', categorie: 'Divers', l: 110, p: 35, h: 45, mots: ['banc'], prix: 60 },
  radiateur: { nom: 'Radiateur', categorie: 'Divers', l: 80, p: 10, h: 75 },
  bloc: { nom: 'Autre meuble', categorie: 'Divers', l: 60, p: 60, h: 80, prix: 80 },
  rideaux: { nom: 'Rideaux', categorie: 'Déco', l: 170, p: 15, h: 245, mots: ['rideau'], accroche: 'mur', bas: 0, prix: 40 },
  cadre: { nom: 'Cadre', categorie: 'Déco', l: 50, p: 3, h: 70, mots: ['cadre', 'tableau', 'affiche'], accroche: 'mur', bas: 125, prix: 25 },
  cadres: { nom: 'Trois cadres', categorie: 'Déco', l: 140, p: 3, h: 55, mots: ['cadres', 'tableaux', 'affiches'], accroche: 'mur', bas: 130, prix: 50 },
  miroir: { nom: 'Grand miroir', categorie: 'Déco', l: 50, p: 3, h: 160, mots: ['miroir'], accroche: 'mur', bas: 25, prix: 60 },
  etagere_murale: { nom: 'Étagère murale', categorie: 'Déco', l: 80, p: 22, h: 30, mots: ['étagère murale', 'etagere murale'], accroche: 'mur', bas: 140, prix: 25 },
  applique: { nom: 'Applique', categorie: 'Déco', l: 20, p: 20, h: 25, mots: ['applique'], accroche: 'mur', bas: 160, prix: 30 },
  suspension: { nom: 'Suspension', categorie: 'Déco', l: 42, p: 42, h: 80, mots: ['suspension', 'lustre'], accroche: 'plafond', prix: 40 },
  plante: { nom: 'Grande plante', categorie: 'Déco', l: 45, p: 45, h: 120, mots: ['plante'], prix: 35 },
  plante_petite: { nom: 'Petite plante', categorie: 'Déco', l: 30, p: 30, h: 50, prix: 15 },
  tapis_rond: { nom: 'Tapis rond', categorie: 'Déco', l: 160, p: 160, h: 1, mots: ['tapis rond'], plat: true, prix: 70 },
} satisfies Record<string, ModeleMeuble>

export type TypeMeuble = keyof typeof CATALOGUE

export const modele = (t: TypeMeuble): ModeleMeuble => CATALOGUE[t] ?? CATALOGUE.bloc

/** Couleur des meubles sur le plan vu de dessus, quand on n'en a pas choisi. */
export const COULEURS_CATEGORIE: Record<Categorie, string> = {
  Salon: '#c7d5e4',
  Chambre: '#e5d2bf',
  Cuisine: '#d9dadb',
  'Salle de bain': '#cbe3ec',
  Divers: '#ddd7c9',
  Déco: '#ecd3cb',
}

/** Accroché au mur ou au plafond (cadre, rideaux, suspension) : rien au sol. */
export const accroche = (type: string) => (CATALOGUE as Record<string, ModeleMeuble>)[type]?.accroche

// --- Géométrie ----------------------------------------------------------------

export interface Boite {
  x1: number
  y1: number
  x2: number
  y2: number
}

const tourne = (r: Rotation) => r === 90 || r === 270

/** Emprise au sol d'un meuble, rotation comprise. */
export function boite(m: Pick<Meuble, 'x' | 'y' | 'l' | 'p' | 'rot'>): Boite {
  const [l, p] = tourne(m.rot) ? [m.p, m.l] : [m.l, m.p]
  return { x1: m.x - l / 2, y1: m.y - p / 2, x2: m.x + l / 2, y2: m.y + p / 2 }
}

/** Profondeur d'assise du canapé d'angle, en cm : celle du L dessiné et modélisé. */
export const assiseAngle = (l: number, p: number) => Math.min(92, p - 30, l - 30)

/**
 * Ce que le meuble occupe vraiment au sol, en rectangles : deux pour le L du
 * canapé d'angle (une table basse se glisse dans son creux), un sinon.
 */
export function emprises(m: Pick<Meuble, 'type' | 'x' | 'y' | 'l' | 'p' | 'rot'>): Boite[] {
  if (m.type !== 'canape_angle') return [boite(m)]
  const { l, p } = m
  const a = assiseAngle(l, p)
  const angle = (m.rot * Math.PI) / 180
  const [c, s] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))]
  // Sans rotation : le dossier et ses assises en haut, la méridienne à droite.
  const locales: Boite[] = [
    { x1: -l / 2, y1: -p / 2, x2: l / 2, y2: -p / 2 + a },
    { x1: l / 2 - a, y1: -p / 2 + a, x2: l / 2, y2: p / 2 },
  ]
  return locales.map((b) => {
    const xs = [b.x1 * c - b.y1 * s, b.x2 * c - b.y2 * s]
    const ys = [b.x1 * s + b.y1 * c, b.x2 * s + b.y2 * c]
    return { x1: m.x + Math.min(...xs), y1: m.y + Math.min(...ys), x2: m.x + Math.max(...xs), y2: m.y + Math.max(...ys) }
  })
}

export const boitePiece = (p: Piece): Boite => ({ x1: p.x, y1: p.y, x2: p.x + p.l, y2: p.y + p.p })

export const liste = <T>(r: Record<string, T> | undefined): T[] => Object.values(r ?? {})

export function bornes(plan: Plan): Boite | null {
  const b = [...liste(plan.pieces).map(boitePiece), ...liste(plan.meubles).map(boite)]
  if (!b.length) return null
  return {
    x1: Math.min(...b.map((x) => x.x1)),
    y1: Math.min(...b.map((x) => x.y1)),
    x2: Math.max(...b.map((x) => x.x2)),
    y2: Math.max(...b.map((x) => x.y2)),
  }
}

/** Surface tracée, en m². */
export function surface(plan: Plan, sansBalcon = true): number {
  const s = liste(plan.pieces)
    .filter((p) => !sansBalcon || p.type !== 'balcon')
    .reduce((n, p) => n + p.l * p.p, 0)
  return Math.round(s / 1000) / 10
}

export function pieceEn(plan: Plan, x: number, y: number): Piece | undefined {
  return liste(plan.pieces).find((p) => x >= p.x && x <= p.x + p.l && y >= p.y && y <= p.y + p.p)
}

/** Longueur du mur d'une pièce. */
export const longueurMur = (p: Piece, c: Cote) => (c === 'n' || c === 's' ? p.l : p.p)

/** Ligne d'un mur : horizontale (y = c) ou verticale (x = c), de a à b. */
export interface Ligne {
  o: 'h' | 'v'
  c: number
  a: number
  b: number
}

export function ligneMur(p: Piece, cote: Cote): Ligne {
  switch (cote) {
    case 'n':
      return { o: 'h', c: p.y, a: p.x, b: p.x + p.l }
    case 's':
      return { o: 'h', c: p.y + p.p, a: p.x, b: p.x + p.l }
    case 'o':
      return { o: 'v', c: p.x, a: p.y, b: p.y + p.p }
    case 'e':
      return { o: 'v', c: p.x + p.l, a: p.y, b: p.y + p.p }
  }
}

/** Où se trouve une ouverture : sa ligne et ses deux extrémités. */
export function ligneOuverture(o: Ouverture, p: Piece): Ligne {
  const m = ligneMur(p, o.cote)
  const debut = Math.max(0, Math.min(o.pos, longueurMur(p, o.cote) - o.largeur))
  return { ...m, a: m.a + debut, b: m.a + debut + o.largeur }
}

/** Un morceau de mur à monter en 3D (ou à dessiner s'il touche le sol). */
export interface BoutDeMur extends Ligne {
  z1: number
  z2: number
}

const cle = (o: string, c: number) => `${o}:${Math.round(c)}`

/**
 * Les murs du logement : un seul mur là où deux pièces se touchent, découpé
 * par les portes, passages et fenêtres (allège sous la fenêtre, linteau
 * au-dessus). Les garde-corps de balcon montent à 1 m.
 */
export function murs(plan: Plan): BoutDeMur[] {
  const H = plan.hauteur ?? HAUTEUR
  const pieces = plan.pieces ?? {}
  const lignes = new Map<string, { o: 'h' | 'v'; c: number; bords: { a: number; b: number; h: number }[]; trous: { a: number; b: number; bas: number; haut: number }[] }>()
  const groupe = (o: 'h' | 'v', c: number) => {
    const k = cle(o, c)
    let g = lignes.get(k)
    if (!g) lignes.set(k, (g = { o, c: Math.round(c), bords: [], trous: [] }))
    return g
  }
  for (const p of Object.values(pieces)) {
    const h = p.type === 'balcon' ? 100 : H
    for (const cote of ['n', 's', 'o', 'e'] as Cote[]) {
      const l = ligneMur(p, cote)
      if (l.b - l.a > 0) groupe(l.o, l.c).bords.push({ a: l.a, b: l.b, h })
    }
  }
  for (const o of liste(plan.ouvertures)) {
    const p = pieces[o.piece]
    if (!p) continue
    const l = ligneOuverture(o, p)
    const t = OUVERTURES[o.type] ?? OUVERTURES.porte
    groupe(l.o, l.c).trous.push({ a: l.a, b: l.b, bas: t.bas, haut: t.haut })
  }

  const sortie: BoutDeMur[] = []
  for (const g of lignes.values()) {
    const coupures = [...new Set(g.bords.flatMap((x) => [x.a, x.b]).concat(g.trous.flatMap((x) => [x.a, x.b])))].sort((x, y) => x - y)
    let courant: BoutDeMur[] = []
    const fermer = () => {
      sortie.push(...courant)
      courant = []
    }
    for (let i = 0; i < coupures.length - 1; i++) {
      const a = coupures[i]
      const b = coupures[i + 1]
      const milieu = (a + b) / 2
      const hMur = Math.max(0, ...g.bords.filter((x) => x.a <= milieu && x.b >= milieu).map((x) => x.h))
      if (!hMur) {
        fermer()
        continue
      }
      // Hauteurs restantes une fois les ouvertures retirées.
      let tranches: [number, number][] = [[0, hMur]]
      for (const t of g.trous.filter((x) => x.a <= milieu && x.b >= milieu)) {
        tranches = tranches.flatMap(([z1, z2]) => {
          const r: [number, number][] = []
          if (t.bas > z1) r.push([z1, Math.min(z2, t.bas)])
          if (t.haut < z2) r.push([Math.max(z1, t.haut), z2])
          return r.filter(([u, v]) => v - u > 0.5)
        })
      }
      // On prolonge les morceaux identiques au précédent plutôt que d'en empiler.
      const suite: BoutDeMur[] = []
      for (const [z1, z2] of tranches) {
        const avant = courant.find((m) => m.b === a && m.z1 === z1 && m.z2 === z2)
        if (avant) {
          avant.b = b
          suite.push(avant)
        } else suite.push({ o: g.o, c: g.c, a, b, z1, z2 })
      }
      sortie.push(...courant.filter((m) => !suite.includes(m)))
      courant = suite
    }
    fermer()
  }
  return sortie
}

// --- Vérifications --------------------------------------------------------------

export interface Remarque {
  texte: string
  ids: string[]
  /** Rien d'anormal : des meubles attendent d'être placés. */
  attente?: boolean
}

export const recouvre = (a: Boite, b: Boite) => Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 1 && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 1

const article = (nom: string) => nom.charAt(0).toLowerCase() + nom.slice(1)

/** Le meuble tient dans les pièces (une pièce, ou plusieurs reliées). */
function dansLesPieces(b: Boite, pieces: Piece[]): boolean {
  const pas = 10
  for (let x = b.x1 + 2; x <= b.x2 - 2; x += Math.max(pas, (b.x2 - b.x1 - 4) / 6)) {
    for (let y = b.y1 + 2; y <= b.y2 - 2; y += Math.max(pas, (b.y2 - b.y1 - 4) / 6)) {
      if (!pieces.some((p) => x >= p.x && x <= p.x + p.l && y >= p.y && y <= p.y + p.p)) return false
    }
  }
  return true
}

/** Zone balayée par une porte, du côté de la pièce à laquelle elle est rattachée. */
export function zonePorte(o: Ouverture, p: Piece): Boite | null {
  const b = battant(o, p)
  if (!b) return null
  const xs = [b.charniere.x, b.fermee.x, b.ouverte.x]
  const ys = [b.charniere.y, b.fermee.y, b.ouverte.y]
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

const VERS_L_INTERIEUR: Record<Cote, { x: number; y: number }> = { n: { x: 0, y: 1 }, s: { x: 0, y: -1 }, o: { x: 1, y: 0 }, e: { x: -1, y: 0 } }

/**
 * Le battant d'une porte : la charnière, le bout de la porte fermée et le
 * bout de la porte grande ouverte (à 90°, du côté où elle s'ouvre).
 */
export function battant(o: Ouverture, p: Piece): { charniere: Point; fermee: Point; ouverte: Point; sens: Point } | null {
  if (o.type !== 'porte' && o.type !== 'porte_entree') return null
  const l = ligneOuverture(o, p)
  const debut = l.o === 'h' ? { x: l.a, y: l.c } : { x: l.c, y: l.a }
  const fin = l.o === 'h' ? { x: l.b, y: l.c } : { x: l.c, y: l.b }
  const [charniere, fermee] = o.charniereFin ? [fin, debut] : [debut, fin]
  const d = VERS_L_INTERIEUR[o.cote]
  const sens = o.exterieur ? { x: -d.x, y: -d.y } : d
  return { charniere, fermee, sens, ouverte: { x: charniere.x + sens.x * o.largeur, y: charniere.y + sens.y * o.largeur } }
}

export interface Point {
  x: number
  y: number
}

/** Écart libre entre deux boîtes qui se font face (null si elles ne se font pas face). */
function ecartFace(a: Boite, b: Boite): number | null {
  const recX = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)
  const recY = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)
  if (recX > 20 && recY <= 0) return -recY
  if (recY > 20 && recX <= 0) return -recX
  return null
}

const PASSAGE = 60

/**
 * Ce qui coince : meubles qui dépassent des murs ou se chevauchent, passages
 * trop étroits, portes qui heurtent un meuble, fenêtres masquées, lit
 * accessible d'un seul côté.
 */
export function verifier(plan: Plan, options: { acces?: number | null } = {}): Remarque[] {
  const pieces = liste(plan.pieces)
  const meubles = liste(plan.meubles)
  const r: Remarque[] = []
  if (!pieces.length) return r
  const pleins = meubles.filter((m) => !modele(m.type).plat && !accroche(m.type))

  // Un meuble posé entièrement à côté du plan attend d'être placé : une seule remarque pour tous.
  const aPlacer: Meuble[] = []
  for (const m of meubles) {
    const b = boite(m)
    if (!pieces.some((p) => recouvre(b, boitePiece(p)))) aPlacer.push(m)
    else if (!dansLesPieces(b, pieces)) r.push({ texte: `${m.nom} dépasse des murs.`, ids: [m.id] })
  }
  // Des toilettes dans le séjour, un évier dans la chambre.
  for (const m of meubles) {
    const ou = pieceEn(plan, m.x, m.y)
    const permises = piecesPermises(m.type)
    if (ou && permises && !permises.includes(ou.type))
      r.push({
        texte: `${m.nom} dans ${DANS[ou.type]} : ${permises.length <= 2 ? `à mettre dans ${lesPieces(permises)}` : 'à mettre près d’une arrivée d’eau'}.`,
        ids: [m.id],
      })
  }
  for (let i = 0; i < pleins.length; i++) {
    for (let j = i + 1; j < pleins.length; j++) {
      const a = pleins[i]
      const b = pleins[j]
      const ea = emprises(a)
      const eb = emprises(b)
      if (ea.some((x) => eb.some((y) => recouvre(x, y)))) {
        // Chaises glissées sous la table : rien d'anormal.
        if (!glisseSous(a, b) && !glisseSous(b, a)) r.push({ texte: `${a.nom} et ${article(b.nom)} se chevauchent.`, ids: [a.id, b.id] })
        continue
      }
      // Un passage se mesure dans une même pièce : pas à travers un mur.
      const ia = pieceEn(plan, a.x, a.y)?.id
      const memePiece = ia !== undefined && ia === pieceEn(plan, b.x, b.y)?.id
      const ecarts = memePiece ? ea.flatMap((x) => eb.map((y) => ecartFace(x, y))).filter((v): v is number => v != null) : []
      const e = ecarts.length ? Math.min(...ecarts) : null
      const assis = (x: Meuble) => ['chaise', 'table_basse', 'chevet', 'pouf', 'lampadaire', 'plante'].includes(x.type)
      if (e != null && e > 2 && e < PASSAGE && !assis(a) && !assis(b))
        r.push({ texte: `Passage de ${Math.round(e)} cm entre ${article(a.nom)} et ${article(b.nom)} (${PASSAGE} cm conseillés).`, ids: [a.id, b.id] })
    }
  }

  for (const o of liste(plan.ouvertures)) {
    const p = plan.pieces?.[o.piece]
    if (!p) continue
    const z = zonePorte(o, p)
    if (z) {
      const gene = pleins.find((m) => emprises(m).some((e) => recouvre(e, z)))
      if (gene) r.push({ texte: `La porte ${nomPorte(plan, o, p)} heurte ${article(gene.nom)}.`, ids: [o.id, gene.id] })
    }
    if (o.type === 'fenetre') {
      const l = ligneOuverture(o, p)
      const devant: Boite =
        l.o === 'h' ? { x1: l.a, y1: l.c - 30, x2: l.b, y2: l.c + 30 } : { x1: l.c - 30, y1: l.a, x2: l.c + 30, y2: l.b }
      const cache = pleins.find((m) => m.h > OUVERTURES.fenetre.bas + 10 && emprises(m).some((e) => recouvre(e, devant)))
      if (cache) r.push({ texte: `${cache.nom} masque une fenêtre.`, ids: [o.id, cache.id] })
    }
  }

  // Un meuble haut collé au radiateur garde la chaleur pour lui.
  for (const rad of meubles.filter((m) => m.type === 'radiateur')) {
    // 25 cm devant (et derrière, contre le mur : sans effet).
    const devant = boite({ ...rad, p: rad.p + 50 })
    const legers = ['chaise', 'pouf', 'lampadaire', 'plante', 'table_basse']
    const gene = pleins.find((m) => m.id !== rad.id && m.h >= 40 && !FIXES.has(m.type) && !legers.includes(m.type) && emprises(m).some((e) => recouvre(e, devant)))
    if (gene) r.push({ texte: `${gene.nom} est devant le radiateur : la chaleur passe mal, laissez-lui 25 cm.`, ids: [gene.id, rad.id] })
  }

  // Deux portes qui balaient la même zone se cognent.
  const portes = liste(plan.ouvertures)
    .map((o) => ({ o, p: plan.pieces?.[o.piece] }))
    .map(({ o, p }) => ({ o, p, z: p ? zonePorte(o, p) : null }))
    .filter((x): x is { o: Ouverture; p: Piece; z: Boite } => !!x.z && !!x.p)
  for (let i = 0; i < portes.length; i++)
    for (let j = i + 1; j < portes.length; j++)
      if (recouvre(portes[i].z, portes[j].z))
        r.push({
          texte: `La porte ${nomPorte(plan, portes[i].o, portes[i].p)} et celle ${nomPorte(plan, portes[j].o, portes[j].p)} se cognent : changez le sens d’ouverture de l’une.`,
          ids: [portes[i].o.id, portes[j].o.id],
        })

  // Un lit pour deux : il faut pouvoir en sortir des deux côtés.
  for (const lit of meubles.filter((m) => m.type === 'lit160' || m.type === 'lit140')) {
    const b = boite(lit)
    const piece = pieceEn(plan, lit.x, lit.y)
    if (!piece) continue
    const pb = boitePiece(piece)
    const obstacles = pleins.filter((m) => m.id !== lit.id && m.type !== 'chevet').flatMap(emprises)
    const libre = (cote: Boite) => cote.x1 >= pb.x1 - 1 && cote.x2 <= pb.x2 + 1 && cote.y1 >= pb.y1 - 1 && cote.y2 <= pb.y2 + 1 && !obstacles.some((x) => recouvre(x, cote))
    // Les côtés longs du lit, sur 50 cm.
    const cotes: Boite[] = tourne(lit.rot)
      ? [{ ...b, y2: b.y1, y1: b.y1 - 50 }, { ...b, y1: b.y2, y2: b.y2 + 50 }]
      : [{ ...b, x2: b.x1, x1: b.x1 - 50 }, { ...b, x1: b.x2, x2: b.x2 + 50 }]
    const n = cotes.filter(libre).length
    if (n === 1) r.push({ texte: `${lit.nom} : un seul côté accessible (50 cm de chaque côté, c’est plus pratique à deux).`, ids: [lit.id] })
    if (n === 0) r.push({ texte: `${lit.nom} : aucun côté n’a 50 cm de passage.`, ids: [lit.id] })
  }

  if (aPlacer.length)
    r.push({
      texte:
        aPlacer.length === 1
          ? `${aPlacer[0].nom} est à côté du plan : faites-le glisser dans une pièce.`
          : `${aPlacer.length} meubles sont à côté du plan, à placer dans les pièces.`,
      ids: aPlacer.map((m) => m.id),
      attente: true,
    })

  // Ce qui arrive d'un bloc doit passer la porte d'entrée (et l'escalier), même en le basculant.
  const entree = passageEntree(plan, options.acces)
  if (entree) {
    const ou = entree.mesure ? `le passage mesuré en visite (porte, escalier) laisse ${entree.libre} cm` : `la porte d’entrée laisse environ ${entree.libre} cm`
    const conseil = entree.mesure ? '' : ', et mesurer l’escalier'
    for (const m of meubles) {
      if (modele(m.type).plat || accroche(m.type) || FIXES.has(m.type)) continue
      if (!passeLaPorte(m, entree.libre))
        r.push({
          texte: `${m.nom} : ${Math.min(m.l, m.p, m.h)} cm au plus fin, ${ou}. Prendre un modèle démontable ou livré en kit${conseil}.`,
          ids: entree.porte ? [m.id, entree.porte] : [m.id],
        })
    }
  }
  return r
}

/** Une chaise glissée sous la table ou le bureau : elle peut le chevaucher. */
const glisseSous = (x: Pick<Meuble, 'type'>, y: Pick<Meuble, 'type'>) =>
  x.type === 'chaise' && (y.type === 'table4' || y.type === 'table6' || y.type === 'table_ronde' || y.type === 'bureau')

/**
 * Pièces où va un meuble, et nulle part ailleurs : des toilettes ne finissent
 * pas dans le salon parce que la salle de bain est pleine. Le séjour compte
 * pour la cuisine (cuisine ouverte). Dans l'ordre de préférence.
 */
const SEULEMENT: Partial<Record<TypeMeuble, TypePiece[]>> = {
  wc: ['wc', 'sdb'],
  douche: ['sdb'],
  baignoire: ['sdb'],
  lavabo: ['sdb', 'wc'],
  evier: ['cuisine', 'sejour'],
  plan_travail: ['cuisine', 'sejour'],
  cuisiniere: ['cuisine', 'sejour'],
  lave_vaisselle: ['cuisine', 'sejour'],
  lave_linge: ['cuisine', 'sdb', 'sejour', 'entree', 'wc', 'autre', 'balcon'],
  seche_linge: ['cuisine', 'sdb', 'sejour', 'entree', 'wc', 'autre', 'balcon'],
}

/** Les seules pièces où ce meuble peut aller, ou null s'il va partout. */
export function piecesPermises(type: TypeMeuble): TypePiece[] | null {
  return SEULEMENT[type] ?? null
}

const DANS: Record<TypePiece, string> = {
  sejour: 'le séjour',
  chambre: 'la chambre',
  cuisine: 'la cuisine',
  sdb: 'la salle de bain',
  wc: 'les WC',
  entree: 'l’entrée',
  balcon: 'le balcon',
  autre: 'une autre pièce',
}

/** « les WC ou la salle de bain » */
export function lesPieces(types: TypePiece[]): string {
  const t = types.map((x) => DANS[x])
  return t.length > 1 ? `${t.slice(0, -1).join(', ')} ou ${t[t.length - 1]}` : (t[0] ?? '')
}

/** Ce meuble est-il dans une pièce où il n'a rien à faire ? Le texte à montrer, ou null. */
export function horsDeSaPiece(plan: Plan, m: Meuble): string | null {
  const permises = SEULEMENT[m.type]
  const ou = permises ? pieceEn(plan, m.x, m.y) : undefined
  if (!permises || !ou || permises.includes(ou.type)) return null
  return permises.length <= 2 ? `Va dans ${lesPieces(permises)}` : `Pas dans ${DANS[ou.type]}`
}

/**
 * Ce qui empêche de poser ce meuble à cet endroit, en quelques mots, ou null
 * si la place est libre : l'emprise passe au rouge pendant qu'on le fait glisser.
 */
export function gene(plan: Plan, m: Meuble): string | null {
  const pieces = liste(plan.pieces)
  if (!pieces.length) return null
  const b = boite(m)
  if (!pieces.some((p) => recouvre(b, boitePiece(p)))) return 'Hors du logement'
  if (!dansLesPieces(b, pieces)) return 'Dépasse du mur'
  const hors = horsDeSaPiece(plan, m)
  if (hors) return hors
  // Un tapis se glisse sous tout le reste.
  if (modele(m.type).plat) return null
  const sorte = modele(m.type)
  if (sorte.accroche === 'mur' && m.type !== 'rideaux') {
    // Accroché à la hauteur d'une fenêtre ou d'une porte du mur où il est.
    const bas = sorte.bas ?? 0
    for (const o of liste(plan.ouvertures)) {
      const p = plan.pieces?.[o.piece]
      if (!p) continue
      const l = ligneOuverture(o, p)
      const bande: Boite = l.o === 'h' ? { x1: l.a, y1: l.c - 12, x2: l.b, y2: l.c + 12 } : { x1: l.c - 12, y1: l.a, x2: l.c + 12, y2: l.b }
      const t = OUVERTURES[o.type]
      if (recouvre(b, bande) && bas < t.haut && bas + m.h > t.bas) return o.type === 'fenetre' || o.type === 'porte_fenetre' ? 'Devant une fenêtre' : 'Devant une porte'
    }
  }
  if (sorte.accroche) return null
  const es = emprises(m)
  for (const x of liste(plan.meubles)) {
    if (x.id === m.id || modele(x.type).plat || accroche(x.type) || glisseSous(m, x) || glisseSous(x, m)) continue
    if (emprises(x).some((e) => es.some((f) => recouvre(e, f)))) return `Touche ${article(x.nom)}`
  }
  for (const o of liste(plan.ouvertures)) {
    const p = plan.pieces?.[o.piece]
    const z = p ? zonePorte(o, p) : null
    if (z && es.some((e) => recouvre(e, z))) return o.type === 'porte_entree' ? 'Bloque la porte d’entrée' : 'Bloque une porte'
  }
  return null
}

/**
 * Des places où se tenir debout dans une pièce (50 × 30 cm hors des meubles
 * et des portes), du centre vers les murs, à 70 cm au moins l'une de l'autre.
 */
export function placesDebout(plan: Plan, piece: Piece, n: number): Point[] {
  const cx = piece.x + piece.l / 2
  const cy = piece.y + piece.p / 2
  const points: Point[] = []
  for (let x = piece.x + 40; x <= piece.x + piece.l - 40; x += 10)
    for (let y = piece.y + 40; y <= piece.y + piece.p - 40; y += 10) points.push({ x, y })
  points.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
  const r: Point[] = []
  for (const p of points) {
    if (r.length >= n) break
    if (r.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 70)) continue
    if (gene(plan, { id: 'debout', type: 'bloc', nom: '', x: p.x, y: p.y, l: 50, p: 30, h: 170, rot: 0 }) == null) r.push(p)
  }
  return r
}

/**
 * La largeur libre pour entrer un meuble : la porte d'entrée du plan (moins le
 * battant et le chambranle, environ 7 cm) ou le passage mesuré en visite, le
 * plus étroit des deux ; null si l'on ne sait rien.
 */
export function passageEntree(plan: Plan, acces?: number | null): { libre: number; mesure: boolean; porte?: string } | null {
  const entrees = liste(plan.ouvertures).filter((o) => o.type === 'porte_entree')
  const porte = entrees.length ? entrees.reduce((a, b) => (b.largeur > a.largeur ? b : a)) : null
  const parPorte = porte ? porte.largeur - 7 : Infinity
  const mesure = acces && acces > 30 ? acces : Infinity
  const libre = Math.min(parPorte, mesure)
  if (libre === Infinity) return null
  return { libre, mesure: mesure < parPorte, ...(porte ? { porte: porte.id } : {}) }
}

/** Un meuble passe s'il entre de biais : sa plus petite dimension dans la largeur, la suivante sous le linteau. */
export function passeLaPorte(d: { l: number; p: number; h?: number | null }, libre: number): boolean {
  const [d1, d2] = [d.l, d.p, ...(d.h ? [d.h] : [])].sort((a, b) => a - b)
  return d1 <= libre && (d2 ?? 0) <= OUVERTURES.porte_entree.haut - 10
}

/** « d’entrée », « entre « Couloir » et « Séjour » », « de « Chambre » ». */
function nomPorte(plan: Plan, o: Ouverture, p: Piece): string {
  if (o.type === 'porte_entree') return 'd’entrée'
  const l = ligneOuverture(o, p)
  const d = VERS_L_INTERIEUR[o.cote]
  const m = (l.a + l.b) / 2
  const [x, y] = l.o === 'h' ? [m, l.c - d.y * 10] : [l.c - d.x * 10, m]
  const voisine = liste(plan.pieces).find((q) => q.id !== p.id && x >= q.x && x <= q.x + q.l && y >= q.y && y <= q.y + q.p)
  return voisine ? `entre « ${p.nom} » et « ${voisine.nom} »` : `de « ${p.nom} »`
}

/** Posés par le bailleur ou montés sur place : pas à faire passer par la porte. */
const FIXES = new Set<string>(['douche', 'baignoire', 'wc', 'lavabo', 'plan_travail', 'evier', 'radiateur'])

/** Fait partie du logement (douche, WC, évier…) plutôt que de nos meubles. */
export function estFixe(type: string): boolean {
  return FIXES.has(type)
}

/**
 * La largeur de passage notée en visite (« 0,78 m », « porte 83 cm, escalier
 * 90 »), en cm : la plus étroite des valeurs, ou null si rien de lisible.
 */
export function largeurNotee(texte: string | null | undefined): number | null {
  if (!texte) return null
  const valeurs = [...texte.replace(/(\d+)\s*m\s*(\d{2})\b/gi, '$1.$2 m').matchAll(/(\d+(?:[.,]\d+)?)\s*(cm|m)?/gi)]
    .map(([, n, unite]) => {
      const v = Number(n.replace(',', '.'))
      // « 0,80 » ou « 1 m » : des mètres ; « 80 » : des centimètres.
      return unite?.toLowerCase() === 'm' || (!unite && v < 5) ? v * 100 : v
    })
    .filter((v) => v >= 40 && v <= 300)
  return valeurs.length ? Math.round(Math.min(...valeurs)) : null
}

/** Ce qui coince sur le plan d'une annonce (sans les meubles encore à placer), escalier mesuré en visite compris. */
export function pointsAVerifier(a: { plan?: Plan; checklist?: Record<string, boolean | string> | null }): number {
  if (!a.plan) return 0
  const notee = a.checklist?.m_acces
  return verifier(a.plan, { acces: largeurNotee(typeof notee === 'string' ? notee : null) }).filter((r) => !r.attente).length
}

// --- Formes sur le plan ----------------------------------------------------------

const RONDS = new Set<string>(['table_ronde', 'pouf', 'lampadaire', 'plante', 'plante_petite', 'tapis_rond', 'suspension'])

/**
 * Le contour d'un meuble vu de dessus : un cercle pour ce qui est rond, un L
 * pour le canapé d'angle, sinon un rectangle (son emprise, voir boite()).
 */
export function forme(m: Meuble): { cercle: { cx: number; cy: number; r: number } } | { chemin: string } | null {
  if (RONDS.has(m.type)) return { cercle: { cx: m.x, cy: m.y, r: Math.min(m.l, m.p) / 2 } }
  if (m.type !== 'canape_angle') return null
  const { l, p } = m
  const assise = assiseAngle(l, p)
  // Le L vu sans rotation (façade vers le bas), méridienne à droite.
  const points = [
    [-l / 2, -p / 2],
    [l / 2, -p / 2],
    [l / 2, p / 2],
    [l / 2 - assise, p / 2],
    [l / 2 - assise, -p / 2 + assise],
    [-l / 2, -p / 2 + assise],
  ]
  const a = (m.rot * Math.PI) / 180
  const [c, sn] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))]
  const tournes = points.map(([x, y]) => [m.x + x * c - y * sn, m.y + x * sn + y * c])
  return { chemin: `M ${tournes.map(([x, y]) => `${x} ${y}`).join(' L ')} Z` }
}

// --- Cotes ----------------------------------------------------------------------

export interface Cote2 {
  x1: number
  y1: number
  x2: number
  y2: number
  /** Espace libre, en cm. */
  longueur: number
}

/**
 * L'espace libre de chaque côté d'un meuble, sur son axe, jusqu'au mur de sa
 * pièce ou jusqu'au meuble le plus proche (les tapis ne comptent pas).
 */
export function cotes(plan: Plan, m: Meuble): Cote2[] {
  const piece = pieceEn(plan, m.x, m.y)
  if (!piece) return []
  const b = boite(m)
  const autres = liste(plan.meubles)
    .filter((x) => x.id !== m.id && !modele(x.type).plat)
    .flatMap(emprises)
  const cy = (b.y1 + b.y2) / 2
  const cx = (b.x1 + b.x2) / 2
  // On mesure sur l'axe du meuble : là où l'on passe (à côté d'un lit, pas au niveau des chevets).
  const enFaceY = (o: Boite) => o.y1 <= cy && o.y2 >= cy
  const enFaceX = (o: Boite) => o.x1 <= cx && o.x2 >= cx
  const gauche = Math.max(piece.x, ...autres.filter((o) => enFaceY(o) && o.x2 <= b.x1 + 1).map((o) => o.x2))
  const droite = Math.min(piece.x + piece.l, ...autres.filter((o) => enFaceY(o) && o.x1 >= b.x2 - 1).map((o) => o.x1))
  const haut = Math.max(piece.y, ...autres.filter((o) => enFaceX(o) && o.y2 <= b.y1 + 1).map((o) => o.y2))
  const bas = Math.min(piece.y + piece.p, ...autres.filter((o) => enFaceX(o) && o.y1 >= b.y2 - 1).map((o) => o.y1))
  const r: Cote2[] = [
    { x1: gauche, y1: cy, x2: b.x1, y2: cy, longueur: b.x1 - gauche },
    { x1: b.x2, y1: cy, x2: droite, y2: cy, longueur: droite - b.x2 },
    { x1: cx, y1: haut, x2: cx, y2: b.y1, longueur: b.y1 - haut },
    { x1: cx, y1: b.y2, x2: cx, y2: bas, longueur: bas - b.y2 },
  ]
  return r.filter((c) => c.longueur >= 1).map((c) => ({ ...c, longueur: Math.round(c.longueur) }))
}

// --- Modifications ----------------------------------------------------------------

export const nouvelId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export type Collection = 'pieces' | 'ouvertures' | 'meubles'
type Objet<C extends Collection> = C extends 'pieces' ? Piece : C extends 'ouvertures' ? Ouverture : Meuble

/** Une modification du plan, rejouable sur sa dernière version en base. */
export type Modif = (p: Plan) => Plan

export function poser<C extends Collection>(coll: C, objet: Objet<C>): Modif {
  return (p) => ({ ...p, [coll]: { ...(p[coll] ?? {}), [objet.id]: objet } })
}

export function changer<C extends Collection>(coll: C, id: string, champs: Partial<Objet<C>>): Modif {
  return (p) => {
    const actuel = p[coll]?.[id]
    if (!actuel) return p
    return { ...p, [coll]: { ...p[coll], [id]: { ...actuel, ...champs } } }
  }
}

export function retirer(coll: Collection, id: string): Modif {
  return (p) => {
    const reste = { ...(p[coll] ?? {}) }
    delete reste[id]
    const suite: Plan = { ...p, [coll]: reste }
    // Une pièce emporte ses portes et fenêtres.
    if (coll === 'pieces') suite.ouvertures = Object.fromEntries(liste(p.ouvertures).filter((o) => o.piece !== id).map((o) => [o.id, o]))
    return suite
  }
}

/** Déplace une pièce avec les meubles qui s'y trouvent. */
export function deplacerPiece(id: string, dx: number, dy: number, meubles: string[]): Modif {
  return (p) => {
    const piece = p.pieces?.[id]
    if (!piece) return p
    const m = { ...(p.meubles ?? {}) }
    for (const k of meubles) if (m[k]) m[k] = { ...m[k], x: m[k].x + dx, y: m[k].y + dy }
    return { ...p, pieces: { ...p.pieces, [id]: { ...piece, x: piece.x + dx, y: piece.y + dy } }, meubles: m }
  }
}

/**
 * Agrandit (d > 0) ou réduit le logement d'une bande à la ligne x = a (ou
 * y = a) : ce qui est au-delà se décale de d, ce qui touche la ligne par
 * devant s'allonge d'autant. Une pièce change ainsi de largeur et ses
 * voisines suivent, sans trou ni chevauchement ; portes, fenêtres et
 * meubles au-delà de la ligne suivent aussi. Un balcon à cheval ne bouge pas.
 */
export function etirer(axe: 'x' | 'y', a: number, d: number): Modif {
  return (p) => {
    const L = axe === 'x' ? 'l' : 'p'
    const E = 0.5
    const tous = liste(p.pieces)
    const etiree = (pc: Piece) => pc[axe] < a - E && pc[axe] + pc[L] >= a - E && pc.type !== 'balcon'
    // On ne réduit pas une pièce sous 50 cm.
    const min = Math.max(...tous.filter(etiree).map((pc) => 50 - pc[L]), -Infinity)
    const dd = Math.round(Math.max(d, min))
    if (!dd || !tous.length) return p
    const pieces = Object.fromEntries(
      tous.map((pc) => [pc.id, pc[axe] >= a - E ? { ...pc, [axe]: pc[axe] + dd } : etiree(pc) ? { ...pc, [L]: pc[L] + dd } : pc]),
    )
    // Sur les murs parallèles à l'axe d'une pièce étirée, ce qui est au-delà de la ligne suit.
    const long: Cote[] = axe === 'x' ? ['n', 's'] : ['o', 'e']
    const ouvertures = Object.fromEntries(
      liste(p.ouvertures).map((o) => {
        const pc = p.pieces?.[o.piece]
        if (!pc || !etiree(pc) || !long.includes(o.cote)) return [o.id, o]
        const pos = pc[axe] + o.pos >= a - E ? o.pos + dd : o.pos
        return [o.id, { ...o, pos: Math.max(0, Math.min(pos, pieces[pc.id][L] - o.largeur)) }]
      }),
    )
    const suivre = (m: Record<string, Meuble> | undefined) =>
      m && Object.fromEntries(Object.entries(m).map(([k, x]) => [k, x[axe] >= a - E ? { ...x, [axe]: x[axe] + dd } : x]))
    const dispositions = p.dispositions && Object.fromEntries(Object.entries(p.dispositions).map(([k, v]) => [k, { ...v, meubles: suivre(v.meubles)! }]))
    return { ...p, pieces, ...(p.ouvertures ? { ouvertures } : {}), ...(p.meubles ? { meubles: suivre(p.meubles) } : {}), ...(dispositions ? { dispositions } : {}) }
  }
}

/** Les paires de pièces qui se chevauchent. */
export function chevauchements(plan: Plan): [string, string][] {
  const ps = liste(plan.pieces)
  const out: [string, string][] = []
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (recouvre(boitePiece(ps[i]), boitePiece(ps[j]))) out.push([ps[i].id, ps[j].id])
  return out
}

/**
 * Les meubles d'un autre plan, copiés à droite de celui-ci en gardant leur
 * disposition : on les fait ensuite glisser dans les pièces.
 */
export function reprendreMeubles(source: Plan): Modif {
  // Douche, WC, évier : ils restent dans l'autre logement.
  const venus = liste(source.meubles).filter((m) => !FIXES.has(m.type))
  // Identifiants tirés une fois : la modification est rejouée en base, elle doit donner le même plan.
  const ids = venus.map(() => nouvelId())
  return (p) => {
    if (!venus.length) return p
    const ici = bornes(p)
    const la = venus.map(boite).reduce((a, b) => ({ x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) }))
    const dx = (ici ? ici.x2 + 100 : 0) - la.x1
    const dy = (ici ? ici.y1 : 0) - la.y1
    const meubles = { ...p.meubles }
    venus.forEach((m, i) => {
      meubles[ids[i]] = { ...m, id: ids[i], x: arrondi(m.x + dx), y: arrondi(m.y + dy) }
    })
    return { ...p, meubles }
  }
}

export const toutEffacer: Modif = () => ({})
export const effacerMeubles: Modif = (p) => ({ ...p, meubles: {} })

/** Garder les meubles tels qu'ils sont posés (id et date choisis hors de la modification, pour la rejouer à l'identique). */
export function garderDisposition(id: string, nom: string, le: string): Modif {
  return (p) => ({ ...p, dispositions: { ...(p.dispositions ?? {}), [id]: { nom, le, meubles: p.meubles ?? {} } } })
}

/** Reposer les meubles d'une disposition gardée, à la place de ceux du plan. */
export function reprendreDisposition(id: string): Modif {
  return (p) => (p.dispositions?.[id] ? { ...p, meubles: p.dispositions[id].meubles } : p)
}

export function oublierDisposition(id: string): Modif {
  return (p) => {
    const reste = { ...(p.dispositions ?? {}) }
    delete reste[id]
    return { ...p, dispositions: reste }
  }
}

/** La disposition gardée qui correspond exactement aux meubles posés, s'il y en a une. */
export function dispositionActuelle(p: Plan): string | null {
  const ici = canonMeubles(p.meubles ?? {})
  return Object.entries(p.dispositions ?? {}).find(([, d]) => canonMeubles(d.meubles) === ici)?.[0] ?? null
}

function canonMeubles(m: Record<string, Meuble>): string {
  return JSON.stringify(
    Object.keys(m)
      .sort()
      .map((k) => Object.fromEntries(Object.entries(m[k]).sort(([a], [b]) => a.localeCompare(b)))),
  )
}

export function nouveauMeuble(type: TypeMeuble, x: number, y: number, achat?: string): Meuble {
  const m = modele(type)
  return { id: nouvelId(), type, nom: m.nom, x, y, l: m.l, p: m.p, h: m.h, rot: 0, ...(achat ? { achat } : {}) }
}

/** Ce qui n'est pas un meuble à poser, même si un mot y ressemble (« tapis de bain », « housse de canapé »). */
const PAS_UN_MEUBLE = ['tapis de bain', 'salle de bain', 'housse', 'coussin', 'plaid', 'linge de lit', 'couette', 'luminaire', 'ampoule', 'lampe de chevet', 'cadre de lit']

/** Le modèle du catalogue qui correspond à un objet de la liste « Meubler ». */
export function modeleDepuisNom(nom: string): TypeMeuble | null {
  const n = nom.toLowerCase().replace(/[’']/g, '’')
  if (PAS_UN_MEUBLE.some((x) => n.includes(x)) && !/table de chevet|tables de chevet/.test(n)) return null
  // Un meuble avant la déco (« Miroir, range-chaussures » : le meuble à chaussures) ; puis le premier
  // objet nommé (« Bureau + chaise » est un bureau) ; à égalité, le plus précis (« table basse » avant « table »).
  return trouves(n)[0]?.t ?? null
}

/** Les objets du catalogue nommés dans un texte (en minuscules), du plus probable au moins probable. */
function trouves(n: string): { t: TypeMeuble; ou: number; long: number }[] {
  const r: { t: TypeMeuble; ou: number; long: number }[] = []
  for (const [t, m] of Object.entries(CATALOGUE) as [TypeMeuble, ModeleMeuble][]) {
    let mieux: { t: TypeMeuble; ou: number; long: number } | null = null
    for (const mot of m.mots ?? []) {
      const ou = n.indexOf(mot.replace(/'/g, '’'))
      if (ou >= 0 && (!mieux || ou < mieux.ou || (ou === mieux.ou && mot.length > mieux.long))) mieux = { t, ou, long: mot.length }
    }
    if (mieux) r.push(mieux)
  }
  return r.sort((a, b) => Number(!!accroche(a.t)) - Number(!!accroche(b.t)) || a.ou - b.ou || b.long - a.long)
}

/**
 * Les meubles à poser pour un objet de la liste : le principal, et ceux qui
 * l'accompagnent (« Table + 4 chaises », « Tables de chevet » : deux chevets).
 */
export function meublesDepuisNom(nom: string): TypeMeuble[] {
  const t = modeleDepuisNom(nom)
  if (!t) return []
  const n = nom.toLowerCase()
  const r: TypeMeuble[] = [t]
  if (t === 'chevet' && /chevets|tables de chevet/.test(n)) r.push('chevet')
  const chiffres = /(\d+)\s*chaises?|chaises?\s*[x×]\s*(\d+)/.exec(n)
  const combien = chiffres ? Math.min(8, Number(chiffres[1] ?? chiffres[2])) : /\bchaises?\b/.test(n) ? 1 : 0
  // « 4 chaises » : quatre ; « Table + 2 chaises » : la table et deux chaises.
  for (let i = t === 'chaise' ? 1 : 0; i < combien; i++) r.push('chaise')
  // La déco nommée avec un meuble l'accompagne : « Miroir, range-chaussures ».
  for (const x of trouves(n.replace(/[’']/g, '’'))) if (x.t !== t && accroche(x.t) && !r.includes(x.t)) r.push(x.t)
  return r
}

// --- Aimantation ----------------------------------------------------------------

export const GRILLE = 5
export const arrondi = (v: number, pas = GRILLE) => Math.round(v / pas) * pas

/** Colle une valeur à la plus proche des cibles, à moins de `seuil` cm. */
function coller(v: number, cibles: number[], seuil: number): number | null {
  let mieux: number | null = null
  for (const c of cibles) if (Math.abs(c - v) <= seuil && (mieux == null || Math.abs(c - v) < Math.abs(mieux - v))) mieux = c
  return mieux
}

/** Position d'une pièce déplacée : bords collés à ceux des autres pièces, sinon sur la grille. */
export function aimanterPiece(plan: Plan, p: Piece, x: number, y: number): { x: number; y: number } {
  const autres = liste(plan.pieces).filter((q) => q.id !== p.id)
  const xs = autres.flatMap((q) => [q.x, q.x + q.l])
  const ys = autres.flatMap((q) => [q.y, q.y + q.p])
  const gx = coller(x, xs, 20)
  const dx = coller(x + p.l, xs, 20)
  const gy = coller(y, ys, 20)
  const dy = coller(y + p.p, ys, 20)
  return {
    x: gx ?? (dx != null ? dx - p.l : arrondi(x)),
    y: gy ?? (dy != null ? dy - p.p : arrondi(y)),
  }
}

/** Position d'un meuble déplacé : contre les murs s'il en est tout près, sinon sur la grille. */
export function aimanterMeuble(plan: Plan, m: Meuble, x: number, y: number): { x: number; y: number } {
  const b = boite({ ...m, x, y })
  const demiL = (b.x2 - b.x1) / 2
  const demiP = (b.y2 - b.y1) / 2
  const xs = liste(plan.pieces).flatMap((q) => [q.x, q.x + q.l])
  const ys = liste(plan.pieces).flatMap((q) => [q.y, q.y + q.p])
  // Coller un bord à un mur, mais sans faire passer le meuble de l'autre côté : parmi les
  // possibilités, celles qui le laissent dans sa pièce, puis la plus proche.
  const ici = pieceEn(plan, x, y)?.id
  const choisir = (v: number, candidats: (number | null)[], dans: (c: number) => boolean) => {
    const cs = candidats.filter((c): c is number => c != null)
    const bons = cs.filter(dans)
    return (bons.length ? bons : cs).sort((a, c) => Math.abs(a - v) - Math.abs(c - v))[0] ?? arrondi(v)
  }
  const g = coller(b.x1, xs, 12)
  const d = coller(b.x2, xs, 12)
  const h = coller(b.y1, ys, 12)
  const bas = coller(b.y2, ys, 12)
  return {
    x: choisir(x, [g != null ? g + demiL : null, d != null ? d - demiL : null], (c) => pieceEn(plan, c, y)?.id === ici),
    y: choisir(y, [h != null ? h + demiP : null, bas != null ? bas - demiP : null], (c) => pieceEn(plan, x, c)?.id === ici),
  }
}

/** La rotation qui met le dos d'un meuble contre ce mur (0 = façade vers le bas du plan). */
export const DOS_AU_MUR: Record<Cote, Rotation> = { n: 0, e: 90, s: 180, o: 270 }

/**
 * Position (et sens) d'un meuble déplacé. Un objet accroché au mur se colle,
 * dos au mur, au mur le plus proche de sa pièce ; des rideaux se centrent sur
 * la fenêtre toute proche. Les autres meubles : `aimanterMeuble`, sens gardé.
 */
export function aimanter(plan: Plan, m: Meuble, x: number, y: number): { x: number; y: number; rot: Rotation } {
  const sorte = accroche(m.type)
  if (sorte === 'plafond') return { x: arrondi(x), y: arrondi(y), rot: m.rot }
  if (sorte !== 'mur') return { ...aimanterMeuble(plan, m, x, y), rot: m.rot }
  const pc = pieceEn(plan, x, y)
  if (!pc) return { x: arrondi(x), y: arrondi(y), rot: m.rot }
  const distances: Record<Cote, number> = { n: y - pc.y, s: pc.y + pc.p - y, o: x - pc.x, e: pc.x + pc.l - x }
  const cote = (['n', 's', 'o', 'e'] as Cote[]).sort((a, b) => distances[a] - distances[b])[0]
  const horizontal = cote === 'n' || cote === 's'
  const [debut, long] = horizontal ? [pc.x, pc.l] : [pc.y, pc.p]
  let le = horizontal ? x : y
  if (m.type === 'rideaux')
    for (const o of liste(plan.ouvertures)) {
      if (o.piece !== pc.id || o.cote !== cote || (o.type !== 'fenetre' && o.type !== 'porte_fenetre')) continue
      const l = ligneOuverture(o, pc)
      if (Math.abs((l.a + l.b) / 2 - le) < m.l / 2 + 30) le = (l.a + l.b) / 2
    }
  le = Math.min(Math.max(arrondi(le), debut + m.l / 2), debut + long - m.l / 2)
  const contre = cote === 'n' ? pc.y + m.p / 2 : cote === 's' ? pc.y + pc.p - m.p / 2 : cote === 'o' ? pc.x + m.p / 2 : pc.x + pc.l - m.p / 2
  return horizontal ? { x: le, y: contre, rot: DOS_AU_MUR[cote] } : { x: contre, y: le, rot: DOS_AU_MUR[cote] }
}

// --- Exemple ----------------------------------------------------------------------

/** Un T2 de 45 m² typique, pour essayer tout de suite. */
export function exemple(): Plan {
  const piece = (id: string, nom: string, type: TypePiece, x: number, y: number, l: number, p: number): Piece => ({ id, nom, type, x, y, l, p })
  const pieces = [
    piece('sejour', 'Séjour et cuisine', 'sejour', 0, 0, 600, 420),
    piece('chambre', 'Chambre', 'chambre', 0, 420, 330, 330),
    piece('couloir', 'Entrée', 'entree', 330, 420, 110, 330),
    piece('sdb', 'Salle de bain', 'sdb', 440, 420, 160, 210),
    piece('wc', 'WC', 'wc', 440, 630, 160, 120),
  ]
  const ouv = (id: string, type: TypeOuverture, piece: string, cote: Cote, pos: number, largeur = OUVERTURES[type].largeur): Ouverture => ({
    id,
    type,
    piece,
    cote,
    pos,
    largeur,
  })
  const ouvertures = [
    ouv('o1', 'porte_entree', 'couloir', 's', 10),
    ouv('o2', 'porte', 'couloir', 'n', 14),
    ouv('o3', 'porte', 'chambre', 'e', 20),
    ouv('o4', 'porte', 'sdb', 'o', 20, 70),
    ouv('o5', 'porte', 'wc', 'o', 25, 73),
    ouv('o6', 'porte_fenetre', 'sejour', 'n', 70),
    ouv('o7', 'fenetre', 'sejour', 'n', 400),
    ouv('o8', 'fenetre', 'chambre', 'o', 100),
    ouv('o9', 'fenetre', 'sdb', 'e', 110, 60),
  ]
  const m = (type: TypeMeuble, x: number, y: number, rot: Rotation = 0, nom?: string): Meuble => ({
    ...nouveauMeuble(type, x, y),
    id: `${type}-${x}-${y}`,
    rot,
    ...(nom ? { nom } : {}),
  })
  // Rotation : 0 = façade vers le bas, 90 = vers la gauche, 180 = vers le haut, 270 = vers la droite.
  const meubles = [
    m('meuble_tv', 20, 250, 270),
    m('canape3', 260, 250, 90),
    m('table_basse', 145, 250, 90),
    m('tapis', 150, 250),
    m('frigo', 567, 110, 90),
    m('plan_travail', 570, 200, 90),
    m('evier', 570, 320, 90),
    m('table4', 420, 280, 90),
    m('chaise', 375, 255, 270),
    m('chaise', 375, 305, 270),
    m('chaise', 465, 255, 90),
    m('chaise', 465, 305, 90),
    m('armoire', 175, 450),
    m('lit160', 175, 645, 180),
    m('chevet', 70, 727, 180),
    m('chevet', 280, 727, 180),
    m('douche', 555, 465),
    m('lavabo', 555, 607, 180),
    m('lave_linge', 490, 595, 270),
    m('wc', 567, 690, 270),
    // Sous les fenêtres du séjour et de la chambre.
    m('radiateur', 460, 5),
    m('radiateur', 5, 580, 270),
  ]
  return {
    hauteur: HAUTEUR,
    pieces: Object.fromEntries(pieces.map((x) => [x.id, x])),
    ouvertures: Object.fromEntries(ouvertures.map((x) => [x.id, x])),
    meubles: Object.fromEntries(meubles.map((x) => [x.id, x])),
  }
}
