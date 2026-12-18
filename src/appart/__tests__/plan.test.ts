import { describe, expect, it } from 'vitest'
import {
  aimanter,
  aimanterMeuble,
  etalonner,
  reprendreMeubles,
  aimanterPiece,
  battant,
  boite,
  bornes,
  liste,
  changer,
  cotes,
  deplacerPiece,
  dispositionActuelle,
  garderDisposition,
  oublierDisposition,
  reprendreDisposition,
  emprises,
  estFixe,
  exemple,
  forme,
  gene,
  placesDebout,
  largeurNotee,
  passageEntree,
  passeLaPorte,
  meublesDepuisNom,
  modeleDepuisNom,
  murs,
  nouveauMeuble,
  poser,
  retirer,
  surface,
  verifier,
  zonePorte,
  type Plan,
} from '../plan'

const deuxPieces = (): Plan => ({
  pieces: {
    a: { id: 'a', nom: 'Séjour', type: 'sejour', x: 0, y: 0, l: 400, p: 300 },
    b: { id: 'b', nom: 'Chambre', type: 'chambre', x: 400, y: 0, l: 300, p: 300 },
  },
})

describe('plan : géométrie', () => {
  it('fait tourner l’emprise d’un meuble par quarts de tour', () => {
    const m = { x: 100, y: 100, l: 200, p: 90, rot: 0 as const }
    expect(boite(m)).toEqual({ x1: 0, y1: 55, x2: 200, y2: 145 })
    expect(boite({ ...m, rot: 90 })).toEqual({ x1: 55, y1: 0, x2: 145, y2: 200 })
  })

  it('ne monte qu’un mur là où deux pièces se touchent', () => {
    const m = murs(deuxPieces())
    const communs = m.filter((x) => x.o === 'v' && x.c === 400)
    expect(communs).toHaveLength(1)
    expect(communs[0]).toMatchObject({ a: 0, b: 300, z1: 0, z2: 250 })
    // Haut et bas : un seul mur continu de 0 à 700.
    expect(m.filter((x) => x.o === 'h' && x.c === 0)).toEqual([{ o: 'h', c: 0, a: 0, b: 700, z1: 0, z2: 250 }])
  })

  it('découpe le mur pour une porte (linteau) et une fenêtre (allège + linteau)', () => {
    const p = deuxPieces()
    p.ouvertures = {
      d: { id: 'd', type: 'porte', piece: 'a', cote: 'e', pos: 100, largeur: 80 },
      f: { id: 'f', type: 'fenetre', piece: 'a', cote: 'n', pos: 50, largeur: 120 },
    }
    const m = murs(p)
    const commun = m.filter((x) => x.o === 'v' && x.c === 400).sort((u, v) => u.a - v.a || u.z1 - v.z1)
    expect(commun).toEqual([
      { o: 'v', c: 400, a: 0, b: 100, z1: 0, z2: 250 },
      { o: 'v', c: 400, a: 100, b: 180, z1: 204, z2: 250 },
      { o: 'v', c: 400, a: 180, b: 300, z1: 0, z2: 250 },
    ])
    const haut = m.filter((x) => x.o === 'h' && x.c === 0 && x.a < 200)
    expect(haut).toContainEqual({ o: 'h', c: 0, a: 50, b: 170, z1: 0, z2: 95 })
    expect(haut).toContainEqual({ o: 'h', c: 0, a: 50, b: 170, z1: 215, z2: 250 })
  })

  it('ouvre complètement le mur pour un passage sans porte', () => {
    const p = deuxPieces()
    p.ouvertures = { o: { id: 'o', type: 'passage', piece: 'b', cote: 'o', pos: 0, largeur: 300 } }
    expect(murs(p).filter((x) => x.o === 'v' && x.c === 400)).toEqual([])
  })

  it('compte la surface sans le balcon', () => {
    const p = deuxPieces()
    p.pieces!.c = { id: 'c', nom: 'Balcon', type: 'balcon', x: 0, y: 300, l: 400, p: 100 }
    expect(surface(p)).toBe(21)
  })
})

describe('plan : vérifications', () => {
  it('ne trouve rien à redire à l’exemple', () => {
    expect(verifier(exemple())).toEqual([])
  })

  it('signale un passage trop étroit, un chevauchement et un meuble hors des murs', () => {
    const p = deuxPieces()
    const lit = { ...nouveauMeuble('armoire', 100, 50), id: 'x' }
    const commode = { ...nouveauMeuble('commode', 100, 130), id: 'y' }
    const canape = { ...nouveauMeuble('canape3', 200, 50), id: 'z' }
    const dehors = { ...nouveauMeuble('bloc', 690, 150), id: 'w' }
    p.meubles = { x: lit, y: commode, z: canape, w: dehors }
    const textes = verifier(p).map((r) => r.texte)
    expect(textes).toContain('Passage de 28 cm entre armoire et commode (60 cm conseillés).')
    expect(textes).toContain('Armoire et canapé 3 places se chevauchent.')
    expect(textes).toContain('Autre meuble dépasse des murs.')
  })

  it('accepte les chaises glissées sous la table', () => {
    const p = deuxPieces()
    p.meubles = {
      t: { ...nouveauMeuble('table4', 200, 150), id: 't' },
      c: { ...nouveauMeuble('chaise', 200, 200), id: 'c' },
    }
    expect(verifier(p)).toEqual([])
  })

  it('voit une porte qui heurte un meuble et une fenêtre masquée', () => {
    const p = deuxPieces()
    p.ouvertures = {
      d: { id: 'd', type: 'porte', piece: 'b', cote: 'o', pos: 20, largeur: 80 },
      f: { id: 'f', type: 'fenetre', piece: 'a', cote: 'n', pos: 50, largeur: 120 },
    }
    p.meubles = {
      a: { ...nouveauMeuble('armoire', 450, 60), id: 'a' },
      b: { ...nouveauMeuble('bibliotheque', 110, 15), id: 'b' },
    }
    const textes = verifier(p).map((r) => r.texte)
    expect(textes).toContain('La porte entre « Chambre » et « Séjour » heurte armoire.')
    expect(textes).toContain('Bibliothèque masque une fenêtre.')
  })

  it('prévient quand un meuble ne passe pas la porte d’entrée', () => {
    const p = exemple()
    const gros = { ...nouveauMeuble('bloc', 150, 120), id: 'gros', nom: 'Buffet', l: 180, p: 95, h: 100 }
    p.meubles = { ...p.meubles, gros }
    const r = verifier(p).filter((x) => x.ids.includes('gros') && x.texte.includes('porte d’entrée'))
    expect(r).toHaveLength(1)
    expect(r[0].texte).toContain('95 cm au plus fin')
    expect(r[0].texte).toContain('83 cm')
    // Un canapé de série passe de biais.
    expect(verifier(exemple()).some((x) => x.texte.includes('porte d’entrée'))).toBe(false)
  })

  it('tient compte de l’escalier mesuré en visite', () => {
    expect(largeurNotee('0,78 m')).toBe(78)
    expect(largeurNotee('porte 83 cm, escalier 75')).toBe(75)
    expect(largeurNotee('1m20')).toBe(120)
    expect(largeurNotee('environ 90')).toBe(90)
    expect(largeurNotee('large')).toBeNull()
    const r = verifier(exemple(), { acces: 75 }).filter((x) => x.texte.includes('mesuré en visite'))
    expect(r.map((x) => x.ids[0])).toContain('canape3-260-250')
    expect(r[0].texte).toContain('laisse 75 cm')
    // Plus large que la porte : c'est la porte qui compte.
    expect(verifier(exemple(), { acces: 120 }).some((x) => x.texte.includes('mesuré'))).toBe(false)
  })

  it('dit si un meuble de la liste passe l’entrée d’une annonce', () => {
    expect(passageEntree({}, null)).toBeNull()
    expect(passageEntree({}, 72)).toEqual({ libre: 72, mesure: true })
    const e = passageEntree(exemple(), null)!
    expect(e.libre).toBe(83)
    expect(e.mesure).toBe(false)
    // Un canapé de 80 cm de haut passe couché sur le dos ; à 90 cm, non.
    expect(passeLaPorte({ l: 220, p: 95, h: 80 }, 83)).toBe(true)
    expect(passeLaPorte({ l: 220, p: 95, h: 90 }, 83)).toBe(false)
    // Sans hauteur, on juge sur la largeur et la profondeur.
    expect(passeLaPorte({ l: 200, p: 60 }, 83)).toBe(true)
    // Trop haut même de biais : plus de 2,05 m dans les deux autres sens.
    expect(passeLaPorte({ l: 240, p: 60, h: 230 }, 83)).toBe(false)
  })

  it('suit le sens d’ouverture des portes et voit deux portes qui se cognent', () => {
    const p = exemple()
    expect(verifier(p).some((r) => r.texte.includes('se cognent'))).toBe(false)
    // La porte de la chambre, ouverte vers le couloir, rencontre celle du séjour.
    const q = changer('ouvertures', 'o3', { exterieur: true, charniereFin: true })(p)
    const z = zonePorte(q.ouvertures!.o3, q.pieces!.chambre)!
    expect(z.x1).toBe(330)
    expect(z.x2).toBe(413)
    const b = battant(q.ouvertures!.o3, q.pieces!.chambre)!
    expect(b.charniere).toEqual({ x: 330, y: 523 })
    expect(b.ouverte).toEqual({ x: 413, y: 523 })
    const r = verifier(q).filter((x) => x.texte.includes('se cognent'))
    expect(r).toHaveLength(1)
    expect(r[0].ids.sort()).toEqual(['o2', 'o3'])
  })

  it('remarque un lit accessible d’un seul côté', () => {
    const p = deuxPieces()
    p.meubles = { l: { ...nouveauMeuble('lit160', 400 + 83, 150), id: 'l' } }
    expect(verifier(p).map((r) => r.texte)[0]).toMatch(/un seul côté accessible/)
  })
})

describe('plan : cotes', () => {
  it('mesure l’espace libre jusqu’aux murs et au meuble voisin', () => {
    const p = deuxPieces()
    // Séjour de 400 × 300 : un canapé de 210 × 92 posé à 40 cm du mur de gauche et 30 cm du haut.
    const canape = { ...nouveauMeuble('canape3', 145, 76), id: 'c' }
    const table = { ...nouveauMeuble('table_basse', 145, 200), id: 't' }
    const tapis = { ...nouveauMeuble('tapis', 300, 76), id: 'z' }
    p.meubles = { c: canape, t: table, z: tapis }
    const c = cotes(p, canape)
    const longueurs = c.map((x) => x.longueur).sort((a, b) => a - b)
    // haut 30, gauche 40, bas jusqu'à la table basse (172,5 - 122) ≈ 51, droite jusqu'au mur (400 - 250) = 150 : le tapis ne compte pas.
    expect(longueurs).toEqual([30, 40, 51, 150])
    // Le passage le long d'un lit se mesure au milieu, pas au niveau des chevets.
    const ex = exemple()
    const lit = liste(ex.meubles).find((m) => m.type === 'lit160')!
    const autour = cotes(ex, lit).map((x) => x.longueur).sort((a, b) => a - b)
    expect(autour).toEqual([60, 93, 73].sort((a, b) => a - b))
    // Meuble hors des pièces : pas de cote.
    expect(cotes(p, { ...canape, x: 2000 })).toEqual([])
  })
})

describe('plan : formes vues de dessus', () => {
  it('dessine les meubles ronds en cercle et le canapé d’angle en L, tourné', () => {
    const table = nouveauMeuble('table_ronde', 100, 100)
    expect(forme(table)).toEqual({ cercle: { cx: 100, cy: 100, r: 55 } })
    expect(forme(nouveauMeuble('armoire', 0, 0))).toBeNull()
    const angle = { ...nouveauMeuble('canape_angle', 0, 0), l: 250, p: 160 }
    expect(forme(angle)).toEqual({ chemin: 'M -125 -80 L 125 -80 L 125 80 L 33 80 L 33 12 L -125 12 Z' })
    // Un quart de tour : façade vers la gauche, le L tourne avec lui.
    const tourne = forme({ ...angle, rot: 90 }) as { chemin: string }
    expect(tourne.chemin.startsWith('M 80 -125 L 80 125 L -80 125')).toBe(true)
    expect(modeleDepuisNom('Canapé d’angle convertible')).toBe('canape_angle')
  })

  it('laisse glisser une table basse dans le creux du canapé d’angle', () => {
    const angle = { ...nouveauMeuble('canape_angle', 200, 150), id: 'angle', l: 250, p: 160 }
    // Le dossier et ses assises en haut (y 70 à 162), la méridienne à droite (x 233 à 325).
    expect(emprises(angle)).toEqual([
      { x1: 75, y1: 70, x2: 325, y2: 162 },
      { x1: 233, y1: 162, x2: 325, y2: 230 },
    ])
    expect(emprises({ ...angle, x: 0, y: 0, rot: 90 })).toEqual([
      { x1: -12, y1: -125, x2: 80, y2: 125 },
      { x1: -80, y1: 33, x2: -12, y2: 125 },
    ])
    const table = { ...nouveauMeuble('table_basse', 150, 200), id: 'table', l: 100, p: 50 }
    const plan = (t: typeof table): Plan => ({ ...deuxPieces(), meubles: { angle, table: t } })
    expect(verifier(plan(table)).filter((r) => r.texte.includes('chevauchent'))).toEqual([])
    expect(verifier(plan({ ...table, x: 250 })).some((r) => r.texte.includes('se chevauchent'))).toBe(true)
  })
})

describe('plan : modifications et aimantation', () => {
  it('pose, change et retire des objets ; une pièce emporte ses ouvertures', () => {
    let p = deuxPieces()
    p = poser('ouvertures', { id: 'o', type: 'porte', piece: 'a', cote: 'e', pos: 10, largeur: 80 })(p)
    p = changer('pieces', 'a', { nom: 'Salon' })(p)
    expect(p.pieces!.a.nom).toBe('Salon')
    p = retirer('pieces', 'a')(p)
    expect(p.pieces!.a).toBeUndefined()
    expect(p.ouvertures).toEqual({})
    // Changer un objet supprimé entre-temps par l'autre ne le recrée pas.
    expect(changer('pieces', 'a', { nom: 'X' })(p).pieces!.a).toBeUndefined()
  })

  it('déplace une pièce avec ses meubles', () => {
    let p = deuxPieces()
    p.meubles = { m: { ...nouveauMeuble('lit160', 550, 150), id: 'm' } }
    p = deplacerPiece('b', 50, 0, ['m'])(p)
    expect(p.pieces!.b.x).toBe(450)
    expect(p.meubles!.m.x).toBe(600)
  })

  it('colle une pièce au bord d’une autre et un meuble contre le mur', () => {
    const p = deuxPieces()
    expect(aimanterPiece(p, p.pieces!.b, 412, 7)).toEqual({ x: 400, y: 0 })
    const m = nouveauMeuble('armoire', 0, 0)
    expect(aimanterMeuble(p, m, 58, 40)).toEqual({ x: 50, y: 30 })
  })

  it('reprend les meubles d’un autre plan à côté de celui-ci', () => {
    const source = exemple()
    const cible = deuxPieces()
    const p = reprendreMeubles(source)(cible)
    const venus = liste(p.meubles)
    // Douche, WC, lavabo et plans de travail restent dans l'autre logement.
    expect(venus).toHaveLength(liste(source.meubles).filter((m) => !estFixe(m.type)).length)
    expect(venus.some((m) => estFixe(m.type))).toBe(false)
    expect(venus.some((m) => m.type === 'frigo')).toBe(true)
    // Tous à droite du logement, sans chevaucher ses pièces.
    const droite = bornes(cible)!.x2
    expect(venus.every((m) => boite(m).x1 >= droite + 100 - 1)).toBe(true)
    // Une seule remarque pour tout ce qui attend d'être placé.
    const r = verifier(p).filter((x) => x.texte.includes('à côté du plan'))
    expect(r).toHaveLength(1)
    expect(r[0].ids).toHaveLength(venus.length)
    expect(r[0].attente).toBe(true)
    // Rejouée en base, la même modification donne le même plan.
    const modif = reprendreMeubles(source)
    expect(modif(cible)).toEqual(modif(cible))
    expect(verifier(p).some((x) => x.texte.includes('dépasse') || x.texte.includes('Passage'))).toBe(false)
  })

  it('met le calque à l’échelle à partir d’un mur de longueur connue', () => {
    const f = { photo: 'p.png', x: 0, y: 0, l: 1000, ratio: 0.75 }
    // Sur l'image affichée à 10 m de large, un mur mesuré à 200 cm en fait 420 en vrai.
    const g = etalonner(f, { x: 100, y: 100 }, { x: 300, y: 100 }, 420)
    expect(g.l).toBe(2100)
    expect(g.x).toBe(-110)
    expect(g.y).toBe(-110)
    // Le point de l'image qui était sous le premier toucher y est toujours.
    expect(g.x + ((100 - f.x) / f.l) * g.l).toBeCloseTo(100)
    expect(g.y + ((100 - f.y) / f.l) * g.l).toBeCloseTo(100)
    expect(etalonner(f, { x: 1, y: 1 }, { x: 1, y: 1 }, 300)).toBe(f)
    expect(etalonner(f, { x: 0, y: 0 }, { x: 10, y: 0 }, 0)).toBe(f)
  })

  it('reconnaît les objets de la liste « Meubler »', () => {
    expect(modeleDepuisNom('Canapé')).toBe('canape3')
    expect(modeleDepuisNom('Table basse')).toBe('table_basse')
    expect(modeleDepuisNom('Table + 2 chaises')).toBe('table4')
    expect(modeleDepuisNom('Matelas 160×200')).toBe('lit160')
    expect(modeleDepuisNom('Armoire ou penderie')).toBe('armoire')
    expect(modeleDepuisNom('Couette, oreillers')).toBeNull()
    // Une seule fois le lit, même avec le sommier à part ; le tapis de bain n'est pas un tapis de salon.
    expect(modeleDepuisNom('Sommier + cadre de lit')).toBeNull()
    expect(modeleDepuisNom('Serviettes et tapis de bain')).toBeNull()
    expect(modeleDepuisNom('Meuble ou étagère de salle de bain')).toBeNull()
    expect(modeleDepuisNom('Lave-linge')).toBe('lave_linge')
    // Le premier objet nommé l'emporte.
    expect(modeleDepuisNom('Bureau + chaise')).toBe('bureau')
    expect(modeleDepuisNom('Tables de chevet + lampes')).toBe('chevet')
    expect(modeleDepuisNom('Canapé d\'angle')).toBe('canape_angle')
    expect(meublesDepuisNom('Table + 2 chaises')).toEqual(['table4', 'chaise', 'chaise'])
    expect(meublesDepuisNom('Table à manger + 4 chaises')).toEqual(['table4', 'chaise', 'chaise', 'chaise', 'chaise'])
    expect(meublesDepuisNom('Bureau + chaise')).toEqual(['bureau', 'chaise'])
    expect(meublesDepuisNom('Tables de chevet + lampes')).toEqual(['chevet', 'chevet'])
    expect(meublesDepuisNom('Chaises x4')).toEqual(['chaise', 'chaise', 'chaise', 'chaise'])
    expect(meublesDepuisNom('2 chaises de bureau')).toEqual(['chaise', 'chaise'])
    expect(meublesDepuisNom('Chaise')).toEqual(['chaise'])
    expect(meublesDepuisNom('Rideaux occultants')).toEqual(['rideaux'])
    // Le meuble d'abord, la déco nommée avec lui l'accompagne.
    expect(meublesDepuisNom('Miroir, porte-manteaux, range-chaussures')).toEqual(['chaussures', 'miroir'])
    expect(modeleDepuisNom('Affiches et cadres')).toBe('cadres')
    expect(modeleDepuisNom('Suspension du salon')).toBe('suspension')
  })
})

describe('plan : dispositions', () => {
  it('garde une disposition, la reprend après d’autres essais, et la reconnaît', () => {
    let p = exemple()
    const garder = garderDisposition('d1', 'Canapé face à la fenêtre', '2026-12-16')
    p = garder(p)
    // Rejouée sur la version en base, la modification donne le même résultat.
    expect(garder(exemple())).toEqual(p)
    expect(dispositionActuelle(p)).toBe('d1')
    const canape = 'canape3-260-250'
    const avant = p.meubles![canape].rot
    p = changer('meubles', canape, { rot: avant === 180 ? 0 : 180 })(p)
    expect(dispositionActuelle(p)).toBeNull()
    p = reprendreDisposition('d1')(p)
    expect(p.meubles![canape].rot).toBe(avant)
    expect(dispositionActuelle(p)).toBe('d1')
    // Une disposition inconnue ne change rien ; l'oublier la retire.
    expect(reprendreDisposition('inconnue')(p)).toBe(p)
    p = oublierDisposition('d1')(p)
    expect(p.dispositions).toEqual({})
  })
})

describe('plan : place libre pendant qu’on fait glisser', () => {
  it('dit ce qui gêne : mur, autre meuble, porte ; rien pour une place libre', () => {
    const plan: Plan = {
      ...deuxPieces(),
      ouvertures: { d: { id: 'd', type: 'porte', piece: 'b', cote: 'o', pos: 20, largeur: 80 } },
      meubles: { t: { ...nouveauMeuble('table4', 100, 100), id: 't' } },
    }
    const canape = { ...nouveauMeuble('canape3', 200, 240), id: 'c' }
    expect(gene(plan, canape)).toBeNull()
    expect(gene(plan, { ...canape, y: 280 })).toBe('Dépasse du mur')
    expect(gene(plan, { ...canape, x: 2000 })).toBe('Hors du logement')
    expect(gene(plan, { ...canape, y: 130 })).toBe('Touche table 4 personnes')
    // Une chaise se glisse sous la table, un tapis sous tout.
    expect(gene(plan, { ...nouveauMeuble('chaise', 100, 130), id: 'ch' })).toBeNull()
    expect(gene(plan, { ...nouveauMeuble('tapis', 150, 150), id: 'ta' })).toBeNull()
    // Le battant de la porte de la chambre, contre le mur de gauche.
    expect(gene(plan, { ...nouveauMeuble('commode', 440, 80), id: 'co' })).toBe('Bloque une porte')
    // Le meuble ne se gêne pas lui-même.
    expect(gene(plan, plan.meubles!.t)).toBeNull()
  })
})

describe('plan : déco accrochée', () => {
  it('colle un objet mural dos au mur le plus proche, et centre les rideaux sur la fenêtre', () => {
    const p = exemple()
    const cadre = { ...nouveauMeuble('cadre', 0, 0), id: 'c' }
    expect(aimanter(p, cadre, 300, 30)).toEqual({ x: 300, y: 1.5, rot: 0 })
    expect(aimanter(p, cadre, 580, 200)).toEqual({ x: 598.5, y: 200, rot: 90 })
    expect(aimanter(p, cadre, 20, 200)).toEqual({ x: 1.5, y: 200, rot: 270 })
    expect(aimanter(p, cadre, 300, 400)).toEqual({ x: 300, y: 418.5, rot: 180 })
    // Pas plus loin que le bout du mur.
    expect(aimanter(p, cadre, 10, 2)).toEqual({ x: 25, y: 1.5, rot: 0 })
    const rideaux = { ...nouveauMeuble('rideaux', 0, 0), id: 'r' }
    expect(aimanter(p, rideaux, 440, 40)).toEqual({ x: 460, y: 7.5, rot: 0 })
    // Les autres meubles gardent leur sens.
    const canape = { ...nouveauMeuble('canape3', 0, 0), id: 'k', rot: 90 as const }
    expect(aimanter(p, canape, 300, 200).rot).toBe(90)
  })

  it('ne gêne ni le passage ni les autres meubles, mais pas devant une fenêtre', () => {
    const p = exemple()
    const canape = { ...nouveauMeuble('canape3', 300, 46), id: 'k' }
    const cadre = { ...nouveauMeuble('cadre', 300, 1.5), id: 'c' }
    const avec = { ...p, meubles: { ...p.meubles, k: canape, c: cadre } }
    expect(gene(avec, cadre)).toBeNull()
    expect(verifier(avec).filter((r) => r.ids.includes('c'))).toEqual([])
    expect(gene(avec, { ...cadre, x: 460 })).toBe('Devant une fenêtre')
    // Les rideaux, eux, vont devant la fenêtre.
    expect(gene(avec, { ...nouveauMeuble('rideaux', 460, 7.5), id: 'r' })).toBeNull()
  })
})

describe('plan : nous deux à l’échelle', () => {
  it('trouve deux places libres près du centre de la pièce, écartées', () => {
    const p: Plan = { ...deuxPieces(), meubles: { t: { ...nouveauMeuble('table4', 200, 150), id: 't' } } }
    const places = placesDebout(p, p.pieces!.a, 2)
    expect(places).toHaveLength(2)
    for (const q of places) expect(gene(p, { ...nouveauMeuble('bloc', q.x, q.y), id: 'x', l: 50, p: 30 })).toBeNull()
    expect(Math.hypot(places[0].x - places[1].x, places[0].y - places[1].y)).toBeGreaterThanOrEqual(70)
    // Une pièce trop encombrée : pas de place.
    const plein: Plan = { ...deuxPieces(), meubles: { b: { ...nouveauMeuble('bloc', 550, 150), id: 'b', l: 300, p: 300 } } }
    expect(placesDebout(plein, plein.pieces!.b, 2)).toEqual([])
  })
})
