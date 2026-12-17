// Une première esquisse du logement d'après l'annonce : surface, nombre de
// pièces, balcon, cuisine. Les pièces sont réparties comme dans beaucoup
// d'appartements (séjour côté façade, chambres et salle de bain derrière,
// reliées par l'entrée) : les dimensions sont inventées, à corriger avec le
// plan de l'annonce ou les mesures prises en visite. Mais on peut déjà y
// poser la liste « Meubler » et voir en 3D ce qui tient.

import { trouverPlace } from './placement'
import { boite, HAUTEUR, liste, nouveauMeuble, OUVERTURES, pieceEn, recouvre, type Cote, type Ouverture, type Piece, type Plan, type Rotation, type TypeMeuble, type TypeOuverture, type TypePiece } from './plan'
import type { Annonce } from './types'

export interface Gabarit {
  /** Surface habitable, en m². */
  surface: number
  /** Pièces principales : séjour et chambres (un T2 en a 2). */
  pieces: number
  cuisineSeparee: boolean
  balcon: boolean
  wcSepare: boolean
  /** Faux s'il est écrit « chauffage au sol » : rien sous les fenêtres. */
  radiateurs: boolean
  /** Cuisine « nue » : l'évier seulement. */
  cuisineNue: boolean
  /** La chambre mesurée en visite (cm), pour un T2 : elle est dessinée à ces mesures. */
  chambre?: { a: number; b: number } | null
}

/**
 * Deux longueurs notées en visite : « 3,2 × 3,8 », « 3.20 x 3.80 m »,
 * « 320 × 380 », « 3m20 sur 3m80 ». En centimètres, ou null.
 */
export function lireMesure(texte: string | null | undefined): { a: number; b: number } | null {
  if (!texte) return null
  const nombres = [...texte.replace(/(\d)\s*m\s*(\d{2})\b/gi, '$1.$2').matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')))
  if (nombres.length < 2) return null
  const cm = nombres.slice(0, 2).map((v) => Math.round(v < 20 ? v * 100 : v))
  return cm.every((v) => v >= 150 && v <= 800) ? { a: cm[0], b: cm[1] } : null
}

/** Une surface habituelle pour un nombre de pièces, quand l'annonce n'en donne pas. */
const SURFACE_TYPE = [28, 28, 45, 63, 80, 95, 110]

export function gabaritDe(a: Pick<Annonce, 'surface' | 'pieces' | 'balcon' | 'cuisine' | 'chauffage'> & { checklist?: Annonce['checklist'] | null }): Gabarit {
  const s = a.surface && a.surface > 0 ? a.surface : null
  const pieces =
    a.pieces && a.pieces > 0 ? Math.min(6, Math.round(a.pieces)) : s ? (s < 32 ? 1 : s < 52 ? 2 : s < 72 ? 3 : s < 90 ? 4 : 5) : 2
  const surface = Math.round(Math.min(200, Math.max(12, s ?? SURFACE_TYPE[pieces])))
  const chambre = typeof a.checklist?.m_chambre === 'string' ? lireMesure(a.checklist.m_chambre) : null
  return {
    surface,
    pieces,
    cuisineSeparee: false,
    balcon: !!a.balcon,
    wcSepare: pieces >= 2 && surface >= 35,
    radiateurs: !/\bsol\b|plancher/i.test(a.chauffage ?? ''),
    cuisineNue: a.cuisine === 'nue',
    ...(chambre && pieces === 2 ? { chambre } : {}),
  }
}

/** « Studio », « T2 »… */
export const nomType = (pieces: number) => (pieces <= 1 ? 'Studio' : `T${pieces}`)

const arrondi = (v: number) => Math.round(v / 10) * 10
const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Largeur des pièces de devant et profondeur du séjour, pour tomber sur la surface. */
function profondeur(surface: number, largeur: number, derriere: number) {
  return arrondi((surface - largeur * derriere) / largeur)
}

export function esquisser(g: Gabarit): Plan {
  const S = g.surface * 1e4
  const n = Math.max(0, g.pieces - 1)
  const pieces: Piece[] = []
  const ouvertures: Ouverture[] = []
  const piece = (id: string, nom: string, type: TypePiece, x: number, y: number, l: number, p: number): Piece => {
    const pc = { id, nom, type, x, y, l, p }
    pieces.push(pc)
    return pc
  }
  const ouvrir = (type: TypeOuverture, pc: Piece, cote: Cote, pos: number, largeur = OUVERTURES[type].largeur) => {
    ouvertures.push({ id: `o${ouvertures.length + 1}`, type, piece: pc.id, cote, pos: Math.round(pos), largeur })
  }
  const auMilieu = (type: TypeOuverture, pc: Piece, cote: Cote, largeur = OUVERTURES[type].largeur) =>
    ouvrir(type, pc, cote, ((cote === 'n' || cote === 's' ? pc.l : pc.p) - largeur) / 2, largeur)

  // L'arrière (chambres, entrée, salle de bain) d'abord : le séjour, devant, prend le reste.
  let W: number
  let Ds: number
  let arriere: (Ds: number) => { entree: Piece; sdb: Piece; wc?: Piece; chambres: Piece[]; porteSejour: { cote: Cote; pos: number; type?: TypeOuverture; largeur?: number } }
  if (n === 0) {
    // Studio : la pièce de vie sur toute la profondeur, la salle d'eau et l'entrée à côté.
    const D = borne(arrondi(330 + g.surface * 3), 360, 460)
    const colonne = 170
    W = Math.max(280, arrondi((S - colonne * D) / D))
    Ds = D
    arriere = () => {
      const sdb = piece('sdb', 'Salle d’eau', 'sdb', W, 0, colonne, 230)
      const entree = piece('entree', 'Entrée', 'entree', W, 230, colonne, D - 230)
      ouvrir('porte_entree', entree, 's', 40)
      ouvrir('porte', sdb, 's', 20, 70)
      return { entree, sdb, chambres: [], porteSejour: { cote: 'o', pos: 20, type: 'passage' as const, largeur: 90 } }
    }
  } else if (n === 1) {
    // Comme le T2 d'exemple : chambre, couloir, salle de bain et WC côte à côte.
    let Db = g.wcSepare ? 330 : 300
    let lc = borne(arrondi((borne(9 + g.surface * 0.06, 9, 14) * 1e4) / Db), 270, 450)
    const reste = 110 + 160
    if (g.chambre) {
      // Mesurée en visite : la longueur la plus proche de la profondeur habituelle va en profondeur.
      const { a, b } = g.chambre
      const [profond, large] = Math.abs(a - Db) <= Math.abs(b - Db) ? [a, b] : [b, a]
      Db = borne(profond, g.wcSepare ? 280 : 240, 500)
      lc = borne(large, 200, 600)
    } else {
      while (profondeur(S, lc + reste, Db) < 320 && lc > 260) lc -= 10
      while (profondeur(S, lc + reste, Db) > 520 && lc < 450) lc += 10
    }
    W = lc + reste
    Ds = Math.max(250, profondeur(S, W, Db))
    arriere = (y) => {
      const chambre = piece('chambre1', 'Chambre', 'chambre', 0, y, lc, Db)
      const entree = piece('entree', 'Entrée', 'entree', lc, y, 110, Db)
      const sdb = piece('sdb', 'Salle de bain', 'sdb', lc + 110, y, 160, g.wcSepare ? Db - 120 : Db)
      const wc = g.wcSepare ? piece('wc', 'WC', 'wc', lc + 110, y + Db - 120, 160, 120) : undefined
      ouvrir('porte_entree', entree, 's', 10)
      ouvrir('porte', chambre, 'e', 20)
      ouvrir('porte', sdb, 'o', 20, 70)
      if (wc) ouvrir('porte', wc, 'o', 25, 73)
      auMilieu('fenetre', chambre, 's')
      auMilieu('fenetre', sdb, 'e', 60)
      return { entree, sdb, wc, chambres: [chambre], porteSejour: { cote: 'n', pos: 14 } }
    }
  } else {
    // La grande chambre au bout ; un couloir dessert les autres, la salle de bain et le WC.
    const couloir = 110
    const Dr = 300
    const Db = couloir + Dr
    const eau = 180 + (g.wcSepare ? 100 : 0)
    let l1 = borne(arrondi((borne(10 + g.surface * 0.03, 10, 14) * 1e4) / Db), 250, 400)
    let li = borne(arrondi((borne(9 + g.surface * 0.02, 9, 12) * 1e4) / Dr), 270, 400)
    const largeur = () => l1 + (n - 1) * li + eau
    for (let i = 0; profondeur(S, largeur(), Db) < 320 && (l1 > 250 || li > 270); i++) {
      if (i % 2 && l1 > 250) l1 -= 10
      else if (li > 270) li -= 10
      else l1 -= 10
    }
    while (profondeur(S, largeur(), Db) > 520 && li < 400) li += 10
    W = largeur()
    Ds = Math.max(250, profondeur(S, W, Db))
    arriere = (y) => {
      const ch1 = piece('chambre1', 'Chambre 1', 'chambre', 0, y, l1, Db)
      const entree = piece('entree', 'Entrée et couloir', 'entree', l1, y, W - l1, couloir)
      const chambres = [ch1]
      let x = l1
      for (let i = 2; i <= n; i++, x += li) chambres.push(piece(`chambre${i}`, `Chambre ${i}`, 'chambre', x, y + couloir, li, Dr))
      const sdb = piece('sdb', 'Salle de bain', 'sdb', x, y + couloir, 180, Dr)
      const wc = g.wcSepare ? piece('wc', 'WC', 'wc', x + 180, y + couloir, 100, 150) : undefined
      const cellier = g.wcSepare ? piece('cellier', 'Cellier', 'autre', x + 180, y + couloir + 150, 100, Dr - 150) : undefined
      ouvrir('porte_entree', entree, 'e', 10)
      ouvrir('porte', ch1, 'e', 14)
      for (const c of chambres.slice(1)) ouvrir('porte', c, 'n', 20)
      ouvrir('porte', sdb, 'n', 20, 70)
      if (wc) ouvrir('porte', wc, 'n', 14, 73)
      if (cellier) ouvrir('porte', cellier, 'o', 30, 73)
      for (const c of chambres) auMilieu('fenetre', c, 's')
      auMilieu('fenetre', sdb, 's', 60)
      return { entree, sdb, wc, chambres, porteSejour: { cote: 'n', pos: W - l1 - 200 } }
    }
  }

  // Devant : le séjour (et la cuisine, si elle est à part), côté façade.
  const ki = g.cuisineSeparee ? borne(arrondi(75000 / Ds), 200, 330) : 0
  const lk = n === 1 ? Math.min(ki, W - 270 - 10) : ki
  const kw = g.cuisineSeparee ? Math.min(lk, W - 250) : 0
  const cuisine = kw ? piece('cuisine', 'Cuisine', 'cuisine', 0, 0, kw, Ds) : undefined
  const sejour = piece('sejour', n === 0 ? (cuisine ? 'Pièce de vie' : 'Pièce de vie et coin cuisine') : cuisine ? 'Séjour' : 'Séjour et cuisine', 'sejour', kw, 0, W - kw, Ds)
  const { entree, sdb, wc, chambres, porteSejour } = arriere(Ds)
  // Dans un studio, l'entrée donne sur la pièce sans porte.
  ouvrir(porteSejour.type ?? 'porte', entree, porteSejour.cote, porteSejour.pos, porteSejour.largeur)
  if (cuisine) {
    ouvrir('porte', cuisine, 'e', Ds - 110)
    auMilieu('fenetre', cuisine, 'n', 100)
  }
  const nb = sejour.l >= 800 ? 3 : sejour.l >= 450 ? 2 : 1
  const balcon = g.balcon ? Math.min(sejour.l - 40, 450) : 0
  const debutBalcon = (sejour.l - balcon) / 2
  for (let i = 0; i < nb; i++) {
    let c = (sejour.l * (i + 0.5)) / nb
    const pf = OUVERTURES.porte_fenetre.largeur
    // Une fenêtre qui donne sur le balcon devient porte-fenêtre, ramenée au besoin juste devant lui.
    const surBalcon = balcon >= pf && c >= debutBalcon && c <= debutBalcon + balcon
    if (surBalcon) c = borne(c, debutBalcon + pf / 2, debutBalcon + balcon - pf / 2)
    const type: TypeOuverture = surBalcon ? 'porte_fenetre' : 'fenetre'
    ouvrir(type, sejour, 'n', c - OUVERTURES[type].largeur / 2)
  }
  if (balcon) piece('balcon', 'Balcon', 'balcon', sejour.x + debutBalcon, -150, balcon, 150)

  // Ce qui est déjà là : cuisine, salle de bain, WC, radiateurs.
  let plan: Plan = {
    hauteur: HAUTEUR,
    esquisse: true,
    pieces: Object.fromEntries(pieces.map((p) => [p.id, p])),
    ouvertures: Object.fromEntries(ouvertures.map((o) => [o.id, o])),
    meubles: {},
  }
  let k = 0
  const poser = (type: TypeMeuble, pc: Piece) => {
    const m = { ...nouveauMeuble(type, 0, 0), id: `${type}-${++k}` }
    const p = trouverPlace(plan, m, [pc.type], pc.id)
    if (!p || pieceEn(plan, p.x, p.y)?.id !== pc.id) return
    plan = { ...plan, meubles: { ...plan.meubles, [m.id]: { ...m, ...p } } }
  }
  if (cuisine) {
    if (!g.cuisineNue) poser('plan_travail', cuisine)
    poser('evier', cuisine)
  } else {
    // Coin cuisine contre le mur de droite, du côté de la salle de bain : l'eau arrive là.
    const types: TypeMeuble[] = g.cuisineNue ? ['evier'] : ['evier', 'plan_travail']
    types.forEach((type, i) => {
      const y = n === 0 ? 60 + 120 * (types.length - 1 - i) : Ds - 60 - 120 * i
      const m = { ...nouveauMeuble(type, sejour.x + sejour.l - 30, y), id: `${type}-${++k}`, rot: 90 as const }
      plan = { ...plan, meubles: { ...plan.meubles, [m.id]: m } }
    })
  }
  poser('douche', sdb)
  poser('lavabo', sdb)
  poser('wc', wc ?? sdb)
  if (g.radiateurs) {
    // Contre un mur, centré à `milieu` le long de ce mur : sous une fenêtre, ou à côté d'une
    // porte-fenêtre ; jamais devant une porte, ni sur un autre meuble.
    const radiateur = (pc: Piece, cote: Cote, milieu: number) => {
      const long = cote === 'n' || cote === 's' ? pc.l : pc.p
      if (milieu < 50 || milieu > long - 50) return false
      if (ouvertures.some((o) => o.piece === pc.id && o.cote === cote && o.type !== 'fenetre' && o.pos < milieu + 50 && o.pos + o.largeur > milieu - 50)) return false
      const [x, y, rot]: [number, number, Rotation] =
        cote === 'n' ? [pc.x + milieu, pc.y + 5, 0] : cote === 's' ? [pc.x + milieu, pc.y + pc.p - 5, 180] : cote === 'o' ? [pc.x + 5, pc.y + milieu, 270] : [pc.x + pc.l - 5, pc.y + milieu, 90]
      const m = { ...nouveauMeuble('radiateur', x, y), id: `radiateur-${k + 1}`, rot }
      if (liste(plan.meubles).some((autre) => recouvre(boite(autre), boite(m)))) return false
      k++
      plan = { ...plan, meubles: { ...plan.meubles, [m.id]: m } }
      return true
    }
    const pres = (pc: Piece, o: Ouverture | undefined) =>
      !!o &&
      (o.type === 'fenetre'
        ? radiateur(pc, o.cote, o.pos + o.largeur / 2)
        : radiateur(pc, o.cote, o.pos - 70) || radiateur(pc, o.cote, o.pos + o.largeur + 70))
    const fenetre = (pc: Piece) => ouvertures.find((o) => o.piece === pc.id && o.type === 'fenetre')
    for (const o of ouvertures.filter((x) => x.piece === sejour.id && x.cote === 'n')) if (!pres(sejour, o)) poser('radiateur', sejour)
    for (const c of chambres) if (!pres(c, fenetre(c))) poser('radiateur', c)
    if (cuisine && !pres(cuisine, fenetre(cuisine))) poser('radiateur', cuisine)
  }
  return plan
}
