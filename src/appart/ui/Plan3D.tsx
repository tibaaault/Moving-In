// Le plan en 3D (Three.js), chargé seulement quand on ouvre cette vue.
// Tout est construit en centimètres dans un groupe mis à l'échelle 1/100 :
// la caméra, les lumières et les ombres travaillent en mètres.

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  accroche,
  aimanter,
  assiseAngle,
  battant,
  bornes,
  CATALOGUE,
  emprises,
  gene,
  HAUTEUR,
  liste,
  ligneOuverture,
  modele,
  murs,
  nouveauMeuble,
  OUVERTURES,
  placesDebout,
  REVETEMENTS,
  TYPES_PIECE,
  type Categorie,
  type Meuble,
  type TypeMeuble,
  type Ouverture,
  type Piece,
  type Plan,
} from '../plan'
import { BoutonBoussole } from './Boussole'
import { euros } from './kit'
import type { CoutPlan } from '../meubler'
import { CAP, capDeFenetre, fenetreReference, instantParis, leverCoucher, nomCap, nordDepuisFenetre, positionSoleil, texteHeure, versLeSoleil } from '../soleil'

const MURS_BAS = 110
const EPAISSEUR = 10
/** Un objet accroché est posé contre la face du mur, à un demi-mur du bord de la pièce. */
const RETRAIT = EPAISSEUR / 2 + 0.5

const C = {
  mur: '#f3f0ea',
  coupe: '#5b5650',
  boisClair: '#caa57c',
  bois: '#8e6b4e',
  blanc: '#f4f4f1',
  tissu: '#7b8ea4',
  tissuClair: '#9aabbf',
  drap: '#f1ede6',
  couette: '#a9bccf',
  noir: '#2a2a2c',
  metal: '#a3a8ad',
  plan: '#6f655b',
  vert: '#5d8c58',
  pot: '#b4693a',
  tapis: '#cdb99b',
  verre: '#bcd8e6',
  plinthe: '#fbfaf7',
  cadre: '#f7f6f2',
}

type Matiere = 'tissu' | 'bois'
type Matieres = (couleur: string, options?: { verre?: boolean; brillant?: boolean; mat?: boolean; invisible?: boolean; sol?: Motif; lumineux?: boolean; matiere?: Matiere }) => THREE.Material

/**
 * Le grain d'un tissu ou d'un bois, en gris très clair : multiplié par la
 * couleur du meuble, il la garde presque telle quelle.
 */
function dessinerMatiere(sorte: Matiere): HTMLCanvasElement {
  const n = 256
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')
  if (!g) return c
  let graine = sorte === 'tissu' ? 777 : 4242
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  g.fillStyle = '#f4f4f4'
  g.fillRect(0, 0, n, n)
  if (sorte === 'tissu') {
    // Une trame serrée et un peu de chiné.
    for (let y = 0; y < n; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.03 + hasard() * 0.03})`
      g.fillRect(0, y, n, 1)
    }
    for (let x = 0; x < n; x += 2) {
      g.fillStyle = `rgba(255,255,255,${0.05 + hasard() * 0.05})`
      g.fillRect(x, 0, 1, n)
    }
    for (let i = 0; i < 5000; i++) {
      const v = Math.round(200 + hasard() * 55)
      g.fillStyle = `rgba(${v},${v},${v},0.5)`
      g.fillRect(hasard() * n, hasard() * n, 1.5, 1)
    }
  } else {
    // Des veines dans le sens de la planche, plus ou moins marquées.
    for (let k = 0; k < 46; k++) {
      const y = hasard() * n
      const a = (hasard() - 0.5) * 6
      g.strokeStyle = `rgba(90,70,50,${0.05 + hasard() * 0.12})`
      g.lineWidth = 0.6 + hasard() * 1.6
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(n * 0.3, y + a, n * 0.7, y - a, n, y)
      g.stroke()
    }
  }
  return c
}

/** Les matières, créées une fois par couleur (et par sol) puis réutilisées. */
function fabrique(renderer: THREE.WebGLRenderer, cache: Map<string, THREE.Material>): Matieres {
  return (couleur, options) => {
    const k = `${couleur}${options?.verre ? ':v' : ''}${options?.mat ? ':m' : ''}${options?.invisible ? ':i' : ''}${options?.lumineux ? ':l' : ''}${options?.brillant ? ':b' : ''}${options?.sol ? `:${options.sol}` : ''}${options?.matiere ? `:${options.matiere}` : ''}`
    let mat = cache.get(k)
    if (!mat && options?.matiere) {
      // Une seule texture par matière, partagée par toutes les couleurs.
      const cle = `texture:${options.matiere}`
      let t = (cache.get(cle) as THREE.MeshBasicMaterial | undefined)?.map ?? null
      if (!t) {
        t = new THREE.CanvasTexture(dessinerMatiere(options.matiere))
        t.colorSpace = THREE.SRGBColorSpace
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        if (options.matiere === 'tissu') t.repeat.set(3, 3)
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
        cache.set(cle, new THREE.MeshBasicMaterial({ map: t }))
      }
      mat = new THREE.MeshStandardMaterial({ color: couleur, map: t, roughness: options.matiere === 'tissu' ? 0.95 : 0.6 })
      cache.set(k, mat)
    }
    if (!mat && options?.sol) {
      const t = new THREE.CanvasTexture(dessinerMotif(options.sol, couleur))
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      mat = new THREE.MeshStandardMaterial({ map: t, roughness: RUGOSITE[options.sol] })
      cache.set(k, mat)
    }
    if (!mat) {
      mat = options?.invisible
        ? new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
        : options?.lumineux
        ? new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false })
        : options?.mat
        ? new THREE.MeshBasicMaterial({ color: couleur })
        : options?.verre
        ? new THREE.MeshPhysicalMaterial({ color: couleur, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false })
        : new THREE.MeshStandardMaterial({ color: couleur, roughness: options?.brillant ? 0.08 : 0.8 })
      cache.set(k, mat)
    }
    return mat
  }
}

function jeterMatieres(cache: Map<string, THREE.Material>) {
  for (const mat of cache.values()) {
    if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial) mat.map?.dispose()
    mat.dispose()
  }
  cache.clear()
}

// --- Sols ---------------------------------------------------------------------------

type Motif = 'parquet' | 'carrelage' | 'moquette' | 'beton'

/** Le dessin du sol d'une pièce : son revêtement, sinon l'habitude (carrelage en salle d'eau et en cuisine). */
function motifDu(p: Piece): Motif {
  const r = p.revetement
  if (r === 'carrelage' || r === 'carrelage_fonce') return 'carrelage'
  if (r === 'beton') return 'beton'
  if (r === 'moquette') return 'moquette'
  if (r) return 'parquet'
  return p.type === 'sdb' || p.type === 'wc' || p.type === 'cuisine' ? 'carrelage' : p.type === 'balcon' ? 'beton' : 'parquet'
}

/** Côté (cm) du carré de sol que représente une texture : 8 lames de 15 cm, 4 carreaux de 60 cm… */
const MOTIF_CM: Record<Motif, number> = { parquet: 120, carrelage: 120, moquette: 60, beton: 240 }
const RUGOSITE: Record<Motif, number> = { parquet: 0.62, carrelage: 0.32, moquette: 1, beton: 0.55 }

/** Une texture de sol dessinée à la main (pas d'image à télécharger), qui se répète sans couture. */
function dessinerMotif(motif: Motif, couleur: string): HTMLCanvasElement {
  const n = 512
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')
  if (!g) return c
  const base = new THREE.Color(couleur)
  const teinte = (dl: number, ds = 0) => `#${base.clone().offsetHSL(0, ds, dl).getHexString()}`
  // Toujours le même hasard : la texture ne change pas d'une image à l'autre.
  let graine = 12345
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  g.fillStyle = couleur
  g.fillRect(0, 0, n, n)
  const grain = (nb: number, force: number, taille = 1.5) => {
    for (let i = 0; i < nb; i++) {
      g.fillStyle = teinte((hasard() - 0.5) * force)
      g.fillRect(hasard() * n, hasard() * n, taille, taille)
    }
  }
  if (motif === 'parquet') {
    const rangs = 8
    const h = n / rangs
    for (let i = 0; i < rangs; i++) {
      const y = i * h
      // Une lame de 120 cm par rang, joints décalés d'un rang à l'autre.
      g.fillStyle = teinte((hasard() - 0.5) * 0.09, (hasard() - 0.5) * 0.05)
      g.fillRect(0, y, n, h)
      g.globalAlpha = 0.18
      g.strokeStyle = teinte(-0.09)
      g.lineWidth = 1
      for (let k = 0; k < 7; k++) {
        const yy = y + 3 + hasard() * (h - 6)
        const a = (hasard() - 0.5) * 5
        g.beginPath()
        g.moveTo(0, yy)
        g.bezierCurveTo(n * 0.33, yy + a, n * 0.66, yy - a, n, yy)
        g.stroke()
      }
      g.globalAlpha = 1
      g.fillStyle = teinte(-0.2)
      g.fillRect(0, y, n, 1.5)
      g.fillRect(((i * 0.38 + 0.11) % 1) * n, y, 1.5, h)
    }
  } else if (motif === 'carrelage') {
    const cote = n / 2
    const clair = base.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = teinte((hasard() - 0.5) * 0.04)
        g.fillRect(i * cote, j * cote, cote, cote)
      }
    grain(2500, 0.05)
    g.fillStyle = clair ? teinte(-0.13) : teinte(0.1)
    for (let k = 0; k < 2; k++) {
      g.fillRect(k * cote - 1.5, 0, 3, n)
      g.fillRect(0, k * cote - 1.5, n, 3)
    }
    g.fillRect(n - 1.5, 0, 1.5, n)
    g.fillRect(0, n - 1.5, n, 1.5)
  } else if (motif === 'moquette') {
    grain(26000, 0.12, 1.2)
  } else {
    for (let k = 0; k < 14; k++) {
      const x = hasard() * n
      const y = hasard() * n
      const r = 40 + hasard() * 120
      for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) {
        const d = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        d.addColorStop(0, teinte((hasard() - 0.5) * 0.08))
        d.addColorStop(1, `#${base.getHexString()}00`)
        g.fillStyle = d
        g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r)
      }
    }
    grain(6000, 0.05)
  }
  return c
}

/** Les coordonnées de texture du dessus d'un sol, à l'échelle : la texture se répète tous les `cm`. */
function aLEchelle(geo: THREE.BufferGeometry, l: number, p: number, cm: number) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * l) / cm, (uv.getY(i) * p) / cm)
  uv.needsUpdate = true
}

/** Un volume que l'on ne voit pas mais qui fait de l'ombre : murs coupés et plafond, quand on suit le soleil. */
function ecran(g: THREE.Group, m: Matieres, l: number, h: number, p: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(l, 0.5), Math.max(h, 0.5), Math.max(p, 0.5)), m('#000', { invisible: true }))
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = false
  g.add(mesh)
}

function boite(g: THREE.Group, m: Matieres, l: number, h: number, p: number, couleur: string, x = 0, y = h / 2, z = 0, options?: Parameters<Matieres>[1]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(l, 0.5), Math.max(h, 0.5), Math.max(p, 0.5)), m(couleur, options))
  mesh.position.set(x, y, z)
  mesh.castShadow = !options?.verre
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}

function cylindre(g: THREE.Group, m: Matieres, r: number, h: number, couleur: string, x: number, y: number, z: number, r2 = r) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 24), m(couleur))
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}

/** Un volume aux arêtes arrondies : coussins, assises, plateaux. */
function arrondie(g: THREE.Group, m: Matieres, l: number, h: number, p: number, couleur: string, x = 0, y = h / 2, z = 0, rayon = 4, options?: Parameters<Matieres>[1]) {
  const [L, H, P] = [Math.max(l, 0.5), Math.max(h, 0.5), Math.max(p, 0.5)]
  const r = Math.max(0.1, Math.min(rayon, L / 2 - 0.05, H / 2 - 0.05, P / 2 - 0.05))
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(L, H, P, 3, r), m(couleur, options))
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}

const TISSU = { matiere: 'tissu' } as const
const BOIS = { matiere: 'bois' } as const

/** Quatre pieds fuselés, un peu plus fins en bas. */
function pieds(g: THREE.Group, m: Matieres, l: number, p: number, h: number, couleur: string, cote = 4, retrait = 4) {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) cylindre(g, m, cote * 0.36, h, couleur, sx * (l / 2 - retrait), h / 2, sz * (p / 2 - retrait), cote * 0.55)
}

/** Les coussins jetés sur un canapé, pour la couleur. */
const COUSSINS = ['#d9a441', '#efe7da', '#c8704b']

/**
 * Un meuble simple, posé sur le sol, centré sur l'origine, façade vers +z
 * (le bas du plan) : quelques volumes suffisent à juger la place qu'il prend.
 */
/** Une teinte un peu plus claire, pour les coussins sur un canapé de la même couleur. */
const eclaircir = (c: string) => `#${new THREE.Color(c).offsetHSL(0, -0.04, 0.09).getHexString()}`

/** Les affiches des cadres : un fond, un disque et un aplat, en trois palettes. */
const AFFICHES = [
  ['#efe7da', '#c8704b', '#7f9b86'],
  ['#e8edf0', '#2f4858', '#e0b15c'],
  ['#f4ede3', '#b5523b', '#d8c2a2'],
]

/** Un cadre et son affiche, contre le mur (z : la face du mur). */
function affiche(g: THREE.Group, m: Matieres, l: number, h: number, x: number, y: number, z: number, n: number, bordure: string) {
  boite(g, m, l, h, 2.5, bordure, x, y, z + 1.25)
  boite(g, m, l - 5, h - 5, 0.6, '#f8f6f1', x, y, z + 2.6)
  const [fond, a, b] = AFFICHES[n % AFFICHES.length]
  const il = l - 13
  const ih = h - 13
  boite(g, m, il, ih, 0.4, fond, x, y, z + 3)
  const disque = cylindre(g, m, Math.min(il, ih) * 0.24, 0.4, a, x - il * 0.14, y + ih * 0.14, z + 3.3)
  disque.rotation.x = Math.PI / 2
  boite(g, m, il * 0.46, ih * 0.34, 0.4, b, x + il * 0.12, y - ih * 0.18, z + 3.4)
}

/**
 * H : la hauteur sous plafond (une suspension y est accrochée) ; coupe : la
 * hauteur des murs coupés, au-dessus de laquelle on ne dessine rien.
 */
function modele3d(meuble: Meuble, m: Matieres, H = HAUTEUR, coupe = Infinity): THREE.Group {
  const g = new THREE.Group()
  const { l, p, h } = meuble
  const arriere = -p / 2
  const bas = modele(meuble.type as TypeMeuble).bas ?? 0
  // Couleur choisie par le couple, sinon celle du modèle.
  const k = meuble.couleur
  switch (meuble.type) {
    case 'canape3':
    case 'canape2':
    case 'fauteuil': {
      const assise = 42
      const tissu = k ?? C.tissu
      const coussin = k ? eclaircir(k) : C.tissuClair
      // Sur de petits pieds : la caisse, le dossier, les accoudoirs, tout en rondeurs.
      pieds(g, m, l - 10, p - 10, 7, C.bois, 4, 4)
      arrondie(g, m, l, assise - 19, p, tissu, 0, 7 + (assise - 19) / 2, 0, 3, TISSU)
      arrondie(g, m, l, h - 20, 20, tissu, 0, 20 + (h - 20) / 2, arriere + 10, 6, TISSU)
      for (const s of [-1, 1]) arrondie(g, m, 18, 56, p, tissu, s * (l / 2 - 9), 7 + 28, 0, 7, TISSU)
      const n = meuble.type === 'fauteuil' ? 1 : l > 180 ? 3 : 2
      const largeur = (l - 36) / n
      for (let i = 0; i < n; i++) {
        const x = -l / 2 + 18 + largeur * (i + 0.5)
        // Coussin d'assise et coussin de dossier, un peu penché.
        arrondie(g, m, largeur - 2, 14, p - 26, coussin, x, assise - 5, 11, 5, TISSU)
        arrondie(g, m, largeur - 4, 32, 14, coussin, x, assise + 18, arriere + 27, 6, TISSU).rotation.x = -0.14
      }
      // Les coussins jetés, de biais, dans les coins.
      const jetes = meuble.type === 'fauteuil' ? [0] : [-1, 1]
      jetes.forEach((s, i) => {
        const c = arrondie(g, m, 34, 34, 11, COUSSINS[i % COUSSINS.length], s * (l / 2 - 18 - 20), assise + 17, arriere + 40, 6, TISSU)
        c.rotation.set(-0.22, 0, s * 0.18)
      })
      break
    }
    case 'canape_angle': {
      const assise = 42
      const a = assiseAngle(l, p)
      const tissu = k ?? C.tissu
      const coussin = k ? eclaircir(k) : C.tissuClair
      // Partie le long du dossier, puis méridienne à droite.
      arrondie(g, m, l, assise - 12, a, tissu, 0, (assise - 12) / 2, arriere + a / 2, 3, TISSU)
      arrondie(g, m, a, assise - 12, p - a, tissu, l / 2 - a / 2, (assise - 12) / 2, arriere + a + (p - a) / 2, 3, TISSU)
      arrondie(g, m, l, h - 18, 22, tissu, 0, 18 + (h - 18) / 2, arriere + 11, 6, TISSU)
      arrondie(g, m, 18, 62, a, tissu, -l / 2 + 9, 31, arriere + a / 2, 7, TISSU)
      arrondie(g, m, 18, 62, p, tissu, l / 2 - 9, 31, 0, 7, TISSU)
      const n = Math.max(2, Math.round((l - a - 18) / 70))
      const largeur = (l - a - 18) / n
      for (let i = 0; i < n; i++) arrondie(g, m, largeur - 2, 14, a - 26, coussin, -l / 2 + 18 + largeur * (i + 0.5), assise - 5, arriere + 22 + (a - 26) / 2, 5, TISSU)
      arrondie(g, m, a - 20, 14, p - 26, coussin, l / 2 - a / 2 - 9, assise - 5, arriere + 22 + (p - 26) / 2, 5, TISSU)
      ;[-1, 0].forEach((s, i) => {
        const c = arrondie(g, m, 34, 34, 11, COUSSINS[i], s * (l / 2 - 40) + (s ? 0 : l / 2 - a - 30), assise + 17, arriere + 30, 6, TISSU)
        c.rotation.set(-0.22, 0, (i ? -1 : 1) * 0.18)
      })
      break
    }
    case 'pouf': {
      // Un pouf tricoté : une boule aplatie et sa couture au milieu.
      const r = Math.min(l, p) / 2
      const pouf = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), m(k ?? C.tissu, TISSU))
      pouf.scale.y = h / (2 * r)
      pouf.position.y = h / 2
      pouf.castShadow = pouf.receiveShadow = true
      g.add(pouf)
      const couture = new THREE.Mesh(new THREE.TorusGeometry(r - 0.3, 1.1, 8, 40), m(k ? eclaircir(k) : C.tissuClair, TISSU))
      couture.rotation.x = Math.PI / 2
      couture.position.y = h / 2
      g.add(couture)
      break
    }
    case 'table_ronde': {
      const plateau = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(l, p) / 2, Math.min(l, p) / 2, 4, 48), m(k ?? C.boisClair, BOIS))
      plateau.position.y = h - 2
      plateau.castShadow = plateau.receiveShadow = true
      g.add(plateau)
      cylindre(g, m, 5, h - 4, C.bois, 0, (h - 4) / 2, 0)
      cylindre(g, m, 25, 3, C.bois, 0, 1.5, 0)
      break
    }
    case 'lampadaire': {
      cylindre(g, m, 13, 3, C.noir, 0, 1.5, 0)
      cylindre(g, m, 1.2, h - 30, C.noir, 0, (h - 30) / 2, 0)
      cylindre(g, m, 17, 28, '#efe6d2', 0, h - 14, 0, 12).userData.abatJour = 3
      break
    }
    case 'buffet':
    case 'chaussures': {
      arrondie(g, m, l, h - 10, p, k ?? (meuble.type === 'buffet' ? C.boisClair : C.blanc), 0, 10 + (h - 10) / 2, 0, 1.5, meuble.type === 'buffet' ? BOIS : undefined)
      pieds(g, m, l, p, 10, C.bois, 4, 5)
      const portes = Math.max(2, Math.round(l / 45))
      for (let i = 1; i < portes; i++) boite(g, m, 0.8, h - 14, 1, '#6b6258', -l / 2 + (l / portes) * i, 10 + (h - 10) / 2, p / 2 + 0.3)
      break
    }
    case 'table_basse':
    case 'table4':
    case 'table6':
    case 'console':
    case 'banc':
    case 'bureau': {
      const bois = k ?? (meuble.type === 'table_basse' ? C.bois : C.boisClair)
      arrondie(g, m, l, 4, p, bois, 0, h - 2, 0, 1.2, BOIS)
      pieds(g, m, l, p, h - 4, C.bois, 6, 6)
      break
    }
    case 'chaise': {
      arrondie(g, m, l, 4, p - 6, k ?? C.boisClair, 0, 45, 3, 1.2, BOIS)
      pieds(g, m, l, p - 6, 43, C.bois, 4, 4)
      arrondie(g, m, l, h - 60, 3, k ?? C.boisClair, 0, 60 + (h - 60) / 2, arriere + 2, 1.2, BOIS)
      for (const s of [-1, 1]) cylindre(g, m, 1.2, h - 47, C.bois, s * (l / 2 - 4), 47 + (h - 47) / 2, arriere + 2)
      break
    }
    case 'meuble_tv': {
      arrondie(g, m, l, h, p, k ?? C.blanc, 0, h / 2, 0, 1.5)
      const ecran = Math.min(l * 0.8, 125)
      boite(g, m, ecran * 0.25, 3, 18, C.noir, 0, h + 1.5, 0)
      boite(g, m, 5, 8, 5, C.noir, 0, h + 7, 0)
      boite(g, m, ecran, ecran * 0.57, 4, C.noir, 0, h + 10 + (ecran * 0.57) / 2, 0)
      break
    }
    case 'bibliotheque': {
      const finition = k ?? C.boisClair
      for (const s of [-1, 1]) boite(g, m, 2, h, p, finition, s * (l / 2 - 1), h / 2, 0, BOIS)
      boite(g, m, l, h, 1, finition, 0, h / 2, arriere + 0.5, BOIS)
      const etageres = Math.max(2, Math.round(h / 36))
      const couleurs = ['#b5523b', '#3d6a8a', '#d9b44a', '#5e7d4f', '#7a4f7d', '#c9c3b6']
      for (let i = 0; i <= etageres; i++) {
        const y = (h - 2) * (i / etageres) + 1
        boite(g, m, l - 4, 2, p - 1, finition, 0, y, 0.5, BOIS)
        if (i < etageres)
          for (let k = 0; k < 6; k++) {
            const hl = 18 + ((k * 7 + i * 3) % 9)
            boite(g, m, 4, hl, p - 8, couleurs[(k + i) % couleurs.length], -l / 2 + 8 + k * ((l - 16) / 6), y + 1 + hl / 2, 1)
          }
      }
      break
    }
    case 'tapis': {
      // Une bordure et un champ un peu plus clair.
      const fond = k ?? C.tapis
      boite(g, m, l, 1, p, fond, 0, 0.5, 0, TISSU)
      boite(g, m, l - 20, 1.2, p - 20, eclaircir(fond), 0, 0.6, 0, TISSU)
      break
    }
    case 'lit160':
    case 'lit140':
    case 'lit90': {
      arrondie(g, m, l, 26, p, C.bois, 0, 13, 0, 1.5, BOIS)
      arrondie(g, m, l - 6, 22, p - 14, C.drap, 0, 26 + 11, 4, 5, TISSU)
      arrondie(g, m, l, 100, 8, C.bois, 0, 50, arriere + 4, 2, BOIS)
      arrondie(g, m, l - 2, 6, (p - 14) * 0.62, k ?? C.couette, 0, 48 + 3, p * 0.16, 3, TISSU)
      for (const s of [-1, 1]) arrondie(g, m, l / 2 - 14, 12, 36, C.blanc, s * (l / 4 - 2), 48 + 6, arriere + 32, 6, TISSU)
      // Un plaid au pied du lit.
      arrondie(g, m, l + 2, 3, 42, '#c8704b', 0, 48 + 7.5, p / 2 - 36, 1.4, TISSU)
      break
    }
    case 'chevet': {
      arrondie(g, m, l, h, p, k ?? C.bois, 0, h / 2, 0, 1.5, BOIS)
      cylindre(g, m, 6, 3, C.noir, 0, h + 1.5, 0)
      cylindre(g, m, 1, 22, C.noir, 0, h + 13, 0)
      cylindre(g, m, 12, 16, '#efe6d2', 0, h + 30, 0, 8).userData.abatJour = 1
      break
    }
    case 'armoire':
    case 'commode': {
      arrondie(g, m, l, h, p, k ?? C.boisClair, 0, h / 2, 0, 1.5, BOIS)
      if (meuble.type === 'armoire') {
        boite(g, m, 0.8, h - 8, 1, C.bois, 0, h / 2, p / 2 + 0.3)
        for (const s of [-1, 1]) boite(g, m, 2, 20, 2, C.metal, s * 5, h / 2, p / 2 + 1)
      } else {
        for (let i = 1; i < 3; i++) boite(g, m, l - 4, 0.8, 1, C.bois, 0, (h / 3) * i, p / 2 + 0.3)
        for (let i = 0; i < 3; i++) boite(g, m, 14, 2, 2, C.metal, 0, (h / 3) * (i + 0.5), p / 2 + 1)
      }
      break
    }
    case 'dressing': {
      for (const s of [-1, 1]) boite(g, m, 3, h, p, k ?? C.blanc, s * (l / 2 - 1.5), h / 2, 0)
      boite(g, m, l, 3, p, k ?? C.blanc, 0, h - 1.5, 0)
      boite(g, m, l, 3, p, k ?? C.blanc, 0, 30, 0)
      cylindre(g, m, 1.2, l - 6, C.metal, 0, h - 20, 0).rotation.set(0, 0, Math.PI / 2)
      const vetements = ['#3d5a80', '#ee6c4d', '#e0fbfc', '#293241', '#98c1d9', '#c9ada7']
      for (let k = 0; k < 7; k++) boite(g, m, 3, 75 + (k % 3) * 15, p - 12, vetements[k % 6], -l / 2 + 15 + k * ((l - 30) / 6), h - 22 - (75 + (k % 3) * 15) / 2, 0)
      break
    }
    case 'plan_travail': {
      boite(g, m, l, 86, p - 2, k ?? C.blanc, 0, 43, -1)
      boite(g, m, l, 4, p, C.plan, 0, 88, 0)
      boite(g, m, l - 2, 0.8, 1, '#d8d8d4', 0, 60, p / 2 - 1.5)
      break
    }
    case 'evier': {
      boite(g, m, l, 86, p - 2, k ?? C.blanc, 0, 43, -1)
      boite(g, m, l, 4, p, C.plan, 0, 88, 0)
      boite(g, m, l - 2, 0.8, 1, '#d8d8d4', 0, 60, p / 2 - 1.5)
      // La cuve en inox, creusée dans le plan, et le robinet derrière.
      boite(g, m, Math.min(l - 20, 50), 1, p - 22, '#b7bcc1', -l / 6, 90.2, 2)
      boite(g, m, Math.min(l - 20, 46), 1, p - 26, '#8f959b', -l / 6, 90.5, 2)
      cylindre(g, m, 1.6, 24, C.metal, -l / 6, 102, arriere + 7)
      const bec = boite(g, m, 3, 3, 16, C.metal, -l / 6, 113, arriere + 14)
      bec.rotation.x = 0.2
      break
    }
    case 'cuisiniere': {
      boite(g, m, l, 86, p - 2, k ?? C.blanc, 0, 43, -1)
      // La porte vitrée du four et sa poignée.
      boite(g, m, l - 8, 40, 1, '#2b2d30', 0, 42, p / 2 - 1.5)
      boite(g, m, l - 16, 2, 2, C.metal, 0, 66, p / 2)
      // Les plaques : verre noir et quatre foyers.
      boite(g, m, l, 4, p, '#1f2023', 0, 88, 0)
      for (const [dx, dz, r] of [[-1, -1, 9], [1, -1, 7], [-1, 1, 7], [1, 1, 9]] as const)
        cylindre(g, m, r, 0.6, '#3a3c40', (dx * l) / 4.5, 90.3, (dz * p) / 4.5)
      break
    }
    case 'radiateur': {
      // Accroché au mur, 12 cm au-dessus du sol, avec ses ailettes.
      boite(g, m, l, h - 12, p - 4, '#f3f3f0', 0, 12 + (h - 12) / 2, arriere + (p - 4) / 2)
      for (let x = -l / 2 + 5; x <= l / 2 - 5; x += 6) boite(g, m, 2.2, h - 16, 2, '#e8e8e4', x, 12 + (h - 12) / 2, arriere + p - 4 + 1)
      break
    }
    case 'frigo': {
      boite(g, m, l, h, p, '#e6e7e8')
      boite(g, m, l - 2, 0.8, 1, '#b9bcc0', 0, h * 0.62, p / 2 + 0.2)
      boite(g, m, 2, 30, 3, C.metal, l / 2 - 6, h * 0.8, p / 2 + 1.5)
      break
    }
    case 'lave_linge':
    case 'seche_linge':
    case 'lave_vaisselle': {
      boite(g, m, l, h, p, C.blanc)
      if (meuble.type !== 'lave_vaisselle') {
        const hublot = cylindre(g, m, 17, 3, '#4a5560', 0, h * 0.48, p / 2 + 1)
        hublot.rotation.x = Math.PI / 2
      } else boite(g, m, l - 6, 2, 2, C.metal, 0, h - 8, p / 2 + 1)
      break
    }
    case 'douche': {
      boite(g, m, l, 6, p, C.blanc, 0, 3, 0)
      boite(g, m, l, h - 6, 1, C.verre, 0, 6 + (h - 6) / 2, p / 2, { verre: true })
      boite(g, m, 1, h - 6, p, C.verre, l / 2, 6 + (h - 6) / 2, 0, { verre: true })
      cylindre(g, m, 1, h - 20, C.metal, -l / 2 + 8, (h - 20) / 2 + 10, arriere + 4)
      cylindre(g, m, 9, 2, C.metal, -l / 2 + 8, h - 10, arriere + 12)
      break
    }
    case 'baignoire': {
      boite(g, m, l, h, p, C.blanc)
      boite(g, m, l - 12, 2, p - 12, '#cfe3ea', 0, h - 8, 0)
      break
    }
    case 'lavabo': {
      boite(g, m, l, h - 6, p, C.boisClair, 0, (h - 6) / 2, 0)
      boite(g, m, l, 6, p, C.blanc, 0, h - 3, 0)
      boite(g, m, l * 0.8, 60, 2, '#c9dbe3', 0, h + 55, arriere + 1)
      cylindre(g, m, 1.5, 15, C.metal, 0, h + 7, arriere + 8)
      break
    }
    case 'wc': {
      cylindre(g, m, l / 2 - 2, 40, C.blanc, 0, 20, 6, l / 2)
      boite(g, m, l, 38, 18, C.blanc, 0, 40 + 19, arriere + 9)
      boite(g, m, l - 2, 3, p - 22, C.blanc, 0, 41.5, 8)
      break
    }
    case 'velo': {
      for (const s of [-1, 1]) {
        const roue = new THREE.Mesh(new THREE.TorusGeometry(31, 2.4, 10, 36), m(C.noir))
        roue.position.set(s * 54, 33, 0)
        roue.castShadow = true
        g.add(roue)
      }
      const cadre = (x1: number, y1: number, x2: number, y2: number) => {
        const longueur = Math.hypot(x2 - x1, y2 - y1)
        const b = boite(g, m, longueur, 3, 3, '#2f6f8f', (x1 + x2) / 2, (y1 + y2) / 2, 0)
        b.rotation.z = Math.atan2(y2 - y1, x2 - x1)
      }
      cadre(-54, 33, -5, 33)
      cadre(-5, 33, 30, 80)
      cadre(-54, 33, -20, 80)
      cadre(-20, 80, 30, 80)
      cadre(30, 80, 54, 33)
      cadre(-5, 33, -20, 80)
      boite(g, m, 22, 4, 10, C.noir, -22, 88, 0)
      boite(g, m, 4, 4, 48, C.noir, 34, 98, 0)
      break
    }
    case 'plante':
    case 'plante_petite': {
      const pot = Math.min(30, h * 0.35)
      const r = Math.min(l, p) * 0.32
      cylindre(g, m, r * 0.82, pot, C.pot, 0, pot / 2, 0, r)
      const feuillage = new THREE.Mesh(new THREE.IcosahedronGeometry(Math.min(l, p) * 0.55, 1), m(C.vert))
      feuillage.position.set(0, pot + (h - pot) * 0.55, 0)
      feuillage.scale.set(1, (h - pot) / (Math.min(l, p) * 1.1), 1)
      feuillage.castShadow = true
      g.add(feuillage)
      break
    }
    case 'tapis_rond': {
      const r = Math.min(l, p) / 2
      const fond = k ?? C.tapis
      cylindre(g, m, r, 1, fond, 0, 0.5, 0)
      cylindre(g, m, r - 12, 1.2, eclaircir(fond), 0, 0.6, 0)
      break
    }
    case 'rideaux': {
      // Une tringle, et deux pans ouverts de part et d'autre de la fenêtre, plissés.
      const tissu = k ?? '#e6ddcf'
      const z = arriere + RETRAIT + 5
      if (h <= coupe) cylindre(g, m, 1.1, l + 12, C.noir, 0, h - 4, z).rotation.z = Math.PI / 2
      const pan = Math.min(l * 0.3, 70)
      const n = Math.max(4, Math.round(pan / 6))
      const r = pan / n / 1.5
      const haut = Math.min(h - 8, coupe - 1)
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++) {
          const pli = new THREE.Mesh(new THREE.CylinderGeometry(r, r, haut, 12), m(tissu, TISSU))
          pli.position.set(s * (l / 2 - pan + (pan * (i + 0.5)) / n), haut / 2 + 1, z + (i % 2 ? 1.6 : -1.6))
          pli.castShadow = pli.receiveShadow = true
          g.add(pli)
        }
      break
    }
    case 'cadre':
    case 'cadres': {
      const z = arriere + RETRAIT
      const bordure = k ?? '#2b2a28'
      if (meuble.type === 'cadre') affiche(g, m, l, h, 0, bas + h / 2, z, 0, bordure)
      else {
        // Trois cadres : un grand au milieu, deux plus petits de chaque côté.
        const w = (l - 10) / 3.4
        affiche(g, m, w, h * 0.78, -l / 2 + w / 2, bas + h / 2, z, 1, bordure)
        affiche(g, m, w * 1.4, h, -l / 2 + w + 5 + w * 0.7, bas + h / 2, z, 0, bordure)
        affiche(g, m, w, h * 0.78, l / 2 - w / 2, bas + h / 2, z, 2, bordure)
      }
      break
    }
    case 'miroir': {
      const z = arriere + RETRAIT
      const haut = Math.min(h, coupe - bas)
      boite(g, m, l, haut, 2.5, k ?? '#b8925a', 0, bas + haut / 2, z + 1.25)
      boite(g, m, l - 5, haut - (haut < h ? 2.5 : 5), 0.6, '#dbe6ea', 0, bas + haut / 2 - (haut < h ? 1.25 : 0), z + 2.8, { brillant: true })
      break
    }
    case 'etagere_murale': {
      const z = arriere + RETRAIT
      const d = p - RETRAIT
      boite(g, m, l, 2.5, d, k ?? C.boisClair, 0, bas + 1.25, z + d / 2, BOIS)
      for (const s of [-1, 1]) boite(g, m, 2, 9, d - 4, C.noir, s * (l / 2 - 12), bas - 4.5, z + (d - 4) / 2)
      // Quelques livres debout, un vase, une petite plante.
      const livres = ['#b5523b', '#3d6a8a', '#d9b44a', '#5e7d4f']
      for (let i = 0; i < 4; i++) {
        const hl = 17 + ((i * 5) % 7)
        boite(g, m, 3, hl, d - 6, livres[i], -l / 2 + 6 + i * 3.4, bas + 2.5 + hl / 2, z + d / 2)
      }
      cylindre(g, m, 3.5, 14, '#d8c7b0', 2, bas + 9.5, z + d / 2, 2.2)
      cylindre(g, m, 5, 9, C.pot, l / 2 - 12, bas + 7, z + d / 2, 6)
      const feuilles = new THREE.Mesh(new THREE.IcosahedronGeometry(8, 1), m(C.vert))
      feuilles.position.set(l / 2 - 12, bas + 17, z + d / 2)
      feuilles.castShadow = true
      g.add(feuilles)
      break
    }
    case 'applique': {
      const z = arriere + RETRAIT
      const bras = p - RETRAIT - 10
      boite(g, m, 9, 14, 1.5, C.noir, 0, bas + 7, z + 0.75)
      boite(g, m, 1.6, 1.6, bras, C.noir, 0, bas + 8, z + bras / 2)
      cylindre(g, m, 9, 14, k ?? '#efe6d2', 0, bas + 15, z + bras, 6).userData.abatJour = 1.4
      break
    }
    case 'suspension': {
      // Le fil depuis le plafond, l'abat-jour, et l'ampoule dessous.
      const abat = 22
      const fil = Math.max(20, h - abat)
      const y0 = H - fil - abat
      cylindre(g, m, 0.4, fil, C.noir, 0, H - fil / 2, 0)
      cylindre(g, m, 6, 2, C.blanc, 0, H - 1, 0)
      cylindre(g, m, l / 2, abat, k ?? '#3c4a40', 0, y0 + abat / 2, 0, 5)
      const ampoule = new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 12), m('#fff6e6'))
      ampoule.position.set(0, y0 + 2, 0)
      ampoule.userData.abatJour = 6
      g.add(ampoule)
      break
    }
    default:
      boite(g, m, l, h, p, k ?? '#b9aa98')
  }
  return g
}

/** Feuille de porte entrouverte, côté de la pièce à laquelle la porte est rattachée. */
function feuille(o: Ouverture, p: Piece, m: Matieres, hMax: number): THREE.Mesh | null {
  const b = battant(o, p)
  if (!b) return null
  const debut = new THREE.Vector2(b.charniere.x, b.charniere.y)
  const long = new THREE.Vector2(b.fermee.x - b.charniere.x, b.fermee.y - b.charniere.y).normalize()
  const sens = new THREE.Vector2(b.sens.x, b.sens.y)
  // Entrouverte à 70°, du côté où elle s'ouvre.
  const angle = (70 * Math.PI) / 180
  const dir = long.clone().multiplyScalar(Math.cos(angle)).add(sens.multiplyScalar(Math.sin(angle)))
  const h = Math.min(OUVERTURES[o.type].haut - 2, hMax)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.largeur - 4, h, 4), m(o.type === 'porte_entree' ? C.bois : C.blanc))
  const centre = debut.clone().add(dir.clone().multiplyScalar((o.largeur - 4) / 2))
  mesh.position.set(centre.x, h / 2, centre.y)
  mesh.rotation.y = Math.atan2(-dir.y, dir.x)
  mesh.castShadow = true
  return mesh
}

/** Nous deux, à l'échelle : où, et de quelle taille. */
interface Personne {
  prenom: string
  /** En cm. */
  taille: number
  x: number
  y: number
  couleur: string
  /** Tourné de quelques degrés vers l'autre. */
  tour: number
  /** L'étiquette un peu plus haut pour le second, qu'elles ne se cachent pas. */
  rang: number
}

const COULEURS_NOUS = ['#c8704b', '#5f8a7a']

/** Un nom au-dessus d'une tête, toujours face à la caméra. */
function etiquette(texte: string): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  if (g) {
    g.font = '600 60px system-ui, sans-serif'
    const w = Math.min(500, g.measureText(texte).width + 56)
    g.fillStyle = 'rgba(255,255,255,0.92)'
    g.beginPath()
    if (g.roundRect) g.roundRect((512 - w) / 2, 14, w, 100, 50)
    else g.rect((512 - w) / 2, 14, w, 100)
    g.fill()
    g.fillStyle = '#2b2a28'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(texte, 256, 66)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }))
  sprite.scale.set(80, 20, 1)
  sprite.renderOrder = 6
  return sprite
}

/** Une silhouette simple à la bonne taille : de quoi juger une hauteur de plan de travail ou de lit. */
function silhouette(m: Matieres, q: Personne): THREE.Group {
  const g = new THREE.Group()
  const H = q.taille
  const neutre = '#e9e3da'
  const capsule = (r: number, longueur: number, couleur: string, x: number, y: number, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.1, longueur), 6, 14), m(couleur, TISSU))
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    g.add(mesh)
    return mesh
  }
  const jambes = H * 0.5
  const tronc = H * 0.34
  const rJambe = H * 0.04
  for (const s of [-1, 1]) capsule(rJambe, jambes - 2 * rJambe, '#3d4452', s * H * 0.052, jambes / 2)
  const rTronc = H * 0.1
  capsule(rTronc, tronc - 2 * rTronc, q.couleur, 0, jambes + tronc / 2).scale.z = 0.6
  const rBras = H * 0.03
  for (const s of [-1, 1]) {
    const bras = capsule(rBras, H * 0.3, q.couleur, s * (rTronc + rBras + 1), jambes + tronc - H * 0.17)
    bras.rotation.z = s * 0.06
  }
  cylindre(g, m, H * 0.025, H * 0.04, neutre, 0, jambes + tronc + H * 0.01, 0)
  const rTete = H * 0.065
  const tete = new THREE.Mesh(new THREE.SphereGeometry(rTete, 24, 16), m(neutre))
  tete.position.set(0, H - rTete, 0)
  tete.scale.set(0.9, 1.05, 0.95)
  tete.castShadow = true
  g.add(tete)
  const nom = etiquette(`${q.prenom} · ${(q.taille / 100).toFixed(2).replace('.', ',')} m`)
  nom.position.set(0, H + 22 + q.rang * 16, 0)
  g.add(nom)
  g.position.set(q.x, 0, q.y)
  g.rotation.y = q.tour
  return g
}

/** Lumière chaude d'ampoule (2 700 K). */
const AMPOULE = '#ffd49a'

function construire(plan: Plan, mursBas: boolean, m: Matieres, plafond = false, soleil = false, soir = false, gens: Personne[] = []): THREE.Group {
  const g = new THREE.Group()
  const H = plan.hauteur ?? HAUTEUR
  const coupe = mursBas ? MURS_BAS : H

  const pieces = liste(plan.pieces)
  const meubles = liste(plan.meubles)
  for (const p of pieces) {
    const teinte = (p.revetement && REVETEMENTS[p.revetement]?.couleur) ?? TYPES_PIECE[p.type]?.sol3d ?? '#bbb'
    const motif = motifDu(p)
    const sol = boite(g, m, p.l, 2, p.p, teinte, p.x + p.l / 2, -1, p.y + p.p / 2)
    sol.material = m(teinte, { sol: motif })
    aLEchelle(sol.geometry, p.l, p.p, MOTIF_CM[motif])
    sol.castShadow = false
    sol.userData.sol = true
    // Plafond, seulement à hauteur d'yeux (vu de dessus, il cacherait tout).
    if (plafond && p.type !== 'balcon') {
      const haut = boite(g, m, p.l + EPAISSEUR, 2, p.p + EPAISSEUR, '#e9e6df', p.x + p.l / 2, H + 1, p.y + p.p / 2)
      // Éclairé à plat : par en dessous, la lumière du ciel le rendrait brun. Le soir, ce sont les plafonniers qui l'éclairent.
      haut.material = soir ? m('#e9e6df') : m('#e9e6df', { mat: true })
      // Au soleil, le plafond arrête la lumière : elle n'entre que par les fenêtres.
      haut.castShadow = soleil
      haut.receiveShadow = false
    } else if (soleil && p.type !== 'balcon') ecran(g, m, p.l + EPAISSEUR, 2, p.p + EPAISSEUR, p.x + p.l / 2, H + 1, p.y + p.p / 2)
    // Le soir : un plafonnier au milieu de chaque pièce, plus fort dans les grandes (sauf si l'on y a mis une suspension).
    const suspendue = meubles.some((x) => x.type === 'suspension' && x.x >= p.x && x.x <= p.x + p.l && x.y >= p.y && x.y <= p.y + p.p)
    if (soir && !suspendue && p.type !== 'balcon' && p.l * p.p >= 15000) {
      const lampe = new THREE.PointLight(AMPOULE, 5 + (p.l * p.p) / 40000, 0, 2)
      // Un peu sous le plafond : la lumière d'un plafonnier part vers le bas.
      lampe.position.set(p.x + p.l / 2, H - 60, p.y + p.p / 2)
      g.add(lampe)
      if (plafond) {
        const globe = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 4, 24), m('#fff3dc', { lumineux: true }))
        globe.position.set(p.x + p.l / 2, H - 2, p.y + p.p / 2)
        g.add(globe)
      }
    }
  }

  for (const w of murs(plan)) {
    const z1 = w.z1
    const z2 = Math.min(w.z2, coupe)
    const longueur = w.b - w.a + (w.z1 === 0 ? EPAISSEUR : 0)
    const milieu = (w.a + w.b) / 2
    const [l, p, x, z] = w.o === 'h' ? [longueur, EPAISSEUR, milieu, w.c] : [EPAISSEUR, longueur, w.c, milieu]
    // Au soleil, le haut des murs coupés (linteaux compris) fait quand même son ombre.
    const z3 = Math.max(w.z1, z2)
    if (soleil && w.z2 - z3 >= 1) ecran(g, m, l, w.z2 - z3, p, x, (z3 + w.z2) / 2, z)
    if (z2 - z1 < 1) continue
    boite(g, m, l, z2 - z1, p, C.mur, x, (z1 + z2) / 2, z)
    // Plinthe au pied du mur, qui dépasse d'un centimètre et demi de chaque côté.
    if (z1 === 0 && z2 > 10) {
      const plinthe = boite(g, m, l + 3, 8, p + 3, C.plinthe, x, 4, z)
      plinthe.castShadow = false
    }
    // Tranche sombre en haut des murs coupés, comme sur une maquette.
    if (z2 < w.z2) boite(g, m, l + 0.2, 1, p + 0.2, C.coupe, x, z2 + 0.5, z).castShadow = false
    // Peinture : une fine couche sur la face intérieure, pour chaque pièce qui longe ce mur.
    for (const pc of pieces) {
      if (!pc.mur) continue
      const [debut, fin, face] =
        w.o === 'h'
          ? [pc.x, pc.x + pc.l, Math.abs(pc.y - w.c) < 1 ? 1 : Math.abs(pc.y + pc.p - w.c) < 1 ? -1 : 0]
          : [pc.y, pc.y + pc.p, Math.abs(pc.x - w.c) < 1 ? 1 : Math.abs(pc.x + pc.l - w.c) < 1 ? -1 : 0]
      const a = Math.max(w.a, debut)
      const b = Math.min(w.b, fin)
      if (!face || b - a < 1) continue
      const position = w.c + face * (EPAISSEUR / 2 + 0.3)
      const couche =
        w.o === 'h'
          ? boite(g, m, b - a, z2 - z1, 0.6, pc.mur, (a + b) / 2, (z1 + z2) / 2, position)
          : boite(g, m, 0.6, z2 - z1, b - a, pc.mur, position, (z1 + z2) / 2, (a + b) / 2)
      couche.castShadow = false
    }
  }

  for (const o of liste(plan.ouvertures)) {
    const p = plan.pieces?.[o.piece]
    if (!p) continue
    const porte = feuille(o, p, m, coupe)
    if (porte) g.add(porte)
    if (o.type === 'fenetre' || o.type === 'porte_fenetre') {
      const t = OUVERTURES[o.type]
      const haut = Math.min(t.haut, coupe)
      if (haut - t.bas < 2) continue
      const l = ligneOuverture(o, p)
      const milieu = (l.a + l.b) / 2
      const [lx, lz, x, z] = l.o === 'h' ? [o.largeur, 2, milieu, l.c] : [2, o.largeur, l.c, milieu]
      boite(g, m, lx, haut - t.bas, lz, C.verre, x, (t.bas + haut) / 2, z, { verre: true })
      // Le cadre et le montant entre les deux vantaux : ils font leur ombre au soleil.
      const ep = 5
      const barre = (long: number, h: number, le: number, y: number) =>
        l.o === 'h' ? boite(g, m, long, h, 7, C.cadre, le, y, l.c) : boite(g, m, 7, h, long, C.cadre, l.c, y, le)
      barre(ep, haut - t.bas, l.a + ep / 2, (t.bas + haut) / 2)
      barre(ep, haut - t.bas, l.b - ep / 2, (t.bas + haut) / 2)
      barre(o.largeur, ep, milieu, t.bas + ep / 2)
      if (t.haut <= coupe) barre(o.largeur, ep, milieu, t.haut - ep / 2)
      if (o.largeur >= 80) barre(4, haut - t.bas, milieu, (t.bas + haut) / 2)
    }
  }

  for (const meuble of meubles) {
    // Murs coupés : ce qui est accroché au-dessus de la coupe disparaît avec eux.
    const sorte = modele(meuble.type as TypeMeuble)
    if (sorte.accroche && (sorte.accroche === 'plafond' ? H - meuble.h : (sorte.bas ?? 0)) >= coupe) continue
    const objet = modele3d(meuble, m, H, coupe)
    // Le soir, les lampes sont allumées : l'abat-jour brille, et éclaire autour de lui.
    if (soir) {
      const lampes: THREE.PointLight[] = []
      objet.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !o.userData.abatJour) return
        o.material = m('#ffd89a', { lumineux: true })
        const lampe = new THREE.PointLight(AMPOULE, o.userData.abatJour as number, 0, 2)
        lampe.position.copy(o.position)
        lampes.push(lampe)
      })
      for (const lampe of lampes) objet.add(lampe)
    }
    objet.position.set(meuble.x, 0, meuble.y)
    objet.rotation.y = (-meuble.rot * Math.PI) / 180
    objet.userData.meuble = meuble.id
    g.add(objet)
  }
  for (const q of gens) g.add(silhouette(m, q))
  return g
}

function liberer(o: THREE.Object3D) {
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) x.geometry.dispose()
    // Les étiquettes ont chacune leur image.
    if (x instanceof THREE.Sprite) {
      x.material.map?.dispose()
      x.material.dispose()
    }
  })
}

function vider(g: THREE.Group) {
  for (const enfant of [...g.children]) {
    liberer(enfant)
    g.remove(enfant)
  }
}

interface Moteur {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  soleil: THREE.DirectionalLight
  ciel: THREE.HemisphereLight
  racine: THREE.Group
  matieres: Map<string, THREE.Material>
  m: Matieres
  /** Par-dessus le logement : le meuble qu'on apporte et son emprise au sol. */
  calque: THREE.Group
  libre: THREE.Material
  occupe: THREE.Material
  rendre: () => void
  /** Couleur de fond de la page, reprise par la scène. */
  fond: string
}

/** L'emprise au sol du meuble qu'on fait glisser : verte si la place est libre, rouge sinon. */
function montrerEmprise(e: Moteur, meuble: Meuble, libre: boolean) {
  for (const c of [...e.calque.children])
    if (c.userData.emprise) {
      liberer(c)
      e.calque.remove(c)
    }
  for (const b of emprises(meuble)) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.x2 - b.x1 + 8, 0.6, b.y2 - b.y1 + 8), libre ? e.libre : e.occupe)
    mesh.position.set((b.x1 + b.x2) / 2, 0.5, (b.y1 + b.y2) / 2)
    mesh.userData.emprise = true
    mesh.renderOrder = 5
    e.calque.add(mesh)
  }
}

// --- Vignettes du catalogue ---------------------------------------------------------

/** Chaque meuble du catalogue en petite image, dessinée une fois par visite. */
const VIGNETTES = new Map<TypeMeuble, string>()

/** Un petit studio photo, le temps de dessiner les vignettes. */
function studio() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(160, 160, false)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#a89f92', 1.9))
  const lumiere = new THREE.DirectionalLight('#fff6e8', 2.4)
  lumiere.position.set(-1.5, 3, 2)
  scene.add(lumiere)
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100)
  const cache = new Map<string, THREE.Material>()
  const m = fabrique(renderer, cache)
  return {
    photo(type: TypeMeuble): string {
      const objet = modele3d({ ...nouveauMeuble(type, 0, 0), id: 'vignette' }, m)
      objet.scale.setScalar(0.01)
      scene.add(objet)
      const boule = new THREE.Box3().setFromObject(objet).getBoundingSphere(new THREE.Sphere())
      // De trois quarts, un peu de haut ; un tapis, presque de dessus.
      const plat = CATALOGUE[type].h < 10
      const dir = new THREE.Vector3(plat ? 0.4 : 0.85, plat ? 1.6 : 0.62, 1.2).normalize()
      const recul = boule.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))
      camera.position.copy(boule.center).addScaledVector(dir, recul * 0.92)
      camera.lookAt(boule.center)
      renderer.render(scene, camera)
      const url = renderer.domElement.toDataURL('image/png')
      scene.remove(objet)
      liberer(objet)
      return url
    },
    ranger() {
      jeterMatieres(cache)
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

const RAYONS: { id: Categorie; icone: string }[] = [
  { id: 'Déco', icone: '🖼️' },
  { id: 'Salon', icone: '🛋️' },
  { id: 'Chambre', icone: '🛏️' },
  { id: 'Cuisine', icone: '🍳' },
  { id: 'Salle de bain', icone: '🛁' },
  { id: 'Divers', icone: '📦' },
]

/** Milieu de la première porte ou du premier passage qui mène à la pièce, ou null. */
function porteDe(plan: Plan, piece: Piece): { x: number; y: number } | null {
  for (const o of liste(plan.ouvertures)) {
    if (o.type === 'fenetre' || o.type === 'porte_fenetre') continue
    const p = plan.pieces?.[o.piece]
    if (!p) continue
    const l = ligneOuverture(o, p)
    const milieu = (l.a + l.b) / 2
    if (l.o === 'h' && milieu >= piece.x && milieu <= piece.x + piece.l && (Math.abs(l.c - piece.y) < 1 || Math.abs(l.c - piece.y - piece.p) < 1))
      return { x: milieu, y: l.c }
    if (l.o === 'v' && milieu >= piece.y && milieu <= piece.y + piece.p && (Math.abs(l.c - piece.x) < 1 || Math.abs(l.c - piece.x - piece.l) < 1))
      return { x: l.c, y: milieu }
  }
  return null
}

/**
 * Où se tenir pour voir la pièce : à 45 cm d'un coin, le plus près de la porte,
 * pas dans un grand meuble ; on regarde vers le coin opposé.
 */
function coinDeVue(plan: Plan, piece: Piece): { x: number; y: number; vx: number; vy: number } {
  const R = 45
  const porte = porteDe(plan, piece) ?? { x: piece.x, y: piece.y + piece.p }
  const grands = liste(plan.meubles)
    .filter((m) => m.h > 120)
    .flatMap(emprises)
  const coins = [
    { x: piece.x + R, y: piece.y + R },
    { x: piece.x + piece.l - R, y: piece.y + R },
    { x: piece.x + R, y: piece.y + piece.p - R },
    { x: piece.x + piece.l - R, y: piece.y + piece.p - R },
  ].sort((a, b) => Math.hypot(a.x - porte.x, a.y - porte.y) - Math.hypot(b.x - porte.x, b.y - porte.y))
  const libre = coins.find((c) => !grands.some((b) => c.x > b.x1 - 20 && c.x < b.x2 + 20 && c.y > b.y1 - 20 && c.y < b.y2 + 20)) ?? coins[0]
  const cx = piece.x + piece.l / 2
  const cy = piece.y + piece.p / 2
  return { x: libre.x, y: libre.y, vx: cx - libre.x, vy: cy - libre.y }
}

function webgl(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Les jours proposés pour suivre le soleil : l'hiver de l'emménagement, puis le printemps et l'été. */
const SAISONS = [
  { id: 'hiver', label: 'Hiver', date: '21 déc.', annee: 2026, mois: 11, jour: 21, heure: 11 },
  { id: 'printemps', label: 'Printemps', date: '21 mars', annee: 2027, mois: 2, jour: 21, heure: 11 },
  { id: 'ete', label: 'Été', date: '21 juin', annee: 2027, mois: 5, jour: 21, heure: 14 },
] as const

type Saison = (typeof SAISONS)[number]

/** Les huit directions disposées comme sur une boussole, le centre vide. */
const ROSE = ['NO', 'N', 'NE', 'O', '', 'E', 'SO', 'S', 'SE']

export default function Plan3D({
  plan,
  onNord,
  exposition,
  selection = null,
  onSelection,
  onDeplacer,
  meubler = false,
  onMeubler,
  onAjouter,
  cout,
  nous,
  outils,
  info,
  onFermerInfo,
}: {
  plan: Plan
  onNord?: (nord: number) => void
  /** Vers où donne le séjour (mesuré en visite ou lu dans l'annonce), pour le proposer. */
  exposition?: { deg: number; source: 'visite' | 'annonce' } | null
  /** Le meuble choisi, entouré dans la vue. */
  selection?: string | null
  onSelection?: (id: string | null) => void
  /** Un meuble glissé au sol : sa nouvelle position (centre, en cm). */
  onDeplacer?: (id: string, x: number, y: number) => void
  /** Le catalogue en images, ouvert en bas de la vue. */
  meubler?: boolean
  onMeubler?: (ouvert: boolean) => void
  /** Un meuble du catalogue : posé là où on l'a lâché (exact), ou à trouver près de `ou`. */
  onAjouter?: (type: TypeMeuble, ou?: { x: number; y: number }, exact?: boolean) => void
  /** Ce que coûtent les meubles posés. */
  cout?: CoutPlan
  /** Nous deux : prénom et taille (cm), pour se voir à l'échelle. */
  nous?: { prenom: string; taille?: number }[]
  /** En plein écran : les boutons du meuble choisi (tourner, retirer…). */
  outils?: React.ReactNode
  /** Un message à lire sur la vue (« Pas de place libre pour… »), qu'on ferme d'un geste. */
  info?: string | null
  onFermerInfo?: () => void
}) {
  const hote = useRef<HTMLDivElement>(null)
  const [vue, setVue] = useState<'ensemble' | 'yeux'>('ensemble')
  /** À hauteur d'yeux : la pièce où se placer (n : pour s'y replacer en la touchant à nouveau). */
  const [ou, setOu] = useState<{ id: string; n: number } | null>(null)
  const [mursBas, setMursBas] = useState(true)
  // Suivre le soleil : le jour choisi et l'heure (décimale, heure de Paris).
  const [soleil, setSoleil] = useState<{ saison: Saison; heure: number } | null>(null)
  /** Le soir : nuit dehors, plafonniers et lampadaires allumés. */
  const [soir, setSoir] = useState(false)
  const [orienter, setOrienter] = useState(false)
  /** Nous deux dans la pièce, à l'échelle. */
  const [gensVisibles, setGensVisibles] = useState(false)
  /** La 3D sur tout l'écran du téléphone. */
  const [plein, setPlein] = useState(false)
  const [detailCout, setDetailCout] = useState(false)
  const [lecture, setLecture] = useState(false)
  const moteur = useRef<Moteur | null>(null)
  const [rayon, setRayon] = useState<Categorie>('Salon')
  const [, setVignettes] = useState(0)
  /** Ce qui gêne là où l'on pose le meuble (emprise rouge), en quelques mots. */
  const [alerte, setAlerte] = useState<string | null>(null)
  const bac = useRef<HTMLDivElement>(null)
  const volant = useRef<HTMLImageElement>(null)
  // Un meuble sorti du catalogue : il suit le doigt jusqu'à sa place.
  const sortie = useRef<{ neuf: Meuble; pointeur: number; x: number; y: number; partie: boolean; pose: { x: number; y: number } | null; objet: THREE.Group | null } | null>(null)
  const vientDeGlisser = useRef(false)
  const [erreur] = useState(() => (webgl() ? null : 'Ce téléphone ne sait pas afficher la 3D (WebGL indisponible).'))
  // Le plan le plus récent, pour la caméra qui ne se recentre pas à chaque meuble déplacé.
  const dernierPlan = useRef(plan)
  const rappels = useRef({ onSelection, onDeplacer })
  useEffect(() => {
    dernierPlan.current = plan
    rappels.current = { onSelection, onDeplacer }
  })
  // Le contour du meuble choisi, à suivre pendant qu'on le fait glisser.
  const contour = useRef<THREE.BoxHelper | null>(null)
  const modifiable = !!onDeplacer
  const clePieces = liste(plan.pieces)
    .map((p) => `${p.x},${p.y},${p.l},${p.p}`)
    .join(';')
  const nord = plan.nord
  const suivreSoleil = soleil != null && nord != null
  const saison = soleil?.saison ?? null
  const heure = soleil?.heure ?? 12
  const journee = useMemo(() => (saison ? leverCoucher(saison.annee, saison.mois, saison.jour) : null), [saison])
  const position = useMemo(
    () => (suivreSoleil && saison ? positionSoleil(instantParis(saison.annee, saison.mois, saison.jour, heure)) : null),
    [suivreSoleil, saison, heure],
  )

  // Nous deux : dans la pièce où l'on se tient à hauteur d'yeux, sinon dans la plus grande.
  const clePlan = JSON.stringify([plan.pieces, plan.meubles, plan.ouvertures])
  const gens = useMemo<Personne[]>(() => {
    if (!gensVisibles || !nous?.length) return []
    const pieces = liste(plan.pieces).sort((a, c) => c.l * c.p - a.l * a.p)
    const piece = (vue === 'yeux' && ou && plan.pieces?.[ou.id]) || pieces[0]
    if (!piece) return []
    const places = placesDebout(plan, piece, nous.length)
    return places.map((p, i) => ({
      prenom: nous[i].prenom,
      taille: nous[i].taille && nous[i].taille > 100 ? nous[i].taille : 170,
      x: p.x,
      y: p.y,
      couleur: COULEURS_NOUS[i % COULEURS_NOUS.length],
      tour: places.length > 1 ? (p.x < places[1 - i].x ? 0.35 : -0.35) : 0,
      rang: i,
    }))
    // Recalculées quand le plan change vraiment, pas à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gensVisibles, nous, clePlan, vue, ou])

  // Plein écran : la page ne défile plus derrière, Échap pour en sortir.
  useEffect(() => {
    if (!plein) return
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && setPlein(false)
    window.addEventListener('keydown', touche)
    return () => {
      document.body.style.overflow = avant
      window.removeEventListener('keydown', touche)
    }
  }, [plein])

  // Moteur : créé une fois.
  useEffect(() => {
    const el = hote.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)
    renderer.domElement.style.touchAction = 'none'

    const fond = getComputedStyle(document.documentElement).getPropertyValue('--color-paper').trim() || '#faf9f7'
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(fond)
    const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 200)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = false
    controls.maxPolarAngle = Math.PI / 2 - 0.08

    const ciel = new THREE.HemisphereLight('#ffffff', '#a89f92', 1.6)
    scene.add(ciel)
    const soleil = new THREE.DirectionalLight('#fff6e8', 2.2)
    soleil.castShadow = true
    soleil.shadow.mapSize.set(2048, 2048)
    soleil.shadow.bias = -0.0005
    soleil.shadow.normalBias = 0.02
    scene.add(soleil, soleil.target)

    // Le sol autour du logement : un ton plus sombre que le fond, ou plus clair en mode sombre.
    const teinteFond = new THREE.Color(fond)
    const clair = teinteFond.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: teinteFond.clone().offsetHSL(0, 0, clair ? -0.04 : 0.1), roughness: 1 }))
    sol.rotation.x = -Math.PI / 2
    sol.position.y = -0.021
    sol.receiveShadow = true
    scene.add(sol)

    const racine = new THREE.Group()
    racine.scale.setScalar(0.01)
    scene.add(racine)

    const calque = new THREE.Group()
    calque.scale.setScalar(0.01)
    scene.add(calque)
    // Dessinées par-dessus tout : l'emprise se voit même sous le meuble qu'on porte.
    const libre = new THREE.MeshBasicMaterial({ color: '#2f9e5a', transparent: true, opacity: 0.38, depthWrite: false, depthTest: false })
    const occupe = new THREE.MeshBasicMaterial({ color: '#e04444', transparent: true, opacity: 0.5, depthWrite: false, depthTest: false })

    const matieres = new Map<string, THREE.Material>()
    const m = fabrique(renderer, matieres)
    const rendre = () => renderer.render(scene, camera)
    controls.addEventListener('change', rendre)

    const taille = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / Math.max(h, 1)
      camera.updateProjectionMatrix()
      rendre()
    }
    const obs = new ResizeObserver(taille)
    obs.observe(el)
    moteur.current = { renderer, scene, camera, controls, soleil, ciel, racine, matieres, m, calque, libre, occupe, rendre, fond }
    taille()

    return () => {
      obs.disconnect()
      controls.dispose()
      liberer(scene)
      jeterMatieres(matieres)
      libre.dispose()
      occupe.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      moteur.current = null
    }
  }, [])

  // Contenu : reconstruit à chaque changement du plan.
  useEffect(() => {
    const e = moteur.current
    if (!e) return
    vider(e.racine)
    e.racine.add(construire(plan, vue === 'ensemble' && mursBas, e.m, vue === 'yeux', suivreSoleil, soir, gens))
    e.rendre()
  }, [plan, mursBas, vue, suivreSoleil, soir, gens])

  // Le meuble choisi : un contour de la couleur de l'application.
  useEffect(() => {
    const e = moteur.current
    if (!e || !selection) return
    let objet: THREE.Object3D | null = null
    e.racine.traverse((o) => {
      if (o.userData.meuble === selection) objet = o
    })
    if (!objet) return
    e.racine.updateMatrixWorld(true)
    const couleur = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim() || '#2f6f4f'
    const aide = new THREE.BoxHelper(objet, couleur)
    const mat = aide.material as THREE.LineBasicMaterial
    mat.depthTest = false
    mat.transparent = true
    aide.renderOrder = 10
    e.scene.add(aide)
    contour.current = aide
    e.rendre()
    return () => {
      e.scene.remove(aide)
      aide.geometry.dispose()
      mat.dispose()
      contour.current = null
      e.rendre()
    }
  }, [selection, plan, mursBas, vue, suivreSoleil])

  // Toucher un meuble le choisit ; le faire glisser le déplace au sol.
  useEffect(() => {
    const e = moteur.current
    if (!e || !modifiable) return
    const canvas = e.renderer.domElement
    const rayon = new THREE.Raycaster()
    const sol = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const viser = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      rayon.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), e.camera)
    }
    const auSol = () => rayon.ray.intersectPlane(sol, new THREE.Vector3())
    /** Le meuble sous le doigt, s'il est la première chose visible touchée (pas derrière un mur). */
    const meubleSous = (): THREE.Object3D | null => {
      const visible = (o: THREE.Object3D) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | undefined
        return !!mat && mat.colorWrite !== false && !mat.transparent
      }
      const touche = rayon.intersectObjects(e.racine.children, true).find((t) => visible(t.object))
      let o: THREE.Object3D | null = touche?.object ?? null
      while (o && !o.userData.meuble) o = o.parent
      return o
    }
    let prise: { objet: THREE.Object3D; pointeur: number; depart: { x: number; y: number }; p0: THREE.Vector3; x0: number; z0: number; r0: number; bouge: boolean } | null =
      null
    let vide: { pointeur: number; x: number; y: number } | null = null
    const lacher = (annuler: boolean) => {
      if (!prise) return
      if (annuler) {
        prise.objet.position.set(prise.x0, 0, prise.z0)
        prise.objet.rotation.y = prise.r0
      }
      vider(e.calque)
      setAlerte(null)
      contour.current?.update()
      e.controls.enabled = true
      prise = null
      e.rendre()
    }
    const bas = (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return
      // Un deuxième doigt : on revient au zoom et à la rotation.
      if (prise) return lacher(true)
      viser(ev)
      const objet = meubleSous()
      const p0 = objet && auSol()
      if (!objet || !p0) {
        vide = { pointeur: ev.pointerId, x: ev.clientX, y: ev.clientY }
        return
      }
      vide = null
      // Avant OrbitControls (écouteur en capture) : la vue ne tourne pas pendant qu'on déplace.
      e.controls.enabled = false
      prise = { objet, pointeur: ev.pointerId, depart: { x: ev.clientX, y: ev.clientY }, p0, x0: objet.position.x, z0: objet.position.z, r0: objet.rotation.y, bouge: false }
      canvas.setPointerCapture(ev.pointerId)
    }
    const bouge = (ev: PointerEvent) => {
      if (!prise || ev.pointerId !== prise.pointeur) return
      if (!prise.bouge && Math.hypot(ev.clientX - prise.depart.x, ev.clientY - prise.depart.y) < 6) return
      prise.bouge = true
      viser(ev)
      const p = auSol()
      if (!p) return
      const x = prise.x0 + (p.x - prise.p0.x) * 100
      const y = prise.z0 + (p.z - prise.p0.z) * 100
      // Aimanté contre les murs dès maintenant : on voit où il se posera, et si la place est libre.
      const plan = dernierPlan.current
      const meuble = plan.meubles?.[prise.objet.userData.meuble as string]
      // Un cadre, des rideaux : dos au mur le plus proche.
      const pos = meuble ? aimanter(plan, meuble, x, y) : { x, y, rot: 0 as const }
      prise.objet.position.x = pos.x
      prise.objet.position.z = pos.y
      if (meuble) prise.objet.rotation.y = (-pos.rot * Math.PI) / 180
      if (meuble) {
        const ici = { ...meuble, ...pos }
        const k = gene(plan, ici)
        montrerEmprise(e, ici, !k)
        setAlerte(k)
      }
      contour.current?.update()
      e.rendre()
    }
    const haut = (ev: PointerEvent) => {
      if (prise && ev.pointerId === prise.pointeur) {
        const { objet, bouge: aBouge } = prise
        const id = objet.userData.meuble as string
        lacher(false)
        // Ni marche (à hauteur d'yeux) ni autre geste : c'était pour le meuble.
        ev.stopImmediatePropagation()
        if (aBouge) rappels.current.onDeplacer?.(id, Math.round(objet.position.x), Math.round(objet.position.z))
        else rappels.current.onSelection?.(id)
        return
      }
      if (vide && ev.pointerId === vide.pointeur && Math.hypot(ev.clientX - vide.x, ev.clientY - vide.y) < 8) rappels.current.onSelection?.(null)
      vide = null
    }
    const annule = () => lacher(true)
    canvas.addEventListener('pointerdown', bas, { capture: true })
    canvas.addEventListener('pointermove', bouge)
    canvas.addEventListener('pointerup', haut, { capture: true })
    canvas.addEventListener('pointercancel', annule)
    return () => {
      lacher(true)
      canvas.removeEventListener('pointerdown', bas, { capture: true })
      canvas.removeEventListener('pointermove', bouge)
      canvas.removeEventListener('pointerup', haut, { capture: true })
      canvas.removeEventListener('pointercancel', annule)
    }
  }, [modifiable])

  // Les vignettes du catalogue : le rayon ouvert d'abord, quelques-unes par image pour ne rien figer.
  useEffect(() => {
    if (!meubler) return
    const ordre = (Object.keys(CATALOGUE) as TypeMeuble[])
      .filter((t) => !VIGNETTES.has(t))
      .sort((a, b) => Number(CATALOGUE[b].categorie === rayon) - Number(CATALOGUE[a].categorie === rayon))
    if (!ordre.length) return
    let atelier: ReturnType<typeof studio> | null
    try {
      atelier = studio()
    } catch {
      return
    }
    let i = 0
    let id = requestAnimationFrame(function pas() {
      if (!atelier) return
      const fin = performance.now() + 14
      while (i < ordre.length && performance.now() < fin) {
        VIGNETTES.set(ordre[i], atelier.photo(ordre[i]))
        i++
      }
      setVignettes((n) => n + 1)
      if (i < ordre.length) id = requestAnimationFrame(pas)
      else {
        atelier.ranger()
        atelier = null
      }
    })
    return () => {
      cancelAnimationFrame(id)
      atelier?.ranger()
    }
  }, [meubler, rayon])

  // Caméra : vue d'ensemble ou à hauteur d'yeux.
  useEffect(() => {
    const e = moteur.current
    if (!e) return
    const plan = dernierPlan.current
    const b = bornes(plan) ?? { x1: 0, y1: 0, x2: 500, y2: 400 }
    const cx = (b.x1 + b.x2) / 200
    const cz = (b.y1 + b.y2) / 200
    const { camera, controls } = e
    // Champ de vision plus large à hauteur d'yeux, comme quand on entre dans une pièce.
    camera.fov = vue === 'yeux' ? 72 : 45
    camera.updateProjectionMatrix()

    if (vue === 'ensemble') {
      controls.minPolarAngle = 0
      controls.maxPolarAngle = Math.PI / 2 - 0.08
      controls.enableZoom = true
      controls.enablePan = true
      controls.minDistance = 1.5
      controls.maxDistance = 40
      controls.rotateSpeed = 1
      controls.target.set(cx, 0, cz)
      // Recul calculé pour que tout le logement tienne, même sur un écran en hauteur.
      const demi = THREE.MathUtils.degToRad(camera.fov / 2)
      const largeur = (b.x2 - b.x1) / 100
      const profondeur = (b.y2 - b.y1) / 100
      const recul = 1.15 * Math.max((largeur / 2) / (Math.tan(demi) * camera.aspect), (profondeur * 0.85 + 1.5) / 2 / Math.tan(demi))
      camera.position.copy(new THREE.Vector3(0.12, 1.15, 0.85).normalize().multiplyScalar(recul).add(new THREE.Vector3(cx, 0, cz)))
    } else {
      // Comme une photo d'agence : dans un coin de la pièce choisie (la plus grande au
      // départ), celui le plus près de sa porte, regard vers le coin opposé.
      const grande = (ou && plan.pieces?.[ou.id]) || liste(plan.pieces).sort((a, c) => c.l * c.p - a.l * a.p)[0]
      const vue3 = grande ? coinDeVue(plan, grande) : null
      const [px, pz, vx, vz] = vue3 ? [vue3.x / 100, vue3.y / 100, vue3.vx, vue3.vy] : [cx, cz + 2, 0, -1]
      controls.minPolarAngle = 0.35
      controls.maxPolarAngle = Math.PI - 0.35
      controls.enableZoom = false
      controls.enablePan = false
      controls.minDistance = 0.01
      controls.maxDistance = 0.01
      controls.rotateSpeed = -0.5
      camera.position.set(px, 1.6, pz)
      const n = Math.hypot(vx, vz) || 1
      controls.target.set(px + (vx / n) * 0.01, 1.6, pz + (vz / n) * 0.01)
    }
    controls.update()
    e.rendre()
    // Recentrer seulement quand on change de vue, de pièce ou de pièces, pas à chaque meuble déplacé.
  }, [vue, clePieces, ou])

  // Lumière : un soleil d'atelier par défaut, ou le vrai soleil de Lille au jour et à l'heure choisis.
  useEffect(() => {
    const e = moteur.current
    if (!e) return
    const b = bornes(dernierPlan.current) ?? { x1: 0, y1: 0, x2: 500, y2: 400 }
    const cx = (b.x1 + b.x2) / 200
    const cz = (b.y1 + b.y2) / 200
    const taille = Math.max(b.x2 - b.x1, b.y2 - b.y1) / 100
    const { soleil: lumiere, ciel } = e
    let dir = new THREE.Vector3(-0.6, 1.4, 0.9).normalize()
    if (position) {
      const v = versLeSoleil(position, nord ?? 0)
      dir = new THREE.Vector3(v.x, v.z, v.y)
      // Bas sur l'horizon, le soleil est plus doux et plus orangé.
      const force = Math.max(0, Math.min(1, Math.sin((position.hauteur * Math.PI) / 180) * 4))
      lumiere.intensity = 3.6 * force
      lumiere.color.set('#ffc98f').lerp(new THREE.Color('#fff4e2'), Math.min(1, Math.max(0, position.hauteur / 25)))
      ciel.intensity = position.hauteur > 0 ? 1.25 : 0.6
    } else if (soir) {
      // Nuit d'hiver : presque plus rien dehors, la lumière vient des lampes.
      lumiere.intensity = 0
      ciel.intensity = 0.18
    } else {
      lumiere.intensity = 2.2
      lumiere.color.set('#fff6e8')
      ciel.intensity = 1.6
    }
    e.scene.background = new THREE.Color(soir ? '#1b1f29' : e.fond)
    // Soleil éteint : inutile de calculer ses ombres.
    lumiere.castShadow = !soir
    lumiere.position.set(cx + dir.x * taille * 2, Math.max(0.2, dir.y) * taille * 2, cz + dir.z * taille * 2)
    lumiere.target.position.set(cx, 0, cz)
    const ombre = lumiere.shadow.camera
    ombre.left = ombre.bottom = -taille * 0.9
    ombre.right = ombre.top = taille * 0.9
    ombre.near = 0.1
    ombre.far = taille * 4.5
    ombre.updateProjectionMatrix()
    e.rendre()
  }, [vue, clePieces, position, nord, soir])

  // « Toute la journée » : l'heure défile du lever au coucher en une dizaine de secondes.
  useEffect(() => {
    if (!lecture || !saison || !journee) return
    let avant = performance.now()
    let id = requestAnimationFrame(function pas(t) {
      const dt = (t - avant) / 1000
      avant = t
      let fini = false
      setSoleil((s) => {
        if (!s) return s
        const heure = s.heure + ((journee.coucher - journee.lever) / 10) * dt
        if (heure >= journee.coucher) fini = true
        return { ...s, heure: Math.min(heure, journee.coucher) }
      })
      if (fini) setLecture(false)
      else id = requestAnimationFrame(pas)
    })
    return () => cancelAnimationFrame(id)
  }, [lecture, saison, journee])

  // À hauteur d'yeux : toucher le sol pour s'y rendre.
  useEffect(() => {
    const e = moteur.current
    if (!e || vue !== 'yeux') return
    const canvas = e.renderer.domElement
    let depart: { x: number; y: number } | null = null
    const bas = (ev: PointerEvent) => {
      depart = { x: ev.clientX, y: ev.clientY }
    }
    const haut = (ev: PointerEvent) => {
      if (!depart || Math.hypot(ev.clientX - depart.x, ev.clientY - depart.y) > 8) return
      const r = canvas.getBoundingClientRect()
      const souris = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
      const rayon = new THREE.Raycaster()
      rayon.setFromCamera(souris, e.camera)
      const sols: THREE.Object3D[] = []
      e.racine.traverse((o) => o.userData.sol && sols.push(o))
      const touche = rayon.intersectObjects(sols, false)[0]
      if (!touche) return
      const d = new THREE.Vector3(touche.point.x - e.camera.position.x, 0, touche.point.z - e.camera.position.z)
      e.camera.position.add(d)
      e.controls.target.add(d)
      e.controls.update()
      e.rendre()
    }
    canvas.addEventListener('pointerdown', bas)
    canvas.addEventListener('pointerup', haut)
    return () => {
      canvas.removeEventListener('pointerdown', bas)
      canvas.removeEventListener('pointerup', haut)
    }
  }, [vue])

  if (erreur) return <p className="rounded-2xl border border-line p-4 text-sm text-muted">{erreur}</p>

  // Les pièces où l'on tient debout, de la plus grande à la plus petite.
  const pieces = liste(plan.pieces)
    .filter((p) => p.l >= 100 && p.p >= 100)
    .sort((a, c) => c.l * c.p - a.l * a.p)
  const dansPiece = (ou && plan.pieces?.[ou.id] ? ou.id : pieces[0]?.id) ?? null

  /** Le point du sol (cm) sous le doigt, s'il est sur la vue et pas sur le catalogue. */
  function solSous(cx: number, cy: number): { x: number; y: number } | null {
    const e = moteur.current
    if (!e) return null
    const r = e.renderer.domElement.getBoundingClientRect()
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null
    const b = bac.current?.getBoundingClientRect()
    if (b && cy >= b.top) return null
    const viseur = new THREE.Raycaster()
    viseur.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), e.camera)
    const p = viseur.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
    return p ? { x: p.x * 100, y: p.z * 100 } : null
  }

  function finirSortie() {
    sortie.current = null
    const e = moteur.current
    if (e) {
      vider(e.calque)
      e.rendre()
    }
    setAlerte(null)
    if (volant.current) volant.current.style.display = 'none'
  }

  /** Murs coupés à 1 m : un cadre ou une suspension n'y aurait pas de place, on les remonte. */
  function monterPour(type: TypeMeuble) {
    if (accroche(type) && vue === 'ensemble' && mursBas) setMursBas(false)
  }

  /** Toucher une vignette : le meuble arrive dans la pièce où l'on se tient, ou là où il va d'habitude. */
  function ajouter(type: TypeMeuble) {
    monterPour(type)
    const e = moteur.current
    const ici = vue === 'yeux' && e ? { x: e.camera.position.x * 100, y: e.camera.position.z * 100 } : undefined
    onAjouter?.(type, ici)
  }

  const prendre = (type: TypeMeuble) => (ev: React.PointerEvent<HTMLButtonElement>) => {
    vientDeGlisser.current = false
    if (ev.pointerType === 'mouse' && ev.button !== 0) return
    sortie.current = { neuf: { ...nouveauMeuble(type, 0, 0), id: 'nouveau' }, pointeur: ev.pointerId, x: ev.clientX, y: ev.clientY, partie: false, pose: null, objet: null }
  }

  function glisser(ev: React.PointerEvent<HTMLButtonElement>) {
    const s = sortie.current
    const e = moteur.current
    if (!s || !e || ev.pointerId !== s.pointeur) return
    if (!s.partie) {
      // Vers le haut, le meuble sort du catalogue ; sur le côté, le catalogue défile.
      const dx = ev.clientX - s.x
      const dy = ev.clientY - s.y
      if (dy > -10 || Math.abs(dy) < Math.abs(dx)) return
      s.partie = true
      ev.currentTarget.setPointerCapture(ev.pointerId)
      s.objet = modele3d(s.neuf, e.m)
      s.objet.visible = false
      e.calque.add(s.objet)
      const v = volant.current
      const url = VIGNETTES.get(s.neuf.type as TypeMeuble)
      if (v && url) v.src = url
      else v?.removeAttribute('src')
    }
    const sol = solSous(ev.clientX, ev.clientY)
    const v = volant.current
    if (sol && s.objet) {
      // Sur la vue : le meuble au sol, aimanté contre les murs, son emprise verte ou rouge.
      const plan = dernierPlan.current
      const pos = aimanter(plan, s.neuf, sol.x, sol.y)
      const ici = { ...s.neuf, ...pos }
      s.pose = pos
      s.objet.position.set(pos.x, 0, pos.y)
      s.objet.rotation.y = (-pos.rot * Math.PI) / 180
      s.objet.visible = true
      const k = gene(plan, ici)
      montrerEmprise(e, ici, !k)
      setAlerte(k)
      if (v) v.style.display = 'none'
    } else {
      // Encore sur le catalogue : sa vignette suit le doigt.
      s.pose = null
      if (s.objet) s.objet.visible = false
      vider(e.calque)
      if (s.objet) e.calque.add(s.objet)
      setAlerte(null)
      if (v?.getAttribute('src')) {
        v.style.display = 'block'
        v.style.transform = `translate(${ev.clientX - 36}px, ${ev.clientY - 52}px)`
      }
    }
    e.rendre()
  }

  function lacherSortie(ev: React.PointerEvent<HTMLButtonElement>) {
    const s = sortie.current
    if (!s || ev.pointerId !== s.pointeur) return
    finirSortie()
    if (!s.partie) return
    // Le clic qui suit le lâcher ne doit pas ajouter un deuxième meuble.
    vientDeGlisser.current = true
    if (s.pose) {
      monterPour(s.neuf.type as TypeMeuble)
      onAjouter?.(s.neuf.type as TypeMeuble, s.pose, true)
    }
  }

  /** L'image de la vue, envoyée par le partage du téléphone, ou téléchargée. */
  async function photo() {
    const e = moteur.current
    if (!e) return
    // Rendue juste avant la capture : le tampon de dessin n'est pas conservé entre deux images.
    e.rendre()
    const blob = await new Promise<Blob | null>((ok) => e.renderer.domElement.toBlob(ok, 'image/png'))
    if (!blob) return
    const fichier = new File([blob], 'notre-appartement.png', { type: 'image/png' })
    if (navigator.canShare?.({ files: [fichier] })) {
      try {
        await navigator.share({ files: [fichier], title: 'Notre futur appartement' })
        return
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fichier.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  // La fenêtre qui sert à orienter le plan : celle du séjour, sinon le haut du plan.
  const reference = fenetreReference(plan)
  const coteRef = reference?.cote ?? 'n'
  const capActuel = nord != null ? nomCap(capDeFenetre(coteRef, nord)) : null
  const suggere = exposition ? nomCap(exposition.deg) : null
  const choisirSaison = (saison: Saison) => {
    setLecture(false)
    setSoleil({ saison, heure: saison.heure })
  }

  return (
    <div
      className={
        plein
          ? 'fixed inset-0 z-50 flex flex-col overflow-y-auto bg-paper px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))]'
          : undefined
      }
    >
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-lg border border-line">
          {(['ensemble', 'yeux'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVue(v)}
              className={`px-3 py-1.5 ${vue === v ? 'bg-accent-soft font-medium text-accent' : 'text-muted'}`}
              aria-pressed={vue === v}
            >
              {v === 'ensemble' ? 'Vue d’ensemble' : 'À hauteur d’yeux'}
            </button>
          ))}
        </div>
        {vue === 'ensemble' && (
          <button className="rounded-lg border border-line px-3 py-1.5 text-muted" onClick={() => setMursBas(!mursBas)}>
            {mursBas ? 'Monter les murs' : 'Couper les murs à 1 m'}
          </button>
        )}
        <button
          className={`rounded-lg border px-3 py-1.5 ${soleil ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted'}`}
          aria-pressed={soleil != null}
          onClick={() => {
            setLecture(false)
            setSoleil(soleil ? null : { saison: SAISONS[0], heure: SAISONS[0].heure })
            setOrienter(nord == null)
            setSoir(false)
          }}
        >
          ☀️ Soleil
        </button>
        <button
          className={`rounded-lg border px-3 py-1.5 ${soir ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted'}`}
          aria-pressed={soir}
          onClick={() => {
            setSoir(!soir)
            setLecture(false)
            setSoleil(null)
          }}
        >
          🌙 Soir
        </button>
        {!!nous?.length && (
          <button
            className={`rounded-lg border px-3 py-1.5 ${gensVisibles ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted'}`}
            aria-pressed={gensVisibles}
            onClick={() => setGensVisibles(!gensVisibles)}
          >
            🧍 Nous deux
          </button>
        )}
      </div>
      {vue === 'yeux' && pieces.length > 1 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-sm" role="group" aria-label="Se placer dans une pièce">
          <span className="text-muted">Se placer :</span>
          {pieces.map((p) => (
            <button
              key={p.id}
              onClick={() => setOu((o) => ({ id: p.id, n: (o?.n ?? 0) + 1 }))}
              className={`rounded-full border px-2.5 py-1 ${p.id === dansPiece ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted'}`}
              aria-pressed={p.id === dansPiece}
            >
              {p.nom}
            </button>
          ))}
        </div>
      )}
      <div className={plein ? 'relative min-h-0 flex-1' : 'relative'}>
        <div ref={hote} className={`${plein ? 'h-full min-h-64' : 'h-[62dvh] min-h-80'} overflow-hidden rounded-2xl border border-line`} />
        {cout && cout.total + cout.aNous > 0 && (
          <div className="absolute top-2 left-2 max-w-[calc(100%-4rem)]">
            <button
              className="rounded-full border border-line bg-surface/90 px-3 py-1 text-sm font-medium tabular-nums shadow-sm"
              aria-expanded={detailCout}
              onClick={() => setDetailCout(!detailCout)}
            >
              <span aria-hidden>🛒 </span>
              <span className="sr-only">Coût des meubles posés : </span>≈ {euros(cout.total)}
            </button>
            {detailCout && (
              <div className="mt-1 w-64 max-w-full rounded-xl border border-line bg-surface p-3 text-xs shadow-md">
                <p className="text-sm font-medium">Les meubles posés : ≈ {euros(cout.total)}</p>
                <ul className="mt-1 space-y-0.5 text-muted">
                  {cout.paye > 0 && <li>dont {euros(cout.paye)} déjà payés</li>}
                  {cout.indicatif > 0 && <li>dont {euros(cout.indicatif)} en prix indicatifs, hors de notre liste</li>}
                  {cout.aNous > 0 && <li>{cout.aNous === 1 ? 'un meuble qu’on a déjà, compté' : `${cout.aNous} meubles qu’on a déjà, comptés`} pour rien</li>}
                </ul>
                <p className="mt-1.5 text-muted">Le prix noté dans « Meubler » d’abord ; sinon un prix neuf d’entrée de gamme. L’occasion divise souvent la note par deux.</p>
              </div>
            )}
          </div>
        )}
        <button
          className="absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-full border border-line bg-surface/90 text-base shadow-sm"
          aria-label={plein ? 'Quitter le plein écran' : 'Plein écran'}
          title={plein ? 'Quitter le plein écran' : 'Plein écran'}
          onClick={() => setPlein(!plein)}
        >
          {plein ? '✕' : '⤢'}
        </button>
        {plein && outils && <div className="absolute top-12 right-2 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-full border border-line bg-surface/95 p-1 text-sm shadow-sm">{outils}</div>}
        {info && !alerte && (
          <div
            className={`absolute ${plein && outils ? 'top-24' : 'top-12'} inset-x-2 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-start gap-1 rounded-xl border border-line bg-surface/95 py-1.5 pr-1 pl-3 text-sm text-wrong shadow-sm`}
            role="alert"
          >
            <p className="py-0.5">{info}</p>
            {onFermerInfo && (
              <button className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted" aria-label="Fermer le message" onClick={onFermerInfo}>
                ✕
              </button>
            )}
          </div>
        )}
        {alerte && (
          <p className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-wrong-soft px-3 py-1 text-sm font-medium whitespace-nowrap text-wrong shadow-sm" role="status">
            {alerte}
          </p>
        )}
        {!meubler && (
          <button
            className="absolute right-2 bottom-2 grid h-11 w-11 place-items-center rounded-full border border-line bg-surface/90 text-lg shadow-sm"
            aria-label="Partager cette vue en image"
            title="Partager cette vue en image"
            onClick={() => void photo()}
          >
            📷
          </button>
        )}
        {onMeubler && onAjouter && !meubler && (
          <button className="absolute bottom-2 left-2 h-11 rounded-full border border-line bg-surface/90 px-4 text-sm font-medium shadow-sm" onClick={() => onMeubler(true)}>
            🛋️ Meubler
          </button>
        )}
        {meubler && onAjouter && (
          <div ref={bac} className="absolute inset-x-px bottom-px rounded-b-2xl border-t border-line bg-surface/95 pb-1.5 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] backdrop-blur" role="region" aria-label="Catalogue de meubles">
            <div className="flex items-center pt-2 pr-1 text-sm">
              <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto px-2" role="group" aria-label="Rayons">
                {RAYONS.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRayon(r.id)}
                    aria-pressed={rayon === r.id}
                    className={`shrink-0 rounded-full px-2.5 py-1 ${rayon === r.id ? 'bg-accent-soft font-medium text-accent' : 'text-muted'}`}
                  >
                    <span aria-hidden>{r.icone}</span> {r.id}
                  </button>
                ))}
              </div>
              <button className="shrink-0 px-2.5 py-1 text-muted" aria-label="Fermer le catalogue" onClick={() => onMeubler?.(false)}>
                ✕
              </button>
            </div>
            {/* Une liste par rayon : en changer revient au début. */}
            <div key={rayon} className="flex gap-2 overflow-x-auto px-2 pt-2 pb-1" style={{ touchAction: 'pan-x' }}>
              {(Object.keys(CATALOGUE) as TypeMeuble[])
                .filter((t) => CATALOGUE[t].categorie === rayon)
                .map((t) => {
                  const c = CATALOGUE[t]
                  const url = VIGNETTES.get(t)
                  return (
                    <button
                      key={t}
                      className="w-[5.25rem] shrink-0 select-none rounded-xl border border-line bg-paper p-1 text-center active:border-accent"
                      style={{ touchAction: 'pan-x', WebkitTouchCallout: 'none' }}
                      aria-label={`Ajouter : ${c.nom}`}
                      onPointerDown={prendre(t)}
                      onPointerMove={glisser}
                      onPointerUp={lacherSortie}
                      onPointerCancel={finirSortie}
                      onClick={() => {
                        if (vientDeGlisser.current) vientDeGlisser.current = false
                        else ajouter(t)
                      }}
                    >
                      {url ? (
                        <img src={url} alt="" draggable={false} className="pointer-events-none mx-auto h-16 w-16 object-contain" />
                      ) : (
                        <span className="mx-auto block h-16 w-16 animate-pulse rounded-lg bg-line/50" />
                      )}
                      <span className="line-clamp-2 block h-8 text-xs leading-4">{c.nom}</span>
                      <span className="flex justify-between gap-1 px-0.5 text-[0.65rem] whitespace-nowrap tabular-nums">
                        <span className="text-muted">
                          {c.l}×{c.p}
                        </span>
                        {'prix' in c && <span className="font-medium text-accent">{c.prix} €</span>}
                      </span>
                    </button>
                  )
                })}
            </div>
            <p className="px-3 text-[0.7rem] text-muted">Touchez pour l’ajouter, ou faites-le glisser vers le haut jusqu’à sa place.</p>
          </div>
        )}
        <img ref={volant} alt="" className="pointer-events-none fixed top-0 left-0 z-[60] hidden h-[4.5rem] w-[4.5rem] opacity-90 drop-shadow-lg" />
      </div>
      <p className={`mt-2 text-xs text-muted ${plein ? 'hidden' : ''}`}>
        {gensVisibles && nous?.some((n) => !n.taille) && 'Vos tailles se règlent dans « Nous » (1,70 m sans réglage). '}
        {vue === 'ensemble'
          ? 'Un doigt pour tourner, deux pour zoomer ou déplacer.'
          : 'Glissez pour regarder autour de vous, touchez le sol pour y aller.'}
        {modifiable && ' Touchez un meuble pour le choisir, faites-le glisser pour le déplacer.'}
      </p>

      {soleil && (
        <div className="mt-3 space-y-3 rounded-2xl border border-line bg-surface p-3 text-sm">
          {orienter || nord == null ? (
            <div>
              <p>
                {reference ? (
                  <>
                    Les fenêtres de « {reference.piece} » donnent au…
                  </>
                ) : (
                  'Le haut du plan est tourné vers le…'
                )}
              </p>
              <div className="mx-auto mt-2 grid max-w-80 grid-cols-3 gap-1.5">
                {ROSE.map((id) => {
                  const c = CAP.find((x) => x.id === id)
                  if (!c)
                    return (
                      <span key="centre" className="grid place-items-center text-lg" aria-hidden>
                        🧭
                      </span>
                    )
                  const choisi = capActuel?.id === c.id
                  return (
                    <button
                      key={c.id}
                      aria-label={suggere?.id === c.id ? `${c.label}, ${exposition?.source === 'visite' ? 'mesuré en visite' : 'comme dit l’annonce'}` : c.label}
                      className={`rounded-lg border px-2 py-1.5 ${choisi ? 'border-accent bg-accent-soft font-medium text-accent' : suggere?.id === c.id ? 'border-dashed border-accent' : 'border-line'}`}
                      onClick={() => {
                        onNord?.(nordDepuisFenetre(coteRef, c.deg))
                        setOrienter(false)
                      }}
                    >
                      {c.label.charAt(0).toUpperCase() + c.label.slice(1)}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-xs text-muted">
                {exposition?.source === 'visite'
                  ? `Mesuré en visite : ${nomCap(exposition.deg).label}, ${exposition.deg}° (en pointillés).`
                  : exposition
                    ? `L’annonce dit « exposé ${nomCap(exposition.deg).label} » (en pointillés) : c’est en général le séjour. À vérifier à la boussole pendant la visite.`
                    : 'L’annonce le dit souvent (« exposé sud ») ; sinon, la boussole du téléphone pendant la visite.'}
              </p>
              <div className="mt-2">
                <BoutonBoussole
                  onCap={(deg) => {
                    onNord?.(nordDepuisFenetre(coteRef, deg))
                    setOrienter(false)
                  }}
                />
              </div>
            </div>
          ) : (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span>
                  {reference ? `Fenêtres de « ${reference.piece} »` : 'Haut du plan'} au {capActuel?.label}
                </span>
                <button className="text-accent" onClick={() => setOrienter(true)}>
                  Changer
                </button>
              </p>
              <div className="flex overflow-hidden rounded-lg border border-line">
                {SAISONS.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => choisirSaison(x)}
                    aria-pressed={soleil.saison.id === x.id}
                    className={`flex-1 px-2 py-1.5 leading-tight ${soleil.saison.id === x.id ? 'bg-accent-soft font-medium text-accent' : 'text-muted'}`}
                  >
                    {x.label}
                    <span className="block text-xs font-normal">{x.date}</span>
                  </button>
                ))}
              </div>
              {journee && (
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium tabular-nums">{texteHeure(soleil.heure)}</span>
                    <span className="text-xs text-muted">
                      {position && position.hauteur > 0
                        ? `soleil à ${Math.round(position.hauteur)}° au-dessus de l’horizon, ${nomCap(position.azimut).label}`
                        : 'soleil couché'}
                    </span>
                  </div>
                  <input
                    type="range"
                    className="mt-1 w-full accent-[var(--color-accent)]"
                    aria-label="Heure de la journée"
                    min={Math.floor(journee.lever * 4) / 4}
                    max={Math.ceil(journee.coucher * 4) / 4}
                    step={0.25}
                    value={soleil.heure}
                    onChange={(ev) => {
                      setLecture(false)
                      setSoleil({ ...soleil, heure: Number(ev.target.value) })
                    }}
                  />
                  <div className="flex justify-between text-xs text-muted">
                    <span>Lever {texteHeure(journee.lever)}</span>
                    <button
                      className="font-medium text-accent"
                      onClick={() => {
                        if (!lecture && soleil.heure >= journee.coucher - 0.1) setSoleil({ ...soleil, heure: journee.lever })
                        setLecture(!lecture)
                      }}
                    >
                      {lecture ? '❚❚ Pause' : '▶ Toute la journée'}
                    </button>
                    <span>Coucher {texteHeure(journee.coucher)}</span>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted">
                Sans les immeubles ni les arbres d’en face : en hiver, le soleil est bas et un vis-à-vis suffit à le cacher.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
