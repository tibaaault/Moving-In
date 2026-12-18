// Trouver une place à un meuble : contre un mur, hors du battant des portes,
// sans masquer de fenêtre ni gêner les autres meubles, avec quelques
// habitudes (chevets de part et d'autre du lit, télé face au canapé,
// chaises autour de la table, électroménager à côté de la cuisine).

import {
  accroche,
  boite,
  DOS_AU_MUR,
  boitePiece,
  bornes,
  pieceEn,
  piecesPermises,
  emprises,
  liste,
  ligneOuverture,
  longueurMur,
  modele,
  OUVERTURES,
  recouvre,
  zonePorte,
  type Boite,
  type Cote,
  type Meuble,
  type Piece,
  type Plan,
  type Rotation,
  type TypeMeuble,
  type TypePiece,
} from './plan'

export type Pose = Pick<Meuble, 'x' | 'y' | 'rot'>

/** Ce qui se met devant un autre meuble sans le gêner : on s'y assoit, on y pose un verre, on marche dessus. */
const LEGERS = new Set<string>(['chaise', 'table_basse', 'pouf', 'tapis', 'tapis_rond', 'lampadaire', 'plante', 'plante_petite', 'chevet'])
const CANAPES = new Set<string>(['canape3', 'canape2', 'canape_angle'])
const LITS = new Set<string>(['lit160', 'lit140', 'lit90'])
const TABLES = new Set<string>(['table4', 'table6', 'table_ronde'])
const CUISINE = new Set<string>(['plan_travail', 'evier', 'cuisiniere', 'frigo', 'lave_vaisselle', 'lave_linge', 'seche_linge'])

/** La place à laisser devant le meuble (cm) : ouvrir l'armoire, s'asseoir, cuisiner, se coucher. */
function degagement(type: string): number {
  if (CUISINE.has(type)) return 80
  // Que la chaleur circule.
  if (type === 'radiateur') return 25
  if (CANAPES.has(type) || type === 'fauteuil' || type === 'bureau') return 70
  if (['armoire', 'dressing', 'commode', 'buffet', 'bibliotheque', 'chaussures', 'console'].includes(type)) return 60
  if (LITS.has(type)) return 50
  if (LEGERS.has(type) || TABLES.has(type)) return 0
  return 40
}

/** Ce que les autres meubles doivent laisser libre devant celui-ci : devant le canapé, de quoi voir la télé. */
const reserve = (type: string) => (CANAPES.has(type) ? 180 : degagement(type))

/** Ceux que la vérification ne compte pas dans les passages (on s'assoit, on pose). */
const ASSIS = new Set<string>(['chaise', 'table_basse', 'chevet', 'pouf', 'lampadaire', 'plante', 'plante_petite'])

/** Écart libre entre deux boîtes qui se font face (null si elles ne se font pas face). */
function ecartFace(a: Boite, b: Boite): number | null {
  const recX = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)
  const recY = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)
  if (recX > 20 && recY <= 0) return -recY
  if (recY > 20 && recX <= 0) return -recX
  return null
}

/** La bande devant la façade d'un meuble. */
function devant(b: Boite, rot: Rotation, prof: number): Boite {
  if (rot === 0) return { x1: b.x1, x2: b.x2, y1: b.y2, y2: b.y2 + prof }
  if (rot === 180) return { x1: b.x1, x2: b.x2, y1: b.y1 - prof, y2: b.y1 }
  if (rot === 90) return { x1: b.x1 - prof, x2: b.x1, y1: b.y1, y2: b.y2 }
  return { x1: b.x2, x2: b.x2 + prof, y1: b.y1, y2: b.y2 }
}

const dedans = (b: Boite, pb: Boite) => b.x1 >= pb.x1 - 0.5 && b.x2 <= pb.x2 + 0.5 && b.y1 >= pb.y1 - 0.5 && b.y2 <= pb.y2 + 0.5

/** Écart entre deux boîtes (0 si elles se touchent ou se chevauchent). */
function ecart(a: Boite, b: Boite): number {
  const dx = Math.max(0, a.x1 - b.x2, b.x1 - a.x2)
  const dy = Math.max(0, a.y1 - b.y2, b.y1 - a.y2)
  return Math.hypot(dx, dy)
}

const centre = (b: Boite) => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 })
const demi = (v: number) => Math.round(v * 2) / 2

/** Ce qu'il faut savoir du plan pour juger une place. */
interface Contexte {
  plan: Plan
  meubles: Meuble[]
  /** Emprises des meubles posés (sauf tapis). */
  obstacles: { m: Meuble; b: Boite }[]
  /** Devant les meubles posés : la place pour les utiliser. */
  devants: Boite[]
  /** Battant des portes et passage de part et d'autre des portes et passages. */
  portes: Boite[]
  /** Bande devant les fenêtres, à laisser aux meubles bas. */
  fenetres: Boite[]
  lits: Boite[]
}

function contexte(plan: Plan, sauf?: string): Contexte {
  const meubles = liste(plan.meubles).filter((m) => m.id !== sauf)
  const pleins = meubles.filter((m) => !modele(m.type).plat && !accroche(m.type))
  const portes: Boite[] = []
  const fenetres: Boite[] = []
  for (const o of liste(plan.ouvertures)) {
    const p = plan.pieces?.[o.piece]
    if (!p) continue
    const l = ligneOuverture(o, p)
    const bande = (d: number): Boite => (l.o === 'h' ? { x1: l.a, y1: l.c - d, x2: l.b, y2: l.c + d } : { x1: l.c - d, y1: l.a, x2: l.c + d, y2: l.b })
    if (o.type === 'fenetre') fenetres.push(bande(30))
    else portes.push(bande(60))
    const z = zonePorte(o, p)
    if (z) portes.push(z)
  }
  return {
    plan,
    meubles,
    obstacles: pleins.flatMap((m) => emprises(m).map((b) => ({ m, b }))),
    devants: pleins.filter((m) => !LEGERS.has(m.type)).map((m) => devant(boite(m), m.rot, reserve(m.type))),
    // De chaque côté d'un lit pour deux, de quoi se lever (seuls les chevets y ont leur place).
    lits: pleins.filter((m) => m.type === 'lit160' || m.type === 'lit140').flatMap((m) => cotesDuLit(m)),
    portes,
    fenetres,
  }
}

/** La place convient-elle : dans la pièce, sans rien heurter ni gêner ? */
function convient(ctx: Contexte, m: Meuble, pb: Boite, permis: (autre: Meuble) => boolean = () => false): boolean {
  const es = emprises(m)
  if (!es.every((e) => dedans(e, pb))) return false
  if (modele(m.type).plat) return true
  for (const e of es) {
    if (ctx.obstacles.some((o) => !permis(o.m) && recouvre(e, o.b))) return false
    if (ctx.portes.some((z) => recouvre(e, z))) return false
    if (m.h > OUVERTURES.fenetre.bas + 10 && ctx.fenetres.some((z) => recouvre(e, z))) return false
    if (!LEGERS.has(m.type) && ctx.devants.some((z) => recouvre(e, z))) return false
    if (m.type !== 'chevet' && ctx.lits.some((z) => recouvre(e, z))) return false
  }
  const prof = degagement(m.type)
  if (prof > 0) {
    const d = devant(boite(m), m.rot, prof)
    // On doit pouvoir s'en servir : la place devant reste dans la pièce et libre de gros meubles.
    if (!dedans(d, pb)) return false
    if (ctx.obstacles.some((o) => !LEGERS.has(o.m.type) && recouvre(d, o.b))) return false
  }
  return true
}

/** Les poses dos à un mur de la pièce, tous les 5 cm. */
function contreLesMurs(pc: Piece, m: Meuble, cotes: Cote[] = ['n', 'e', 's', 'o']): (Pose & { cote: Cote; t: number })[] {
  const r: (Pose & { cote: Cote; t: number })[] = []
  for (const cote of cotes) {
    const rot = DOS_AU_MUR[cote]
    const b = boite({ ...m, x: 0, y: 0, rot })
    const w = b.x2 - b.x1
    const h = b.y2 - b.y1
    const horizontal = cote === 'n' || cote === 's'
    const long = horizontal ? w : h
    const mur = longueurMur(pc, cote)
    if (long > mur + 0.5) continue
    const debuts: number[] = []
    for (let t = 0; t <= mur - long; t += 5) debuts.push(t)
    if (debuts[debuts.length - 1] !== mur - long) debuts.push(mur - long)
    for (const t of debuts) {
      const x = horizontal ? pc.x + t + w / 2 : cote === 'o' ? pc.x + w / 2 : pc.x + pc.l - w / 2
      const y = horizontal ? (cote === 'n' ? pc.y + h / 2 : pc.y + pc.p - h / 2) : pc.y + t + h / 2
      r.push({ x: demi(x), y: demi(y), rot, cote, t: t + long / 2 })
    }
  }
  return r
}

/** Les poses au milieu de la pièce, tous les 10 cm, dans les deux sens. */
function auMilieu(pc: Piece, m: Meuble): Pose[] {
  const r: Pose[] = []
  for (const rot of [0, 90] as Rotation[]) {
    const b = boite({ ...m, x: 0, y: 0, rot })
    const w = b.x2 - b.x1
    const h = b.y2 - b.y1
    for (let x = pc.x + w / 2; x <= pc.x + pc.l - w / 2 + 0.5; x += 10)
      for (let y = pc.y + h / 2; y <= pc.y + pc.p - h / 2 + 0.5; y += 10) r.push({ x: demi(x), y: demi(y), rot })
  }
  return r
}

/** Distance au coin de la pièce le plus proche. */
function auCoin(b: Boite, pb: Boite): number {
  return Math.min(
    ...[
      [pb.x1, pb.y1],
      [pb.x2, pb.y1],
      [pb.x1, pb.y2],
      [pb.x2, pb.y2],
    ].map(([x, y]) => ecart(b, { x1: x, y1: y, x2: x, y2: y })),
  )
}

/** Autour d'une table, la place libre de chaque côté (55 cm pour s'asseoir). */
function cotesLibres(ctx: Contexte, b: Boite, pb: Boite, sauf: Set<string>): number {
  const d = 55
  const zones: Boite[] = [
    { ...b, y1: b.y1 - d, y2: b.y1 },
    { ...b, y1: b.y2, y2: b.y2 + d },
    { ...b, x1: b.x1 - d, x2: b.x1 },
    { ...b, x1: b.x2, x2: b.x2 + d },
  ]
  return zones.filter((z) => dedans(z, pb) && !ctx.obstacles.some((o) => !sauf.has(o.m.type) && recouvre(z, o.b)) && !ctx.portes.some((p) => recouvre(z, p)))
    .length
}

/** Les bandes de 50 cm le long des côtés longs d'un lit. */
function cotesDuLit(m: Meuble): Boite[] {
  const b = boite(m)
  return m.rot === 90 || m.rot === 270
    ? [{ ...b, y2: b.y1, y1: b.y1 - 50 }, { ...b, y1: b.y2, y2: b.y2 + 50 }]
    : [{ ...b, x2: b.x1, x1: b.x1 - 50 }, { ...b, x1: b.x2, x2: b.x2 + 50 }]
}

/** Les côtés longs d'un lit où l'on passe (50 cm). */
function bordsDeLit(ctx: Contexte, m: Meuble, pb: Boite): number {
  return cotesDuLit(m).filter((c) => dedans(c, pb) && !ctx.obstacles.some((o) => o.m.type !== 'chevet' && recouvre(c, o.b))).length
}

/** Combien de passages trop étroits (entre 2 et 60 cm) ce meuble créerait avec ses voisins de pièce. */
function serre(ctx: Contexte, m: Meuble, pb: Boite): number {
  if (ASSIS.has(m.type) || modele(m.type).plat) return 0
  const es = emprises(m)
  let n = 0
  for (const o of ctx.obstacles) {
    if (ASSIS.has(o.m.type)) continue
    const c = centre(o.b)
    if (c.x < pb.x1 || c.x > pb.x2 || c.y < pb.y1 || c.y > pb.y2) continue
    if (es.some((e) => {
      const g = ecartFace(e, o.b)
      return g != null && g > 2 && g < 60
    }))
      n++
  }
  return n
}

/** De part et d'autre de la tête du lit, la place d'un chevet (45 × 35 cm) hors des portes. */
function placesDeChevet(ctx: Contexte, lit: Meuble, pb: Boite): number {
  const b = boite(lit)
  const [l, p] = [45, 35]
  const places: Boite[] =
    lit.rot === 0
      ? [{ x1: b.x1 - l, x2: b.x1, y1: b.y1, y2: b.y1 + p }, { x1: b.x2, x2: b.x2 + l, y1: b.y1, y2: b.y1 + p }]
      : lit.rot === 180
        ? [{ x1: b.x1 - l, x2: b.x1, y1: b.y2 - p, y2: b.y2 }, { x1: b.x2, x2: b.x2 + l, y1: b.y2 - p, y2: b.y2 }]
        : lit.rot === 90
          ? [{ x1: b.x2 - p, x2: b.x2, y1: b.y1 - l, y2: b.y1 }, { x1: b.x2 - p, x2: b.x2, y1: b.y2, y2: b.y2 + l }]
          : [{ x1: b.x1, x2: b.x1 + p, y1: b.y1 - l, y2: b.y1 }, { x1: b.x1, x2: b.x1 + p, y1: b.y2, y2: b.y2 + l }]
  return places.filter((z) => dedans(z, pb) && !ctx.portes.some((d) => recouvre(z, d)) && !ctx.obstacles.some((o) => o.m.type !== 'chevet' && recouvre(z, o.b))).length
}

/** Le meilleur candidat (score le plus bas) parmi ceux qui conviennent. */
function meilleur<T extends Pose>(ctx: Contexte, m: Meuble, pb: Boite, poses: T[], score: (p: T, b: Boite) => number, permis?: (a: Meuble) => boolean): T | null {
  let choix: T | null = null
  let mieux = Infinity
  for (const p of poses) {
    const essai = { ...m, ...p }
    if (!convient(ctx, essai, pb, permis)) continue
    const s = score(p, boite(essai)) + 400 * serre(ctx, essai, pb)
    if (s < mieux - 1e-9) {
      mieux = s
      choix = p
    }
  }
  return choix
}

/** Une place de chaise autour d'une table (ou d'un bureau) : façade vers la table, à moitié glissée dessous. */
function autourDeLaTable(ctx: Contexte, m: Meuble, table: Meuble): Pose | null {
  const pc = pieceEn(ctx.plan, table.x, table.y)
  if (!pc) return null
  const pb = boitePiece(pc)
  const bt = boite(table)
  const w = bt.x2 - bt.x1
  const h = bt.y2 - bt.y1
  const poses: Pose[] = []
  // Façade de la chaise vers la table ; à moitié glissée dessous.
  const long = (cote: 'h' | 'v', n: number) => {
    const lg = cote === 'h' ? w : h
    return Array.from({ length: n }, (_, i) => (cote === 'h' ? bt.x1 : bt.y1) + (lg * (i + 0.5)) / n)
  }
  const nx = Math.max(1, Math.floor(w / 55))
  const ny = Math.max(1, Math.floor(h / 55))
  const [grand, petit] = w >= h ? (['h', 'v'] as const) : (['v', 'h'] as const)
  for (const cote of [grand, petit]) {
    const n = cote === 'h' ? nx : ny
    for (const t of long(cote, cote === grand ? n : 1)) {
      if (cote === 'h') {
        poses.push({ x: demi(t), y: demi(bt.y1 - m.p / 2 + 20), rot: 0 })
        poses.push({ x: demi(t), y: demi(bt.y2 + m.p / 2 - 20), rot: 180 })
      } else {
        poses.push({ x: demi(bt.x1 - m.p / 2 + 20), y: demi(t), rot: 270 })
        poses.push({ x: demi(bt.x2 + m.p / 2 - 20), y: demi(t), rot: 90 })
      }
    }
  }
  const p = poses.find((q) => convient(ctx, { ...m, ...q }, pb, (a) => a.id === table.id))
  return p ?? null
}

/**
 * La déco accrochée : rideaux devant une fenêtre, suspension au-dessus de la
 * table (sinon au milieu), cadres et miroir au mur, au-dessus des meubles bas,
 * ni devant une porte ou une fenêtre, ni sur un autre objet accroché.
 */
function deco(ctx: Contexte, m: Meuble, pc: Piece): Pose | null {
  const pb = boitePiece(pc)
  const ici = ctx.meubles.filter((x) => {
    const c = centre(boite(x))
    return c.x >= pb.x1 && c.x <= pb.x2 && c.y >= pb.y1 && c.y <= pb.y2
  })
  const memes = ctx.meubles.filter((x) => x.type === m.type)
  if (m.type === 'suspension') {
    const table = ici.find((x) => TABLES.has(x.type))
    const c = table ? { x: table.x, y: table.y } : centre(pb)
    if (memes.some((x) => Math.hypot(x.x - c.x, x.y - c.y) < 80)) return null
    return { x: demi(c.x), y: demi(c.y), rot: 0 }
  }
  if (m.type === 'rideaux') {
    for (const o of liste(ctx.plan.ouvertures)) {
      if (o.piece !== pc.id || (o.type !== 'fenetre' && o.type !== 'porte_fenetre')) continue
      const l = ligneOuverture(o, pc)
      const milieu = (l.a + l.b) / 2 - (o.cote === 'n' || o.cote === 's' ? pc.x : pc.y)
      const p = contreLesMurs(pc, m, [o.cote]).sort((a, b) => Math.abs(a.t - milieu) - Math.abs(b.t - milieu))[0]
      if (p && !memes.some((x) => Math.hypot(x.x - p.x, x.y - p.y) < 60)) return { x: p.x, y: p.y, rot: p.rot }
    }
    return null
  }
  const bas = modele(m.type).bas ?? 0
  const accroches = ctx.meubles.filter((x) => accroche(x.type) === 'mur').flatMap(emprises)
  const libre = (b: Boite) =>
    dedans(b, pb) &&
    !ctx.portes.some((z) => recouvre(b, z)) &&
    !ctx.fenetres.some((z) => recouvre(b, z)) &&
    !ctx.obstacles.some((o) => o.m.h > bas && recouvre(b, o.b)) &&
    !accroches.some((a) => recouvre(b, a))
  // Au-dessus du canapé ou de la tête de lit pour les cadres, du bureau pour l'étagère, à côté du lit pour l'applique.
  const reperes = (m.type === 'cadre' || m.type === 'cadres'
    ? ici.filter((x) => CANAPES.has(x.type) || LITS.has(x.type) || x.type === 'buffet')
    : m.type === 'etagere_murale'
      ? ici.filter((x) => x.type === 'bureau' || x.type === 'meuble_tv')
      : m.type === 'applique'
        ? ici.filter((x) => x.type === 'chevet')
        : []
  ).map(boite)
  let choix: Pose | null = null
  let mieux = Infinity
  for (const p of contreLesMurs(pc, m)) {
    const b = boite({ ...m, ...p })
    if (!libre(b)) continue
    const mur = longueurMur(pc, p.cote)
    const s = reperes.length ? Math.min(...reperes.map((r) => ecart(b, r) * 3 + Math.hypot(centre(b).x - centre(r).x, centre(b).y - centre(r).y))) : Math.abs(p.t - mur / 2) - 0.3 * mur
    if (s < mieux - 1e-9) {
      mieux = s
      choix = { x: p.x, y: p.y, rot: p.rot }
    }
  }
  return choix
}

/** Une place pour ce meuble dans cette pièce, ou null. */
function dansLaPiece(ctx: Contexte, m: Meuble, pc: Piece): Pose | null {
  if (accroche(m.type)) return deco(ctx, m, pc)
  const pb = boitePiece(pc)
  const ici = ctx.meubles.filter((x) => {
    const c = centre(boite(x))
    return c.x >= pb.x1 && c.x <= pb.x2 && c.y >= pb.y1 && c.y <= pb.y2
  })
  const de = (types: Set<string>) => ici.filter((x) => types.has(x.type))
  const canape = de(CANAPES)[0]
  const lit = de(LITS)[0]
  const cuisine = de(CUISINE).map(boite)
  const milieuMur = (p: { cote: Cote; t: number }) => Math.abs(p.t - longueurMur(pc, p.cote) / 2) - 0.3 * longueurMur(pc, p.cote)
  const murs = contreLesMurs(pc, m)
  const type = m.type as TypeMeuble

  if (LITS.has(type))
    return meilleur(ctx, m, pb, murs, (p) => {
      const n = bordsDeLit(ctx, { ...m, ...p }, pb)
      const chevets = type === 'lit90' ? 0 : 2 - placesDeChevet(ctx, { ...m, ...p }, pb)
      return (type === 'lit90' ? (n ? 0 : 1000) : n === 2 ? 0 : n === 1 ? 300 : 1000) + 150 * chevets + milieuMur(p)
    })

  if (type === 'chevet' && lit) {
    const bl = boite(lit)
    const dos = (Object.keys(DOS_AU_MUR) as Cote[]).find((c) => DOS_AU_MUR[c] === lit.rot) ?? 'n'
    const p = meilleur(ctx, m, pb, contreLesMurs(pc, m, [dos]), (_p, b) => ecart(b, bl))
    if (p && ecart(boite({ ...m, ...p }), bl) < 15) return p
  }

  if (type === 'meuble_tv' && canape) {
    const bc = boite(canape)
    const cc = centre(bc)
    const face = ((canape.rot + 180) % 360) as Rotation
    return meilleur(ctx, m, pb, murs, (p, b) => {
      const c = centre(b)
      const horizontal = p.cote === 'n' || p.cote === 's'
      const decale = horizontal ? Math.abs(c.x - cc.x) : Math.abs(c.y - cc.y)
      return (p.rot === face ? 0 : 1000) + decale + 0.5 * Math.abs(ecart(b, bc) - 230)
    })
  }

  const tapis = type === 'tapis' || type === 'tapis_rond'
  if ((type === 'table_basse' || tapis) && canape && canape.type !== 'canape_angle') {
    const bc = boite(canape)
    const rots: Rotation[] = type === 'tapis' ? [((canape.rot + 90) % 360) as Rotation, canape.rot] : [canape.rot]
    const sens = { 0: { x: 0, y: 1 }, 90: { x: -1, y: 0 }, 180: { x: 0, y: -1 }, 270: { x: 1, y: 0 } }[canape.rot]
    const c = centre(bc)
    const bord = { x: c.x + (sens.x * (bc.x2 - bc.x1)) / 2, y: c.y + (sens.y * (bc.y2 - bc.y1)) / 2 }
    const poses: Pose[] = []
    for (const rot of rots) {
      const b = boite({ ...m, x: 0, y: 0, rot })
      const prof = sens.x ? b.x2 - b.x1 : b.y2 - b.y1
      // La table basse à 40 cm du canapé ; le tapis glissé de 20 cm dessous.
      for (const g of tapis ? [-20, -10, 0] : [40, 35, 45, 30, 50]) {
        const d = g + prof / 2
        poses.push({ x: demi(bord.x + sens.x * d), y: demi(bord.y + sens.y * d), rot })
      }
    }
    const p = poses.find((q) => convient(ctx, { ...m, ...q }, pb))
    if (p) return p
  }


  if (TABLES.has(type)) {
    const ref = cuisine.length ? cuisine : null
    const cp = centre(pb)
    return meilleur(ctx, m, pb, auMilieu(pc, m), (_p, b) => {
      const libres = cotesLibres(ctx, b, pb, new Set(['chaise', 'tapis']))
      const loin = ref ? Math.min(...ref.map((r) => ecart(b, r))) : Math.hypot(centre(b).x - cp.x, centre(b).y - cp.y)
      return (4 - libres) * 150 + 0.3 * loin
    })
  }

  if ((type === 'fauteuil' || type === 'pouf') && canape) {
    const bc = boite(canape)
    return meilleur(ctx, m, pb, [...murs, ...auMilieu(pc, m)], (_p, b) => Math.abs(ecart(b, bc) - 30))
  }

  if (CUISINE.has(type) && cuisine.length)
    return meilleur(ctx, m, pb, murs, (_p, b) => Math.min(...cuisine.map((r) => ecart(b, r))))

  if (type === 'bureau' || type === 'radiateur') {
    const vitres = liste(ctx.plan.ouvertures)
      .filter((o) => o.piece === pc.id && (o.type === 'fenetre' || o.type === 'porte_fenetre'))
      .map((o) => {
        const l = ligneOuverture(o, pc)
        return l.o === 'h' ? { x1: l.a, x2: l.b, y1: l.c, y2: l.c } : { x1: l.c, x2: l.c, y1: l.a, y2: l.b }
      })
    return meilleur(ctx, m, pb, murs, (p, b) => (vitres.length ? Math.min(...vitres.map((v) => ecart(b, v))) : milieuMur(p)))
  }

  if (['chaussures', 'console', 'banc', 'velo'].includes(type)) {
    const entree = liste(ctx.plan.ouvertures).find((o) => o.type === 'porte_entree')
    const pe = entree && ctx.plan.pieces?.[entree.piece]
    if (entree && pe) {
      const l = ligneOuverture(entree, pe)
      const porte = l.o === 'h' ? { x1: l.a, x2: l.b, y1: l.c, y2: l.c } : { x1: l.c, x2: l.c, y1: l.a, y2: l.b }
      return meilleur(ctx, m, pb, murs, (_p, b) => ecart(b, porte))
    }
  }

  if (['armoire', 'dressing', 'bibliotheque', 'lampadaire', 'plante', 'plante_petite', 'frigo', 'douche', 'baignoire', 'lavabo', 'wc'].includes(type) || CUISINE.has(type))
    return meilleur(ctx, m, pb, murs, (_p, b) => auCoin(b, pb))

  if (LEGERS.has(type) || type === 'fauteuil') {
    const cp = centre(pb)
    return meilleur(ctx, m, pb, [...murs, ...auMilieu(pc, m)], (_p, b) => (tapis ? Math.hypot(centre(b).x - cp.x, centre(b).y - cp.y) : auCoin(b, pb)))
  }

  return meilleur(ctx, m, pb, murs, milieuMur)
}

/** Les pièces où chercher, de la plus indiquée à la moins indiquée. */
function piecesPour(plan: Plan, m: Meuble, voulues: TypePiece[]): Piece[] {
  const pieces = liste(plan.pieces)
  const parTaille = (a: Piece, b: Piece) => b.l * b.p - a.l * a.p
  const categorie = modele(m.type).categorie
  const deBase: TypePiece[] =
    categorie === 'Chambre'
      ? ['chambre']
      : categorie === 'Cuisine'
        ? ['cuisine', 'sejour']
        : categorie === 'Salle de bain'
          ? ['sdb']
          : categorie === 'Divers'
            ? ['entree', 'sejour']
            : ['sejour']
  // Toilettes, douche, évier : seulement là où ils vont, quitte à ne pas trouver de place.
  const permises = piecesPermises(m.type)
  const ordre = (
    permises ? [...voulues.filter((t) => permises.includes(t)), ...permises] : [...voulues, ...deBase, 'sejour', 'chambre', 'autre', 'entree', 'cuisine']
  ) as TypePiece[]
  const vus = new Set<string>()
  const r: Piece[] = []
  for (const t of ordre)
    for (const p of pieces.filter((q) => q.type === t).sort(parTaille))
      if (!vus.has(p.id)) {
        vus.add(p.id)
        r.push(p)
      }
  return r
}

/** Une place pour ce meuble (déjà dans le plan ou non), ou null si aucune pièce ne convient. */
export function trouverPlace(plan: Plan, m: Meuble, voulues: TypePiece[] = [], dAbord?: string, pres?: string): Pose | null {
  const ctx = contexte(plan, m.id)
  const pieces = piecesPour(plan, m, voulues)
  const premiere = pieces.find((p) => p.id === dAbord)
  const ordre = premiere ? [premiere, ...pieces.filter((p) => p !== premiere)] : pieces
  // Une chaise va d'abord autour de sa table (« Bureau + chaise »), sinon de n'importe quelle table.
  if (m.type === 'chaise') {
    const sienne = pres ? ctx.meubles.find((x) => x.id === pres) : undefined
    const tables = ctx.meubles
      .filter((x) => TABLES.has(x.type) || x.type === 'bureau')
      .sort((a, b) => Number(b === sienne) - Number(a === sienne) || Number(TABLES.has(b.type)) - Number(TABLES.has(a.type)))
    for (const t of tables) {
      const p = autourDeLaTable(ctx, m, t)
      if (p) return p
    }
  }
  for (const pc of ordre) {
    const p = dansLaPiece(ctx, m, pc)
    if (p) return p
  }
  return null
}

/** Les plus encombrants d'abord, puis ce qui se place par rapport à eux. */
const ORDRE: string[] = [
  'lit160', 'lit140', 'canape_angle', 'canape3', 'canape2', 'table_basse', 'meuble_tv', 'armoire', 'dressing', 'plan_travail', 'evier', 'cuisiniere', 'frigo', 'lave_vaisselle',
  'lave_linge', 'seche_linge', 'table6', 'table4', 'table_ronde', 'buffet', 'bureau', 'bibliotheque', 'commode', 'lit90',
  'fauteuil', 'velo', 'console', 'chaussures', 'banc', 'bloc', 'chevet', 'chaise', 'tapis', 'tapis_rond', 'pouf',
  'lampadaire', 'plante', 'plante_petite',
  // La déco en dernier, au-dessus des meubles et autour d'eux.
  'rideaux', 'suspension', 'cadres', 'cadre', 'miroir', 'etagere_murale', 'applique',
]
const rang = (t: string) => (ORDRE.includes(t) ? ORDRE.indexOf(t) : ORDRE.indexOf('bloc'))

/**
 * Pose des meubles l'un après l'autre, chacun à sa place. Ceux qui ne
 * trouvent pas de place attendent à droite du plan, à placer à la main.
 */
export function placerTous(plan: Plan, nouveaux: { meuble: Meuble; pieces?: TypePiece[]; pres?: string }[]): Meuble[] {
  const tries = nouveaux.map((n, i) => ({ ...n, i })).sort((a, b) => rang(a.meuble.type) - rang(b.meuble.type) || a.i - b.i)
  let courant = plan
  const poses: { m: Meuble; i: number }[] = []
  const sansPlace: { m: Meuble; i: number }[] = []
  for (const { meuble, pieces, pres, i } of tries) {
    const p = trouverPlace(courant, meuble, pieces, undefined, pres)
    if (!p) {
      sansPlace.push({ m: meuble, i })
      continue
    }
    const m = { ...meuble, ...p }
    courant = { ...courant, meubles: { ...courant.meubles, [m.id]: m } }
    poses.push({ m, i })
  }
  // À côté du plan, en colonne.
  const b = bornes(courant)
  let y = b ? b.y1 : 0
  for (const s of sansPlace) {
    const bb = boite({ ...s.m, x: 0, y: 0, rot: 0 })
    const m = { ...s.m, rot: 0 as Rotation, x: demi((b ? b.x2 + 100 : 0) + (bb.x2 - bb.x1) / 2), y: demi(y + (bb.y2 - bb.y1) / 2) }
    y += bb.y2 - bb.y1 + 20
    poses.push({ m, i: s.i })
  }
  return poses.sort((a, c) => a.i - c.i).map((x) => x.m)
}
