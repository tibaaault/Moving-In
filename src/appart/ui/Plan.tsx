// Éditeur du plan : pièces, portes et fenêtres, meubles, vus de dessus.
// Chaque geste est appliqué tout de suite à l'écran, puis enregistré comme
// une modification rejouée sur la dernière version en base (majPlan) : si
// l'autre aménage en même temps, ses changements sont gardés.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card } from '../../ui/components'
import { creerAchats, majAchat, majEssai, majPlan, urlsPhotos } from '../db'
import { coutPlan, dimensionsValides, texteDimensions } from '../meubler'
import { inspirer, texteBilan } from '../deco'
import { ID_ESSAI, oublierPlanEssai, planEssaiNeuf } from '../essai'
import { esquisser, gabaritDe, nomType, type Gabarit } from '../esquisse'
import { placerTous, trouverPlace } from '../placement'
import {
  accroche,
  aimanter,
  aimanterPiece,
  battant,
  arrondi,
  boite,
  bornes,
  CATALOGUE,
  COULEURS_CATEGORIE,
  COULEURS_MEUBLE,
  changer,
  chevauchements,
  cotes,
  COTES,
  deplacerPiece,
  dispositionActuelle,
  effacerMeubles,
  estFixe,
  etalonner,
  etirer,
  forme,
  garderDisposition,
  largeurNotee,
  liste,
  ligneOuverture,
  longueurMur,
  modele,
  meublesDepuisNom,
  modeleDepuisNom,
  murs,
  nouveauMeuble,
  nouvelId,
  OUVERTURES,
  oublierDisposition,
  PEINTURES,
  pieceEn,
  piecesPermises,
  lesPieces,
  poser,
  reprendreDisposition,
  reprendreMeubles,
  retirer,
  REVETEMENTS,
  surface,
  TEINTABLES,
  toutEffacer,
  TYPES_PIECE,
  verifier,
  type Categorie,
  type Collection,
  type Fond,
  type Cote,
  type Meuble,
  type Modif,
  type Ouverture,
  type Piece,
  type Plan,
  type Revetement,
  type Rotation,
  type TypeMeuble,
  type TypeOuverture,
  type TypePiece,
} from '../plan'
import { pagePlan } from '../impression'
import type { Achat, Annonce, Dimensions } from '../types'
import type { Ctx } from './contexte'
import { Titre } from './kit'
import { useUrls } from './Photos'
import { ApercuPlan, Contour } from './ApercuPlan'
import { expositionDe } from '../soleil'

const Plan3D = lazy(() => import('./Plan3D'))

/** Ordre de dessin sur le plan : tapis, meubles, puis ce qui est accroché au mur ou au plafond. */
const rangDessin = (type: string) => (modele(type as TypeMeuble).plat ? 0 : accroche(type) ? 2 : 1)

type Selection = { coll: Collection; id: string } | null
type Cadre = { x: number; y: number; w: number; h: number }

/** Champ numérique en centimètres, enregistré quand on le quitte. */
function ChampCm({ label, valeur, onValide, min = 1 }: { label: string; valeur: number; onValide: (v: number) => void; min?: number }) {
  // null quand on ne tape pas : le champ montre alors la valeur à jour.
  const [texte, setTexte] = useState<string | null>(null)
  const valider = () => {
    const v = Number((texte ?? '').replace(',', '.'))
    if (texte !== null && Number.isFinite(v) && v >= min && Math.round(v) !== Math.round(valeur)) onValide(Math.round(v))
    setTexte(null)
  }
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <span className="mt-1 flex items-center rounded-xl border border-line bg-surface pr-3">
        <input
          className="min-h-11 w-full min-w-0 bg-transparent px-3 outline-none"
          inputMode="numeric"
          value={texte ?? String(Math.round(valeur))}
          onChange={(e) => setTexte(e.target.value)}
          onBlur={valider}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="text-xs text-muted">cm</span>
      </span>
    </label>
  )
}

function ChampTexte({ label, valeur, onValide }: { label: string; valeur: string; onValide: (v: string) => void }) {
  const [texte, setTexte] = useState<string | null>(null)
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input
        className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3"
        value={texte ?? valeur}
        onChange={(e) => setTexte(e.target.value)}
        onBlur={() => {
          if (texte?.trim() && texte.trim() !== valeur) onValide(texte.trim())
          setTexte(null)
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

function Liste<T extends string>({ label, valeur, options, onChange }: { label: string; valeur: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <select
        className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3"
        value={valeur}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}

type Geste =
  | { type: 'meuble'; id: string; depart: DOMPoint; x: number; y: number; bouge: boolean }
  | { type: 'piece'; id: string; depart: DOMPoint; x: number; y: number; meubles: string[]; bouge: boolean }
  | { type: 'taille'; id: string; depart: DOMPoint; l: number; p: number; bouge: boolean; modif?: Modif }
  | { type: 'ouverture'; id: string; depart: DOMPoint; pos: number; bouge: boolean }
  | { type: 'vue'; depart: DOMPoint; cadre: Cadre; inverse: DOMMatrix }
  | { type: 'pince'; d0: number; milieu: DOMPoint; cadre: Cadre }
  | { type: 'calque'; depart: DOMPoint; x: number; y: number; bouge: boolean }

/** JSON aux clés triées : la base renvoie le plan avec ses clés dans un autre ordre. */
function canon(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : x,
  )
}

const CHAMP_SAISIE = new Set(['INPUT', 'SELECT', 'TEXTAREA'])

/** Où chercher une place aux objets de la liste « Meubler », selon la pièce notée. */
const PIECES_ACHAT: Record<string, TypePiece[]> = {
  Chambre: ['chambre'],
  Salon: ['sejour'],
  Cuisine: ['cuisine', 'sejour'],
  'Salle de bain': ['sdb'],
  Entrée: ['entree'],
  Entretien: ['entree', 'cuisine', 'sdb'],
  Bureau: ['autre', 'chambre', 'sejour'],
  Balcon: ['balcon'],
}

/** `essai` : le T2 d'exemple du foyer (voir essai.ts), enregistré avec le foyer plutôt qu'une annonce. */
export function PlanAppart({ ctx, annonce, essai = false, inspiration }: { ctx: Ctx; annonce: Annonce; essai?: boolean; inspiration?: string }) {
  const vivante = ctx.donnees.annonces.find((a) => a.id === annonce.id) ?? annonce
  const essaiEnBase = ctx.donnees.foyer.essai
  // Tant que l'essai n'est pas en base, celui d'ici (T2 vide ou essai du téléphone) fait foi.
  const distant = essai ? (essaiEnBase && liste(essaiEnBase.pieces).length ? essaiEnBase : (annonce.plan ?? {})) : (vivante.plan ?? {})
  const distantJson = canon(distant)
  const [plan, setPlan] = useState<Plan>(distant)
  // Versions précédentes, pour « Annuler » (seulement nos gestes, sur cet appareil).
  const historique = useRef<Plan[]>([])
  const [nbAnnuler, setNbAnnuler] = useState(0)
  const avantGeste = useRef<Plan | null>(null)
  /** Cadre figé le temps d'un geste : sinon la vue se recadre sous le doigt quand le plan grandit. */
  const cadreFige = useRef(false)
  const planActuel = useRef(plan)
  useEffect(() => {
    planActuel.current = plan
  })
  const [clavier] = useState(() => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches)
  const [sel, setSel] = useState<Selection>(null)
  const [vue, setVue] = useState<'plan' | '3d'>('plan')
  const [catalogue, setCatalogue] = useState(false)
  const [ailleurs, setAilleurs] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [cadre, setCadre] = useState<Cadre | null>(null)
  // Calque : réglages ouverts, mode de toucher, points d'étalonnage, transparence.
  const [calque, setCalque] = useState(false)
  const [mode, setMode] = useState<'etalon' | 'deplacer' | null>(null)
  const [points, setPoints] = useState<{ x: number; y: number }[]>([])
  const [longueur, setLongueur] = useState('')
  const [opacite, setOpacite] = useState(0.6)
  /** Quand une pièce change de taille, les pièces autour suivent (voir etirer). */
  const [suivre, setSuivre] = useState(true)
  const envois = useRef(0)
  const file = useRef<Promise<void>>(Promise.resolve())

  /** Le plan à l'échelle dans une page à part, pour l'imprimer (ou l'enregistrer en PDF). */
  function imprimer() {
    const page = pagePlan(plan, essai ? 'Plan d’essai' : vivante.titre)
    if (!page) return
    const w = window.open('', '_blank')
    if (!w) return setErreur('Le navigateur a bloqué la fenêtre d’impression : autorisez les fenêtres pour ce site.')
    w.document.write(page)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }
  const geste = useRef<Geste | null>(null)
  const doigts = useRef(new Map<number, { x: number; y: number }>())
  const svg = useRef<SVGSVGElement>(null)

  // Ce que l'autre a changé arrive par la relecture : on le prend quand rien n'est en cours ici.
  // Un envoi raté (hors ligne) : le plan d'ici fait foi, on le renverra en entier.
  const aRenvoyer = useRef(false)
  // Relance la comparaison avec la base une fois nos envois terminés, même si rien n'a bougé entre-temps.
  const [tour, setTour] = useState(0)

  useEffect(() => {
    if (envois.current !== 0 || geste.current || aRenvoyer.current) return
    if (canon(planActuel.current) === distantJson) return
    // L'autre a modifié le plan : annuler nos gestes d'avant effacerait les siens.
    historique.current = []
    setNbAnnuler(0)
    setPlan(JSON.parse(distantJson) as Plan)
  }, [distantJson, tour])

  // Premier essai : on l'enregistre avec le foyer (par la même file que les gestes, pour garder l'ordre).
  const essaiAEnvoyer = essai && !(essaiEnBase && liste(essaiEnBase.pieces).length)
  useEffect(() => {
    if (!essaiAEnvoyer) return
    const depart = planActuel.current
    envoyer((p) => (liste(p.pieces).length ? p : depart))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [essaiAEnvoyer])
  // Une fois en base, la copie des versions précédentes sur le téléphone ne sert plus.
  useEffect(() => {
    if (essaiEnBase && liste(essaiEnBase.pieces).length) oublierPlanEssai()
  }, [essaiEnBase])
  // Le plan d'essai, pour en reprendre les meubles dans le plan d'une vraie annonce.
  const essaiGarde = essai ? null : essaiEnBase

  /** Enregistre une modification déjà visible à l'écran. */
  function envoyer(modif: Modif) {
    // Après un échec, on envoie tout le plan tel qu'il est ici, modification comprise.
    const envoi: Modif = aRenvoyer.current ? ((base) => () => modif(base))(planActuel.current) : modif
    envois.current++
    setErreur(null)
    file.current = file.current
      .then(() => (essai ? majEssai(ctx.donnees.foyer.id, envoi) : majPlan(annonce.id, envoi)))
      .then(() => {
        if (envoi !== modif) aRenvoyer.current = false
      })
      .catch(() => {
        aRenvoyer.current = true
        setErreur('Pas encore enregistré (pas de réseau ?) : ce sera envoyé dès que possible. Gardez cette page ouverte.')
      })
      .finally(() => {
        envois.current--
        if (envois.current === 0) void Promise.resolve(ctx.recharger()).finally(() => setTour((t) => t + 1))
      })
  }
  useEffect(() => {
    const reprendre = () => aRenvoyer.current && envoyer((p) => p)
    window.addEventListener('online', reprendre)
    return () => window.removeEventListener('online', reprendre)
  })
  function memoriser(avant: Plan) {
    historique.current = [...historique.current.slice(-39), avant]
    setNbAnnuler(historique.current.length)
  }
  function appliquer(modif: Modif) {
    memoriser(plan)
    setPlan((p) => modif(p))
    envoyer(modif)
  }
  /** Nouvelle largeur (x) ou longueur (y) d'une pièce ; les voisines suivent si on l'a demandé et si rien ne se chevauche. */
  function redimensionner(pc: Piece, axe: 'x' | 'y', valeur: number) {
    const seule = changer('pieces', pc.id, axe === 'x' ? { l: valeur } : { p: valeur })
    if (!suivre) return appliquer(seule)
    const avec = etirer(axe, axe === 'x' ? pc.x + pc.l : pc.y + pc.p, valeur - (axe === 'x' ? pc.l : pc.p))
    if (chevauchements(avec(plan)).length > chevauchements(plan).length) {
      setErreur('Les pièces autour ne peuvent pas suivre sans se chevaucher : seule cette pièce a changé.')
      return appliquer(seule)
    }
    setErreur(null)
    appliquer(avec)
  }
  function annuler() {
    const avant = historique.current.pop()
    setNbAnnuler(historique.current.length)
    if (!avant) return
    setPlan(avant)
    envoyer(() => avant)
  }

  const pieces = liste(plan.pieces)
  const meubles = liste(plan.meubles)
  const cout = useMemo(() => coutPlan(liste(plan.meubles), ctx.donnees.achats), [plan.meubles, ctx.donnees.achats])
  const nous = useMemo(() => ctx.donnees.membres.map((m) => ({ prenom: m.prenom, taille: m.situation?.taille })), [ctx.donnees.membres])
  const ouvertures = liste(plan.ouvertures)
  // La largeur de la porte et de l'escalier notée en visite, si on l'a mesurée.
  const notee = vivante.checklist?.m_acces
  const acces = largeurNotee(typeof notee === 'string' ? notee : null)
  const remarques = useMemo(() => verifier(plan, { acces }), [plan, acces])
  const dispositions = Object.entries(plan.dispositions ?? {}).sort(([, a], [, c]) => a.le.localeCompare(c.le))
  // Idées déco (onglet Préparer › Idées déco) : murs, couleurs et objets proposés, d'un geste qu'on peut annuler.
  const inspirations = ctx.donnees.inspirations
  const [idee, setIdee] = useState(inspiration ?? inspirations[0]?.id ?? '')
  const [bilanIdee, setBilanIdee] = useState<string | null>(null)
  function essayerIdee(id: string) {
    const i = inspirations.find((x) => x.id === id)
    if (!i || !liste(plan.pieces).length) return
    // Nos vrais meubles (achetés, ou déjà à nous) gardent leur couleur.
    const gardes = new Set(ctx.donnees.achats.filter((a) => a.statut === 'achete' || a.statut === 'deja').map((a) => a.id))
    const { modif, bilan } = inspirer(plan, i.resultat, gardes)
    appliquer(modif)
    setBilanIdee(`« ${i.resultat.titre} » : ${texteBilan(bilan)}`)
    setVue('3d')
    // Le résultat est sous les cartes : on descend jusqu'à la vue.
    setTimeout(() => barreVue.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
  }
  const barreVue = useRef<HTMLDivElement>(null)
  // Venu de « Essayer en 3D » : l'idée s'applique dès que le plan est là, une seule fois.
  const ideeAppliquee = useRef(false)
  useEffect(() => {
    if (!inspiration || ideeAppliquee.current || !liste(plan.pieces).length) return
    ideeAppliquee.current = true
    essayerIdee(inspiration)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspiration, plan.pieces])
  const actuelle = useMemo(() => dispositionActuelle(plan), [plan])
  const lesMurs = useMemo(() => murs(plan), [plan])
  const fond = plan.fond
  const urlsFond = useUrls(fond ? [fond.photo] : [])
  const bp = bornes(plan)
  const bf = fond && { x1: fond.x, y1: fond.y, x2: fond.x + fond.l, y2: fond.y + fond.l * fond.ratio }
  const b =
    bp && bf
      ? { x1: Math.min(bp.x1, bf.x1), y1: Math.min(bp.y1, bf.y1), x2: Math.max(bp.x2, bf.x2), y2: Math.max(bp.y2, bf.y2) }
      : (bp ?? bf ?? { x1: 0, y1: 0, x2: 600, y2: 450 })
  const auto: Cadre = { x: b.x1 - 50, y: b.y1 - 50, w: b.x2 - b.x1 + 100, h: b.y2 - b.y1 + 100 }
  const vb = cadre ?? auto
  const fs = Math.max(vb.w, vb.h * 0.8) / 30

  const choisie = sel ? (plan[sel.coll]?.[sel.id] as Piece | Ouverture | Meuble | undefined) : undefined
  const piece = sel?.coll === 'pieces' ? (choisie as Piece | undefined) : undefined
  const ouverture = sel?.coll === 'ouvertures' ? (choisie as Ouverture | undefined) : undefined
  const meuble = sel?.coll === 'meubles' ? (choisie as Meuble | undefined) : undefined

  // --- Gestes ---------------------------------------------------------------

  function point(e: { clientX: number; clientY: number }, inverse?: DOMMatrix): DOMPoint {
    const s = svg.current!
    const m = inverse ?? s.getScreenCTM()!.inverse()
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
  }

  function commencer(e: React.PointerEvent, g: Geste, s: Selection) {
    e.stopPropagation()
    svg.current?.setPointerCapture(e.pointerId)
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    geste.current = g
    avantGeste.current = plan
    if (!cadre) {
      setCadre(vb)
      cadreFige.current = true
    }
    if (s) setSel(s)
  }

  function surFond(e: React.PointerEvent) {
    svg.current?.setPointerCapture(e.pointerId)
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (doigts.current.size === 2) {
      const [a, c] = [...doigts.current.values()]
      const inverse = svg.current!.getScreenCTM()!.inverse()
      geste.current = { type: 'pince', d0: Math.hypot(a.x - c.x, a.y - c.y), milieu: point({ clientX: (a.x + c.x) / 2, clientY: (a.y + c.y) / 2 }, inverse), cadre: vb }
      return
    }
    const inverse = svg.current!.getScreenCTM()!.inverse()
    geste.current = { type: 'vue', depart: point(e, inverse), cadre: vb, inverse }
  }

  function bouger(e: React.PointerEvent) {
    if (doigts.current.has(e.pointerId)) doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = geste.current
    if (!g) return
    if (g.type === 'pince') {
      const [a, c] = [...doigts.current.values()]
      if (!a || !c) return
      const k = Math.min(4, Math.max(0.25, g.d0 / Math.max(10, Math.hypot(a.x - c.x, a.y - c.y))))
      setCadre({ x: g.milieu.x - (g.milieu.x - g.cadre.x) * k, y: g.milieu.y - (g.milieu.y - g.cadre.y) * k, w: g.cadre.w * k, h: g.cadre.h * k })
      return
    }
    if (g.type === 'vue') {
      const p = point(e, g.inverse)
      setCadre({ ...g.cadre, x: g.cadre.x - (p.x - g.depart.x), y: g.cadre.y - (p.y - g.depart.y) })
      return
    }
    const p = point(e)
    const dx = p.x - g.depart.x
    const dy = p.y - g.depart.y
    if (!g.bouge && Math.hypot(dx, dy) < 4) return
    g.bouge = true
    if (g.type === 'meuble') {
      const m = plan.meubles?.[g.id]
      if (!m) return
      const pos = aimanter(plan, m, g.x + dx, g.y + dy)
      setPlan(changer('meubles', g.id, pos))
    } else if (g.type === 'piece') {
      const pc = plan.pieces?.[g.id]
      if (!pc) return
      const pos = aimanterPiece(plan, pc, g.x + dx, g.y + dy)
      setPlan(deplacerPiece(g.id, pos.x - pc.x, pos.y - pc.y, g.meubles))
    } else if (g.type === 'taille') {
      const pc = plan.pieces?.[g.id]
      if (!pc) return
      const autres = pieces.filter((q) => q.id !== g.id)
      const colle = (v: number, cibles: number[]) => cibles.find((c) => Math.abs(c - v) <= 15) ?? arrondi(v)
      const base = avantGeste.current ?? plan
      const pc0 = base.pieces?.[g.id] ?? pc
      if (suivre && autres.length) {
        // Les pièces autour suivent : on repart du plan d'avant le geste à chaque mouvement.
        const l = Math.max(60, arrondi(g.l + dx))
        const p = Math.max(60, arrondi(g.p + dy))
        const avec: Modif = (q) => etirer('y', pc0.y + pc0.p, p - pc0.p)(etirer('x', pc0.x + pc0.l, l - pc0.l)(q))
        const seule = changer('pieces', g.id, { l, p })
        g.modif = chevauchements(avec(base)).length > chevauchements(base).length ? seule : avec
        setPlan(g.modif(base))
        return
      }
      const droite = colle(pc.x + g.l + dx, autres.flatMap((q) => [q.x, q.x + q.l]))
      const bas = colle(pc.y + g.p + dy, autres.flatMap((q) => [q.y, q.y + q.p]))
      g.modif = undefined
      setPlan(changer('pieces', g.id, { l: Math.max(60, droite - pc.x), p: Math.max(60, bas - pc.y) }))
    } else if (g.type === 'calque') {
      setPlan((q) => (q.fond ? { ...q, fond: { ...q.fond, x: arrondi(g.x + dx, 1), y: arrondi(g.y + dy, 1) } } : q))
    } else if (g.type === 'ouverture') {
      const o = plan.ouvertures?.[g.id]
      const pc = o && plan.pieces?.[o.piece]
      if (!o || !pc) return
      const d = o.cote === 'n' || o.cote === 's' ? dx : dy
      const pos = Math.max(0, Math.min(longueurMur(pc, o.cote) - o.largeur, arrondi(g.pos + d)))
      setPlan(changer('ouvertures', g.id, { pos }))
    }
  }

  function finir(e: React.PointerEvent) {
    doigts.current.delete(e.pointerId)
    const g = geste.current
    if (!g) return
    if (g.type === 'pince') {
      // Le zoom choisi au pincement reste.
      cadreFige.current = false
      if (doigts.current.size < 2) geste.current = null
      return
    }
    geste.current = null
    if (cadreFige.current) {
      cadreFige.current = false
      setCadre(null)
    }
    if (g.type === 'vue') {
      // Un simple toucher sur le fond désélectionne.
      const p = point(e, g.inverse)
      if (Math.hypot(p.x - g.depart.x, p.y - g.depart.y) < 4) setSel(null)
      return
    }
    if (!g.bouge) return
    if (avantGeste.current) memoriser(avantGeste.current)
    if (g.type === 'meuble') {
      const m = plan.meubles?.[g.id]
      if (m) envoyer(changer('meubles', g.id, { x: m.x, y: m.y }))
    } else if (g.type === 'piece') {
      const pc = plan.pieces?.[g.id]
      if (pc) envoyer(deplacerPiece(g.id, pc.x - g.x, pc.y - g.y, g.meubles))
    } else if (g.type === 'taille') {
      const pc = plan.pieces?.[g.id]
      if (g.modif) envoyer(g.modif)
      else if (pc) envoyer(changer('pieces', g.id, { l: pc.l, p: pc.p }))
    } else if (g.type === 'ouverture') {
      const o = plan.ouvertures?.[g.id]
      if (o) envoyer(changer('ouvertures', g.id, { pos: o.pos }))
    } else if (g.type === 'calque' && plan.fond) {
      const { x, y } = plan.fond
      envoyer((q) => (q.fond ? { ...q, fond: { ...q.fond, x, y } } : q))
    }
  }

  function zoomer(k: number) {
    setCadre({ x: vb.x + (vb.w * (1 - k)) / 2, y: vb.y + (vb.h * (1 - k)) / 2, w: vb.w * k, h: vb.h * k })
  }

  // Molette (ordinateur) : zoom autour du pointeur, sans faire défiler la page.
  const svgVisible = vue === 'plan' && (pieces.length > 0 || !!plan.fond)
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const f = (e: WheelEvent) => {
      e.preventDefault()
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM()!.inverse())
      const k = e.deltaY > 0 ? 1.12 : 1 / 1.12
      setCadre({ x: p.x - (p.x - vb.x) * k, y: p.y - (p.y - vb.y) * k, w: vb.w * k, h: vb.h * k })
    }
    el.addEventListener('wheel', f, { passive: false })
    return () => el.removeEventListener('wheel', f)
  }, [svgVisible, vb.x, vb.y, vb.w, vb.h])

  // Raccourcis sur ordinateur : Suppr, R pour tourner, flèches pour ajuster, Ctrl+Z.
  useEffect(() => {
    if (vue !== 'plan') return
    const f = (e: KeyboardEvent) => {
      if (CHAMP_SAISIE.has((e.target as HTMLElement)?.tagName)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        annuler()
        return
      }
      if (!sel || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') setSel(null)
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (sel.coll === 'pieces') return
        e.preventDefault()
        appliquer(retirer(sel.coll, sel.id))
        setSel(null)
      } else if (meuble && e.key.toLowerCase() === 'r') {
        appliquer(changer('meubles', meuble.id, { rot: ((meuble.rot + 90) % 360) as Rotation }))
      } else if (meuble && e.key.startsWith('Arrow')) {
        e.preventDefault()
        const pas = e.shiftKey ? 25 : 5
        const [dx, dy] = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key] ?? [0, 0]
        appliquer(changer('meubles', meuble.id, { x: meuble.x + dx, y: meuble.y + dy }))
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  // --- Ajouts ---------------------------------------------------------------

  /** Où poser un nouvel objet : dans la pièce choisie, sinon au centre de la vue. */
  function centre(): { x: number; y: number; piece?: Piece } {
    const pc = piece ?? (meuble ? pieceEn(plan, meuble.x, meuble.y) : undefined) ?? pieces[0]
    if (pc) return { x: pc.x + pc.l / 2, y: pc.y + pc.p / 2, piece: pc }
    return { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 }
  }

  function ajouterPiece() {
    // Sur un calque, la pièce arrive au milieu de ce qu'on regarde, pour l'étirer sur ses murs.
    const droite = fond ? arrondi(vb.x + vb.w / 2 - 150) : pieces.length ? Math.max(...pieces.map((q) => q.x + q.l)) : 0
    const haut = fond ? arrondi(vb.y + vb.h / 2 - 150) : pieces.length ? Math.min(...pieces.map((q) => q.y)) : 0
    const p: Piece = { id: nouvelId(), nom: pieces.length ? `Pièce ${pieces.length + 1}` : 'Séjour', type: pieces.length ? 'chambre' : 'sejour', x: droite, y: haut, l: 300, p: 300 }
    appliquer(poser('pieces', p))
    setSel({ coll: 'pieces', id: p.id })
    if (!fond) setCadre(null)
  }

  // Pièce de la liste « Meubler » qui correspond à la pièce du plan.
  const PIECE_LISTE: Partial<Record<TypePiece, string>> = { sejour: 'Salon', chambre: 'Chambre', cuisine: 'Cuisine', sdb: 'Salle de bain', wc: 'Salle de bain', entree: 'Entrée', balcon: 'Balcon' }

  async function ajouterALaListe(m: Meuble) {
    const id = nouvelId()
    const pc = pieceEn(plan, m.x, m.y)
    try {
      await creerAchats(ctx.donnees.foyer.id, ctx.user.id, [{ id, nom: m.nom, piece: (pc && PIECE_LISTE[pc.type]) ?? null, priorite: 'vite' }])
      appliquer(changer('meubles', m.id, { achat: id }))
    } catch (e) {
      setErreur(`Pas ajouté à la liste : ${(e as Error).message}`)
    }
  }

  async function choisirFond(photo: string) {
    const url = (await urlsPhotos([photo]))[photo]
    // Les proportions de l'image, pour la placer sans la déformer.
    const ratio = await new Promise<number>((ok) => {
      const img = new Image()
      img.onload = () => ok(img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0.75)
      img.onerror = () => ok(0.75)
      img.src = url
    })
    const depart = bornes(plan)
    // 10 m de large pour commencer : la mise à l'échelle corrige juste après.
    const f: Fond = { photo, x: depart?.x1 ?? 0, y: depart?.y1 ?? 0, l: 1000, ratio: Math.round(ratio * 1000) / 1000 }
    appliquer((q) => ({ ...q, fond: f }))
    setCadre(null)
    setPoints([])
    setMode('etalon')
    setCalque(true)
  }

  function validerEtalon() {
    const n = Number(longueur.replace(',', '.'))
    const [a, c] = points
    if (!a || !c || !(n > 0)) return
    appliquer((q) => (q.fond ? { ...q, fond: etalonner(q.fond, a, c, n) } : q))
    setPoints([])
    setLongueur('')
    setMode(null)
    setCadre(null)
  }

  /**
   * Un meuble du catalogue : lâché à sa place en 3D (exact), ou à placer, d'abord
   * dans la pièce visée (celle où l'on se tient en 3D), choisie, ou celle du meuble choisi.
   */
  function ajouterMeuble(type: TypeMeuble, vise?: { x: number; y: number }, exact = false) {
    if (exact && vise) {
      const neuf = nouveauMeuble(type, Math.round(vise.x), Math.round(vise.y))
      const m = { ...neuf, ...aimanter(plan, neuf, neuf.x, neuf.y) }
      appliquer(poser('meubles', m))
      setSel({ coll: 'meubles', id: m.id })
      return
    }
    const visee = (vise && pieceEn(plan, vise.x, vise.y)) || piece || (meuble ? pieceEn(plan, meuble.x, meuble.y) : undefined)
    // Des toilettes ne vont pas dans le salon, même si l'on s'y tient : leur pièce à elles.
    const permises = piecesPermises(type)
    const ici =
      permises && !(visee && permises.includes(visee.type))
        ? pieces.filter((p) => permises.includes(p.type)).sort((a, b) => permises.indexOf(a.type) - permises.indexOf(b.type))[0]
        : visee
    const c = ici ? { x: ici.x + ici.l / 2, y: ici.y + ici.p / 2 } : centre()
    const neuf = nouveauMeuble(type, arrondi(c.x), arrondi(c.y))
    // Une place libre, d'abord dans cette pièce, sinon là où il va d'habitude.
    const place = pieces.length ? trouverPlace(plan, neuf, ici ? [ici.type] : [], ici?.id) : null
    // Sans place : au milieu de sa pièce, à arranger ; sans pièce pour lui, à côté du plan.
    const m = place ? { ...neuf, ...place } : permises && !ici && pieces.length ? placerTous(plan, [{ meuble: neuf }])[0] : neuf
    appliquer(poser('meubles', m))
    if (!place && pieces.length) setErreur(pasDePlace(neuf))
    setSel({ coll: 'meubles', id: m.id })
    // En 3D, le catalogue reste ouvert pour enchaîner.
    if (vue !== '3d') setCatalogue(false)
  }

  function ajouterOuverture(pc: Piece, type: TypeOuverture, cote: Cote) {
    const largeur = OUVERTURES[type].largeur
    const o: Ouverture = { id: nouvelId(), type, piece: pc.id, cote, largeur, pos: arrondi(Math.max(0, (longueurMur(pc, cote) - largeur) / 2)) }
    appliquer(poser('ouvertures', o))
    setSel({ coll: 'ouvertures', id: o.id })
  }

  // Objets de la liste « Meubler » qu'on sait dessiner et pas encore placés.
  // Ceux dont on a noté les dimensions se posent aussi, en bloc, même hors du catalogue.
  const aPlacer = ctx.donnees.achats.filter((a) => (modeleDepuisNom(a.nom) || dimensionsValides(a.dimensions)) && !meubles.some((m) => m.achat === a.id))

  /** Chaque objet de la liste à sa place (contre un mur, hors des portes…) ; ce qui ne tient pas attend à côté du plan. */
  function placerListe() {
    const nouveaux = aPlacer.flatMap((a) => {
      // « Table + 2 chaises » : la table (reliée à la liste) et ses deux chaises.
      const [type, ...avec] = meublesDepuisNom(a.nom).length ? meublesDepuisNom(a.nom) : (['bloc'] as TypeMeuble[])
      const d = dimensionsValides(a.dimensions)
      const pieces = PIECES_ACHAT[a.piece ?? ''] ?? []
      const meuble: Meuble = {
        ...nouveauMeuble(type, 0, 0, a.id),
        nom: !avec.length && a.nom.length <= 26 ? a.nom : modele(type).nom,
        ...(d ? { l: d.l, p: d.p, ...(d.h ? { h: d.h } : {}) } : {}),
      }
      return [{ meuble, pieces }, ...avec.map((t) => ({ meuble: nouveauMeuble(t, 0, 0), pieces, pres: meuble.id }))]
    })
    // Positions choisies ici, une fois : la modification rejouée en base donne le même plan.
    const poses = placerTous(plan, nouveaux)
    if (poses.length) appliquer((p) => poses.reduce((acc, m) => poser('meubles', m)(acc), p))
  }

  /** Pourquoi ce meuble n'a pas trouvé de place, et quoi faire. */
  function pasDePlace(m: Meuble): string {
    const permises = piecesPermises(m.type)
    if (permises && !pieces.some((p) => permises.includes(p.type)))
      return `« ${m.nom} » va dans ${lesPieces(permises)}, et ce plan n’en a pas : ajoutez la pièce, ou déplacez ce meuble à la main.`
    const ou = permises && permises.length <= 2 ? ` dans ${lesPieces(permises)}` : ''
    return `Pas de place libre pour « ${m.nom} »${ou} : faites de la place, ou déplacez ce meuble à la main.`
  }

  /** Une place libre pour ce meuble, d'abord dans sa pièce (ou celle de la liste). */
  function placerMeuble(m: Meuble): boolean {
    const achat = m.achat ? ctx.donnees.achats.find((a) => a.id === m.achat) : undefined
    const ici = pieceEn(plan, m.x, m.y)
    const voulues = [...(ici ? [ici.type] : []), ...(PIECES_ACHAT[achat?.piece ?? ''] ?? [])]
    const p = trouverPlace(plan, m, voulues, ici?.id)
    if (!p) return false
    appliquer(changer('meubles', m.id, p))
    return true
  }

  /** Les meubles posés à côté du plan, chacun à sa place. */
  function placerEnAttente(ids: string[]) {
    const enAttente = ids.map((id) => plan.meubles?.[id]).filter((m): m is Meuble => !!m)
    const sans = { ...plan, meubles: Object.fromEntries(meubles.filter((m) => !ids.includes(m.id)).map((m) => [m.id, m])) }
    const poses = placerTous(
      sans,
      enAttente.map((meuble) => {
        const achat = meuble.achat ? ctx.donnees.achats.find((a) => a.id === meuble.achat) : undefined
        return { meuble, pieces: PIECES_ACHAT[achat?.piece ?? ''] ?? [] }
      }),
    )
    const places = poses.filter((m) => pieceEn(sans, m.x, m.y))
    if (places.length) appliquer((p) => places.reduce((acc, m) => changer('meubles', m.id, { x: m.x, y: m.y, rot: m.rot })(acc), p))
    if (places.length < enAttente.length) setErreur(`${enAttente.length - places.length} sans place libre : faites de la place, ou posez-les à la main.`)
  }

  // --- Rendu ----------------------------------------------------------------

  const vide = !pieces.length && !fond
  // Les autres annonces où l'on a déjà posé des meubles.
  const autresPlans: { id: string; titre: string; plan: Plan }[] = ctx.donnees.annonces
    .filter((a) => a.id !== annonce.id && liste(a.plan?.meubles).some((m) => !estFixe(m.type)))
    .map((a) => ({ id: a.id, titre: a.titre, plan: a.plan ?? {} }))
  if (essaiGarde && liste(essaiGarde.meubles).some((m) => !estFixe(m.type)))
    autresPlans.unshift({ id: ID_ESSAI, titre: 'Notre essai dans le T2 d’exemple', plan: essaiGarde })
  const photos = annonce.photos ?? []

  const reglagesCalque = (
    <Card className="space-y-3 !p-4">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Calquer le plan de l’annonce</h2>
        <button
          className="ml-auto px-2 text-muted"
          aria-label="Fermer les réglages du calque"
          onClick={() => {
            setCalque(false)
            setMode(null)
            setPoints([])
          }}
        >
          ✕
        </button>
      </div>
      {!fond ? (
        <ChoixPhoto photos={photos} onChoix={(c) => void choisirFond(c)} />
      ) : mode === 'etalon' ? (
        points.length < 2 ? (
          <p className="text-sm">
            <b>Mise à l’échelle.</b> Touchez les deux bouts d’un mur dont vous connaissez la longueur (la cote est souvent écrite
            sur le plan). Zoomez avec + pour être précis.{points.length === 1 && ' Encore un point.'}
          </p>
        ) : (
          <div className="space-y-2">
            <label className="block text-sm">
              <span className="text-muted">Longueur réelle entre les deux points</span>
              <span className="mt-1 flex items-center rounded-xl border border-line bg-surface pr-3">
                <input
                  className="min-h-11 w-full min-w-0 bg-transparent px-3 outline-none"
                  inputMode="decimal"
                  autoFocus
                  value={longueur}
                  onChange={(e) => setLongueur(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && validerEtalon()}
                  placeholder="420"
                />
                <span className="text-xs text-muted">cm</span>
              </span>
            </label>
            <div className="flex gap-2">
              <Button className="flex-1 !min-h-11" onClick={validerEtalon} disabled={!(Number(longueur.replace(',', '.')) > 0)}>
                Mettre à l’échelle
              </Button>
              <Button variant="ghost" className="!min-h-11" onClick={() => setPoints([])}>
                Recommencer
              </Button>
            </div>
          </div>
        )
      ) : (
        <p className="text-sm text-muted">
          Ajoutez les pièces, puis étirez-les avec le rond vert pour suivre les murs dessinés. Les cotes s’affichent en
          centimètres.
        </p>
      )}
      {fond && (
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            <button
              className={`rounded-lg border px-3 py-1.5 ${mode === 'etalon' ? 'border-accent text-accent' : 'border-line'}`}
              aria-pressed={mode === 'etalon'}
              onClick={() => {
                setPoints([])
                setMode(mode === 'etalon' ? null : 'etalon')
              }}
            >
              📏 Échelle
            </button>
            <button
              className={`rounded-lg border px-3 py-1.5 ${mode === 'deplacer' ? 'border-accent text-accent' : 'border-line'}`}
              aria-pressed={mode === 'deplacer'}
              onClick={() => setMode(mode === 'deplacer' ? null : 'deplacer')}
            >
              ✋ Déplacer
            </button>
            <button
              className="rounded-lg border border-line px-3 py-1.5 text-wrong"
              onClick={() => {
                appliquer((q) => {
                  const { fond: _retire, ...reste } = q
                  return reste
                })
                setMode(null)
                setPoints([])
              }}
            >
              Retirer le calque
            </button>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <span className="text-muted">Visibilité</span>
            <input type="range" min={0.15} max={1} step={0.05} value={opacite} onChange={(e) => setOpacite(Number(e.target.value))} className="flex-1" />
          </label>
        </>
      )}
    </Card>
  )

  const catalogueCarte = (
    <Card className="!p-3">
      {(['Salon', 'Chambre', 'Cuisine', 'Salle de bain', 'Divers', 'Déco'] as Categorie[]).map((cat) => (
        <div key={cat} className="mb-2 last:mb-0">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{cat}</div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.entries(CATALOGUE) as [TypeMeuble, (typeof CATALOGUE)[TypeMeuble]][])
              .filter(([, m]) => m.categorie === cat)
              .map(([t, m]) => (
                <button key={t} className="rounded-lg border border-line px-2 py-1 text-left text-sm active:opacity-70" onClick={() => ajouterMeuble(t)}>
                  {m.nom}
                  <span className="ml-1 text-xs text-muted">
                    {m.l}×{m.p}
                  </span>
                </button>
              ))}
          </div>
        </div>
      ))}
    </Card>
  )

  if (vide)
    return (
      <div className="space-y-4">
        <Card className="space-y-3 !p-4">
          <h2 className="font-semibold">Aménager avant d’emménager</h2>
          <p className="text-sm text-muted">
            Dessinez le logement pièce par pièce avec ses dimensions (le plan de l’annonce ou les mesures prises en visite),
            ajoutez portes et fenêtres, puis vos meubles. La vue 3D montre ce que ça donne, et l’application signale ce qui
            coince : passages trop étroits, porte qui heurte un meuble, fenêtre masquée.
          </p>
          <FormEsquisse
            depart={gabaritDe(vivante)}
            onEsquisser={(g) => {
              const e = esquisser(g)
              appliquer(() => e)
              setVue('3d')
            }}
          />
          <p className="pt-1 text-sm text-muted">Ou dessiner le logement soi-même :</p>
          <Button variant="ghost" className="w-full" onClick={ajouterPiece}>
            Commencer par une pièce
          </Button>
          {photos.length > 0 && (
            <Button variant="ghost" className="w-full" onClick={() => setCalque(true)} aria-expanded={calque}>
              Calquer sur le plan de l’annonce
            </Button>
          )}
          {nbAnnuler > 0 && (
            <button className="w-full py-2 text-sm text-accent" onClick={annuler}>
              ↶ Récupérer le plan effacé
            </button>
          )}
        </Card>
        {calque && reglagesCalque}
        {erreur && <p className="text-sm text-wrong">{erreur}</p>}
      </div>
    )

  return (
    <div className="space-y-3">
      {essai && (
        <Card className="space-y-2 !p-4">
          <p className="text-sm">
            <b>Un T2 de 45 m² pour essayer.</b> Posez les meubles de la liste avec « + Notre liste », déplacez-les, regardez en 3D
            ce qui tient. Cet essai est partagé entre vous deux ; une fois une annonce trouvée, reprenez ces meubles dans son plan
            (« Nos meubles d’ailleurs »).
          </p>
          <button
            className="text-sm text-accent"
            onClick={() => {
              if (liste(plan.meubles).some((m) => !estFixe(m.type)) && !confirm('Retirer tous nos meubles du T2 d’exemple ?')) return
              appliquer(() => planEssaiNeuf())
              setSel(null)
              setCadre(null)
            }}
          >
            Repartir du T2 vide
          </button>
        </Card>
      )}
      {plan.esquisse && !essai && (
        <Card className="space-y-2 !p-4">
          <p className="text-sm">
            📏 <b>Esquisse d’après l’annonce.</b> La surface totale est la bonne, mais les dimensions des pièces sont inventées :
            touchez une pièce sur le plan pour la mettre aux vraies mesures (plan de l’annonce, mètre en visite), et déplacez
            portes et fenêtres.
          </p>
          <button className="text-sm text-accent" onClick={() => appliquer((p) => ({ ...p, esquisse: undefined }))}>
            Les mesures sont vérifiées
          </button>
        </Card>
      )}
      {inspirations.length > 0 && (
        <Card className="space-y-2 !p-4">
          <p className="text-sm">
            <b>✨ Nos idées déco</b> : peinture, couleurs des meubles et objets proposés, en un geste (↶ pour revenir).
          </p>
          <div className="flex gap-2">
            <select
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-2 text-sm"
              value={idee}
              onChange={(e) => setIdee(e.target.value)}
              aria-label="Idée déco à essayer"
            >
              {inspirations.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.resultat.titre}
                </option>
              ))}
            </select>
            <Button className="!min-h-11 shrink-0 !px-4 text-sm" onClick={() => essayerIdee(idee)} disabled={!idee}>
              Essayer
            </Button>
          </div>
          {bilanIdee && (
            <p className="text-xs text-muted" role="status">
              {bilanIdee}
            </p>
          )}
        </Card>
      )}
      <div ref={barreVue} className="flex scroll-mt-16 flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-lg border border-line">
          {(['plan', '3d'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVue(v)}
              className={`px-4 py-1.5 ${vue === v ? 'bg-accent-soft font-medium text-accent' : 'text-muted'}`}
              aria-pressed={vue === v}
            >
              {v === 'plan' ? 'Plan' : '3D'}
            </button>
          ))}
        </div>
        {vue === '3d' && (
          <button className="rounded-lg border border-line px-3 py-1.5" onClick={() => setCatalogue(!catalogue)} aria-expanded={catalogue}>
            + Meuble
          </button>
        )}
        {vue === '3d' && aPlacer.length > 0 && (
          <button className="rounded-lg border border-accent px-3 py-1.5 text-accent" onClick={placerListe}>
            + Notre liste ({aPlacer.length})
          </button>
        )}
        {vue === '3d' && nbAnnuler > 0 && (
          <button className="rounded-lg border border-line px-3 py-1.5" onClick={annuler} aria-label="Annuler le dernier changement">
            ↶
          </button>
        )}
        <span className="ml-auto text-xs text-muted">
          {surface(plan)} m² tracés{annonce.surface ? ` · annonce : ${annonce.surface} m²` : ''}
        </span>
      </div>

      {vue === '3d' ? (
        <Suspense fallback={<div className="h-[62dvh] rounded-2xl border border-line" />}>
          <Plan3D
            plan={plan}
            onNord={(nord) => appliquer((p) => ({ ...p, nord }))}
            exposition={expositionDe(vivante)}
            selection={meuble?.id ?? null}
            onSelection={(id) => setSel(id ? { coll: 'meubles', id } : null)}
            onDeplacer={(id, x, y) => {
              const m = plan.meubles?.[id]
              if (!m) return
              setSel({ coll: 'meubles', id })
              appliquer(changer('meubles', id, aimanter(plan, m, x, y)))
            }}
            meubler={catalogue}
            onMeubler={setCatalogue}
            onAjouter={ajouterMeuble}
            cout={cout}
            nous={nous}
            info={erreur}
            onFermerInfo={() => setErreur(null)}
            outils={
              meuble ? (
                <>
                  <span className="max-w-32 truncate px-2 font-medium">{meuble.nom}</span>
                  <button
                    className="grid h-9 w-9 place-items-center rounded-full"
                    aria-label={`Tourner : ${meuble.nom}`}
                    onClick={() => appliquer(changer('meubles', meuble.id, { rot: ((meuble.rot + 90) % 360) as Rotation }))}
                  >
                    ↻
                  </button>
                  <button
                    className="grid h-9 w-9 place-items-center rounded-full"
                    aria-label={`Retirer : ${meuble.nom}`}
                    onClick={() => {
                      appliquer(retirer('meubles', meuble.id))
                      setSel(null)
                    }}
                  >
                    🗑️
                  </button>
                  <button className="grid h-9 w-9 place-items-center rounded-full text-muted" aria-label="Désélectionner" onClick={() => setSel(null)}>
                    ✕
                  </button>
                </>
              ) : undefined
            }
          />
        </Suspense>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            <button className="rounded-lg border border-line px-3 py-1.5" onClick={ajouterPiece}>
              + Pièce
            </button>
            <button className="rounded-lg border border-line px-3 py-1.5" onClick={() => setCatalogue(!catalogue)} aria-expanded={catalogue}>
              + Meuble
            </button>
            {autresPlans.length > 0 && (
              <button className="rounded-lg border border-line px-3 py-1.5" onClick={() => setAilleurs(!ailleurs)} aria-expanded={ailleurs}>
                Nos meubles d’ailleurs
              </button>
            )}
            {aPlacer.length > 0 && (
              <button className="rounded-lg border border-accent px-3 py-1.5 text-accent" onClick={placerListe}>
                + Notre liste ({aPlacer.length})
              </button>
            )}
            {!essai && (
              <button className="rounded-lg border border-line px-3 py-1.5" onClick={() => setCalque(!calque)} aria-expanded={calque}>
                Calque
              </button>
            )}
            <button className="rounded-lg border border-line px-3 py-1.5 disabled:opacity-40" onClick={annuler} disabled={!nbAnnuler} aria-label="Annuler le dernier changement">
              ↶
            </button>
            <div className="ml-auto flex overflow-hidden rounded-lg border border-line">
              <button className="px-3 py-1.5" onClick={() => zoomer(1 / 1.3)} aria-label="Zoomer">
                +
              </button>
              <button className="border-x border-line px-3 py-1.5" onClick={() => zoomer(1.3)} aria-label="Dézoomer">
                −
              </button>
              <button className="px-3 py-1.5" onClick={() => setCadre(null)} aria-label="Tout voir">
                ⤢
              </button>
            </div>
          </div>

          {calque && reglagesCalque}

          {ailleurs && (
            <Card className="space-y-2 !p-4">
              <p className="text-sm text-muted">
                Reprendre les meubles posés sur un autre plan, pour voir s’ils tiennent ici (douche, WC et cuisine restent là-bas). Ils arrivent à droite du
                plan, dans la même disposition : faites-les glisser dans les pièces.
              </p>
              {autresPlans.map((a) => (
                <button
                  key={a.id}
                  className="flex w-full items-center gap-2 rounded-xl border border-line px-3 py-2 text-left text-sm active:opacity-70"
                  onClick={() => {
                    appliquer(reprendreMeubles(a.plan))
                    setAilleurs(false)
                    setCadre(null)
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{a.titre}</span>
                  <span className="shrink-0 text-xs text-muted">{liste(a.plan.meubles).filter((m) => !estFixe(m.type)).length} meubles</span>
                </button>
              ))}
            </Card>
          )}

          {catalogue && catalogueCarte}

          <svg
            ref={svg}
            viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
            className="h-[58dvh] min-h-72 w-full touch-none select-none rounded-2xl border border-line bg-[#fbfaf8]"
            onPointerDown={surFond}
            onPointerMove={bouger}
            onPointerUp={finir}
            onPointerCancel={finir}
            role="img"
            aria-label="Plan du logement vu de dessus"
          >
            {fond && urlsFond[fond.photo] && (
              <image
                href={urlsFond[fond.photo]}
                x={fond.x}
                y={fond.y}
                width={fond.l}
                height={fond.l * fond.ratio}
                opacity={opacite}
                preserveAspectRatio="none"
                pointerEvents="none"
              />
            )}
            {pieces.map((pc) => (
              <g key={pc.id}>
                <rect
                  x={pc.x}
                  y={pc.y}
                  width={pc.l}
                  height={pc.p}
                  fill={TYPES_PIECE[pc.type]?.sol ?? '#eee'}
                  fillOpacity={fond ? 0.35 : 1}
                  stroke={sel?.id === pc.id ? 'var(--color-accent)' : 'none'}
                  strokeWidth={fs / 4}
                  onPointerDown={(e) =>
                    commencer(
                      e,
                      {
                        type: 'piece',
                        id: pc.id,
                        depart: point(e),
                        x: pc.x,
                        y: pc.y,
                        // Les meubles posés dans la pièce la suivent.
                        meubles: meubles.filter((m) => m.x >= pc.x && m.x <= pc.x + pc.l && m.y >= pc.y && m.y <= pc.y + pc.p).map((m) => m.id),
                        bouge: false,
                      },
                      { coll: 'pieces', id: pc.id },
                    )
                  }
                />
              </g>
            ))}

            {lesMurs
              .filter((w) => w.z1 === 0)
              .map((w, i) => {
                const fenetre = w.z2 < 150
                const [x1, y1, x2, y2] = w.o === 'h' ? [w.a, w.c, w.b, w.c] : [w.c, w.a, w.c, w.b]
                return fenetre ? (
                  <g key={i} pointerEvents="none">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#7fb3cc" strokeWidth={10} />
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fbfaf8" strokeWidth={4} />
                  </g>
                ) : (
                  <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3f3b36" strokeWidth={10} strokeLinecap="square" pointerEvents="none" />
                )
              })}

            {ouvertures.map((o) => {
              const pc = plan.pieces?.[o.piece]
              if (!pc) return null
              const l = ligneOuverture(o, pc)
              const [x1, y1, x2, y2] = l.o === 'h' ? [l.a, l.c, l.b, l.c] : [l.c, l.a, l.c, l.b]
              const choisi = sel?.id === o.id
              // Arc de la porte : de la porte grande ouverte jusqu'à sa position fermée, autour de la charnière.
              let arc = null
              const bt = battant(o, pc)
              if (bt) {
                const r = o.largeur
                const u = { x: bt.ouverte.x - bt.charniere.x, y: bt.ouverte.y - bt.charniere.y }
                const v = { x: bt.fermee.x - bt.charniere.x, y: bt.fermee.y - bt.charniere.y }
                const balayage = u.x * v.y - u.y * v.x > 0 ? 1 : 0
                arc = (
                  <g pointerEvents="none" stroke="#6d675e" fill="none" strokeWidth={2}>
                    <line x1={bt.charniere.x} y1={bt.charniere.y} x2={bt.ouverte.x} y2={bt.ouverte.y} />
                    <path d={`M ${bt.ouverte.x} ${bt.ouverte.y} A ${r} ${r} 0 0 ${balayage} ${bt.fermee.x} ${bt.fermee.y}`} strokeDasharray="6 5" />
                  </g>
                )
              }
              return (
                <g key={o.id}>
                  {arc}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={choisi ? 'var(--color-accent)' : 'transparent'}
                    strokeWidth={choisi ? 12 : 30}
                    onPointerDown={(e) => commencer(e, { type: 'ouverture', id: o.id, depart: point(e), pos: o.pos, bouge: false }, { coll: 'ouvertures', id: o.id })}
                  />
                </g>
              )
            })}

            {meubles
              .slice()
              // Les tapis dessous, la déco accrochée par-dessus.
              .sort((a, c) => rangDessin(a.type) - rangDessin(c.type))
              .map((m) => {
                const bx = boite(m)
                const plat = modele(m.type).plat || !!accroche(m.type)
                const choisi = sel?.id === m.id
                const gene = remarques.some((r) => !r.attente && r.ids.includes(m.id))
                const lw = bx.x2 - bx.x1
                const lh = bx.y2 - bx.y1
                // Trait épais côté dos (tête de lit, dossier) pour voir l'orientation.
                const dos =
                  m.rot === 0
                    ? [bx.x1, bx.y1, bx.x2, bx.y1]
                    : m.rot === 90
                      ? [bx.x2, bx.y1, bx.x2, bx.y2]
                      : m.rot === 180
                        ? [bx.x1, bx.y2, bx.x2, bx.y2]
                        : [bx.x1, bx.y1, bx.x1, bx.y2]
                const taille = Math.min(fs * 0.62, (Math.max(lw, lh) / Math.max(4, m.nom.length)) * 1.6)
                return (
                  <g
                    key={m.id}
                    onPointerDown={(e) => commencer(e, { type: 'meuble', id: m.id, depart: point(e), x: m.x, y: m.y, bouge: false }, { coll: 'meubles', id: m.id })}
                  >
                    <Contour
                      m={m}
                      fill={m.couleur ?? COULEURS_CATEGORIE[modele(m.type).categorie]}
                      fillOpacity={plat ? 0.45 : 0.95}
                      stroke={choisi ? 'var(--color-accent)' : gene ? 'var(--color-wrong)' : '#6b665e'}
                      strokeWidth={choisi ? fs / 4 : gene ? fs / 6 : 1.5}
                      strokeDasharray={plat ? '6 4' : undefined}
                    />
                    {!plat && !('cercle' in (forme(m) ?? {})) && <line x1={dos[0]} y1={dos[1]} x2={dos[2]} y2={dos[3]} stroke="#4a463f" strokeWidth={4} pointerEvents="none" />}
                    {taille > fs * 0.3 && (
                      <text
                        x={m.x}
                        y={m.y + taille * 0.35}
                        textAnchor="middle"
                        fontSize={taille}
                        fill={m.couleur && fonce(m.couleur) ? '#fff' : '#3b3833'}
                        pointerEvents="none"
                        transform={lh > lw * 1.4 ? `rotate(-90 ${m.x} ${m.y})` : undefined}
                      >
                        {m.nom}
                      </text>
                    )}
                  </g>
                )
              })}

            {pieces.map((pc) => (
              <g key={pc.id} pointerEvents="none" paintOrder="stroke" stroke="#fbfaf8" strokeWidth={fs / 5} strokeLinejoin="round">
                <text x={pc.x + 12} y={pc.y + 12 + fs * 0.8} fontSize={fs * 0.8} fill="#4b4740" fontWeight={600}>
                  {pc.nom}
                </text>
                {pc.type !== 'balcon' && (
                  <text x={pc.x + 12} y={pc.y + 12 + fs * 1.6} fontSize={fs * 0.62} fill="#7b766c">
                    {(Math.round((pc.l * pc.p) / 1000) / 10).toString().replace('.', ',')} m²
                  </text>
                )}
              </g>
            ))}

            {meuble &&
              cotes(plan, meuble).map((c, i) => {
                const vertical = c.x1 === c.x2
                const t = fs * 0.25
                return (
                  <g key={i} pointerEvents="none" stroke="var(--color-accent)" strokeWidth={fs / 12}>
                    <line x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2} strokeDasharray={`${fs / 4} ${fs / 6}`} />
                    {vertical ? (
                      <>
                        <line x1={c.x1 - t} y1={c.y1} x2={c.x1 + t} y2={c.y1} />
                        <line x1={c.x2 - t} y1={c.y2} x2={c.x2 + t} y2={c.y2} />
                      </>
                    ) : (
                      <>
                        <line x1={c.x1} y1={c.y1 - t} x2={c.x1} y2={c.y1 + t} />
                        <line x1={c.x2} y1={c.y2 - t} x2={c.x2} y2={c.y2 + t} />
                      </>
                    )}
                    <text
                      x={(c.x1 + c.x2) / 2 + (vertical ? fs * 0.3 : 0)}
                      y={(c.y1 + c.y2) / 2 + (vertical ? fs * 0.22 : -fs * 0.3)}
                      textAnchor={vertical ? 'start' : 'middle'}
                      fontSize={fs * 0.6}
                      fill="var(--color-accent)"
                      stroke="#fbfaf8"
                      strokeWidth={fs / 6}
                      paintOrder="stroke"
                      fontWeight={600}
                    >
                      {c.longueur}
                    </text>
                  </g>
                )
              })}

            {piece && (
              <g>
                <text x={piece.x + piece.l / 2} y={piece.y - fs * 0.5} textAnchor="middle" fontSize={fs * 0.7} fill="var(--color-accent)" pointerEvents="none">
                  {piece.l} cm
                </text>
                <text
                  x={piece.x - fs * 0.5}
                  y={piece.y + piece.p / 2}
                  textAnchor="middle"
                  fontSize={fs * 0.7}
                  fill="var(--color-accent)"
                  pointerEvents="none"
                  transform={`rotate(-90 ${piece.x - fs * 0.5} ${piece.y + piece.p / 2})`}
                >
                  {piece.p} cm
                </text>
                <circle
                  cx={piece.x + piece.l}
                  cy={piece.y + piece.p}
                  r={fs * 0.7}
                  fill="var(--color-accent)"
                  stroke="#fff"
                  strokeWidth={3}
                  onPointerDown={(e) => commencer(e, { type: 'taille', id: piece.id, depart: point(e), l: piece.l, p: piece.p, bouge: false }, null)}
                />
              </g>
            )}
            {mode && fond && (
              <rect
                x={vb.x}
                y={vb.y}
                width={vb.w}
                height={vb.h}
                fill="transparent"
                style={{ cursor: mode === 'etalon' ? 'crosshair' : 'move' }}
                onPointerDown={(e) => {
                  const p = point(e)
                  if (mode === 'deplacer') return commencer(e, { type: 'calque', depart: p, x: fond.x, y: fond.y, bouge: false }, null)
                  e.stopPropagation()
                  setPoints((pts) => (pts.length >= 2 ? [{ x: p.x, y: p.y }] : [...pts, { x: p.x, y: p.y }]))
                }}
              />
            )}
            {mode === 'etalon' && (
              <g pointerEvents="none" stroke="var(--color-accent)" fill="var(--color-accent)">
                {points.length === 2 && <line x1={points[0].x} y1={points[0].y} x2={points[1].x} y2={points[1].y} strokeWidth={fs / 6} />}
                {points.map((q, i) => (
                  <circle key={i} cx={q.x} cy={q.y} r={fs * 0.3} stroke="#fff" strokeWidth={fs / 10} />
                ))}
              </g>
            )}
            {plan.nord != null && (
              // La boussole, dans le coin du cadre : réglée depuis « ☀️ Soleil » en 3D.
              <g
                pointerEvents="none"
                transform={`translate(${vb.x + vb.w - fs * 1.6} ${vb.y + fs * 1.8}) rotate(${plan.nord})`}
                aria-label="Nord"
              >
                <circle r={fs * 0.95} fill="#fbfaf8" fillOpacity={0.85} stroke="#b9b2a8" strokeWidth={fs / 18} />
                <path d={`M 0 ${-fs * 0.75} L ${fs * 0.28} ${fs * 0.35} L 0 ${fs * 0.15} L ${-fs * 0.28} ${fs * 0.35} Z`} fill="#3d3a36" />
                <text
                  y={-fs * 1.15}
                  fontSize={fs * 0.6}
                  textAnchor="middle"
                  fontWeight={600}
                  fill="#3d3a36"
                  transform={`rotate(${-plan.nord} 0 ${-fs * 1.15})`}
                  dominantBaseline="central"
                >
                  N
                </text>
              </g>
            )}
          </svg>
          <p className="text-xs text-muted">
            Touchez un élément pour le régler, faites-le glisser pour le déplacer (il se colle aux murs). Le rond vert agrandit
            la pièce. {clavier ? 'Molette pour zoomer ; Suppr, R (tourner), flèches et Ctrl+Z au clavier.' : 'Deux doigts pour zoomer.'}
          </p>
        </>
      )}

      {erreur && <p className="text-sm text-wrong">{erreur}</p>}

      {vue === '3d' && meuble && (
        <Card key={meuble.id} className="space-y-2 !p-3">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-medium">{meuble.nom}</span>
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {meuble.l} × {meuble.p} cm
            </span>
            <button className="shrink-0 px-2 text-muted" aria-label="Ne plus choisir ce meuble" onClick={() => setSel(null)}>
              ✕
            </button>
          </div>
          {remarques
            .filter((r) => !r.attente && r.ids.includes(meuble.id))
            .map((r) => (
              <p key={r.texte} className="text-sm">
                ⚠️ {r.texte}
              </p>
            ))}
          <div className="flex flex-wrap gap-2 text-sm">
            <button
              className="rounded-lg border border-line px-3 py-1.5"
              onClick={() => appliquer(changer('meubles', meuble.id, { rot: ((meuble.rot + 90) % 360) as Rotation }))}
            >
              ↻ Tourner
            </button>
            <button
              className="rounded-lg border border-line px-3 py-1.5"
              onClick={() => {
                if (!placerMeuble(meuble)) setErreur(pasDePlace(meuble))
              }}
            >
              🪄 Lui trouver une place
            </button>
            <button
              className="rounded-lg border border-line px-3 py-1.5"
              onClick={() => setVue('plan')}
            >
              Régler sur le plan
            </button>
            <button
              className="ml-auto rounded-lg px-2 py-1.5 text-wrong"
              onClick={() => {
                appliquer(retirer('meubles', meuble.id))
                setSel(null)
              }}
            >
              Retirer
            </button>
          </div>
        </Card>
      )}

      {vue === 'plan' && piece && (
        <Card key={piece.id} className="space-y-3 !p-4">
          <div className="grid grid-cols-2 gap-3">
            <ChampTexte label="Nom" valeur={piece.nom} onValide={(nom) => appliquer(changer('pieces', piece.id, { nom }))} />
            <Liste
              label="Type"
              valeur={piece.type}
              options={(Object.keys(TYPES_PIECE) as TypePiece[]).map((t) => [t, TYPES_PIECE[t].label])}
              onChange={(type) => appliquer(changer('pieces', piece.id, { type }))}
            />
            <ChampCm label="Largeur" valeur={piece.l} min={50} onValide={(l) => redimensionner(piece, 'x', l)} />
            <ChampCm label="Longueur" valeur={piece.p} min={50} onValide={(p) => redimensionner(piece, 'y', p)} />
          </div>
          {liste(plan.pieces).length > 1 && (
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={suivre} onChange={(e) => setSuivre(e.target.checked)} className="h-5 w-5 accent-[var(--color-accent)]" />
              <span>
                Les pièces autour suivent <span className="text-muted">(à droite et en dessous, portes et meubles compris)</span>
              </span>
            </label>
          )}
          <Liste
            label="Sol"
            valeur={piece.revetement ?? ''}
            options={[['', 'D’origine'], ...(Object.keys(REVETEMENTS) as Revetement[]).map((r): [string, string] => [r, REVETEMENTS[r].label])]}
            onChange={(r) => appliquer(changer('pieces', piece.id, { revetement: (r || undefined) as Revetement | undefined }))}
          />
          <Nuancier label="Peinture des murs" couleurs={PEINTURES} valeur={piece.mur} onChoix={(mur) => appliquer(changer('pieces', piece.id, { mur }))} />
          <AjoutOuverture onAjout={(type, cote) => ajouterOuverture(piece, type, cote)} />
          <button
            className="text-sm text-wrong"
            onClick={() => {
              if (!window.confirm(`Supprimer « ${piece.nom} » et ses portes et fenêtres ?`)) return
              appliquer(retirer('pieces', piece.id))
              setSel(null)
            }}
          >
            Supprimer la pièce
          </button>
        </Card>
      )}

      {vue === 'plan' && ouverture && plan.pieces?.[ouverture.piece] && (
        <Card key={ouverture.id} className="space-y-3 !p-4">
          <div className="grid grid-cols-2 gap-3">
            <Liste
              label="Type"
              valeur={ouverture.type}
              options={(Object.keys(OUVERTURES) as TypeOuverture[]).map((t) => [t, OUVERTURES[t].label])}
              onChange={(type) => appliquer(changer('ouvertures', ouverture.id, { type }))}
            />
            <Liste
              label="Mur"
              valeur={ouverture.cote}
              options={(Object.keys(COTES) as Cote[]).map((c) => [c, `${plan.pieces![ouverture.piece].nom}, ${COTES[c]}`])}
              onChange={(cote) => appliquer(changer('ouvertures', ouverture.id, { cote }))}
            />
            <ChampCm label="Depuis le coin" valeur={ouverture.pos} min={0} onValide={(pos) => appliquer(changer('ouvertures', ouverture.id, { pos }))} />
            <ChampCm label="Largeur" valeur={ouverture.largeur} min={30} onValide={(largeur) => appliquer(changer('ouvertures', ouverture.id, { largeur }))} />
          </div>
          {(ouverture.type === 'porte' || ouverture.type === 'porte_entree') && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                className="flex-1 !min-h-11 text-sm"
                onClick={() => appliquer(changer('ouvertures', ouverture.id, { charniereFin: !ouverture.charniereFin }))}
              >
                ⇄ Charnière de l’autre côté
              </Button>
              <Button
                variant="ghost"
                className="flex-1 !min-h-11 text-sm"
                onClick={() => appliquer(changer('ouvertures', ouverture.id, { exterieur: !ouverture.exterieur }))}
              >
                ⇅ S’ouvre {ouverture.exterieur ? 'dans la pièce' : 'vers l’extérieur'}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted">
            Glissez-la le long du mur pour la déplacer.
            {(ouverture.type === 'porte' || ouverture.type === 'porte_entree') &&
              ` Elle s’ouvre ${ouverture.exterieur ? 'hors de' : 'dans'} « ${plan.pieces![ouverture.piece].nom} ».`}
          </p>
          <button
            className="text-sm text-wrong"
            onClick={() => {
              appliquer(retirer('ouvertures', ouverture.id))
              setSel(null)
            }}
          >
            Supprimer
          </button>
        </Card>
      )}

      {vue === 'plan' && meuble && (
        <Card key={meuble.id} className="space-y-3 !p-4">
          <ChampTexte label="Nom" valeur={meuble.nom} onValide={(nom) => appliquer(changer('meubles', meuble.id, { nom }))} />
          <div className="grid grid-cols-3 gap-2">
            <ChampCm label="Largeur" valeur={meuble.l} onValide={(l) => appliquer(changer('meubles', meuble.id, { l }))} />
            <ChampCm label="Profondeur" valeur={meuble.p} onValide={(p) => appliquer(changer('meubles', meuble.id, { p }))} />
            <ChampCm label="Hauteur" valeur={meuble.h} onValide={(h) => appliquer(changer('meubles', meuble.id, { h }))} />
          </div>
          {TEINTABLES[meuble.type] && (
            <Nuancier
              label={TEINTABLES[meuble.type]!}
              couleurs={COULEURS_MEUBLE}
              valeur={meuble.couleur}
              onChoix={(couleur) => appliquer(changer('meubles', meuble.id, { couleur }))}
            />
          )}
          {meuble.achat ? (
            <LienListe
              meuble={meuble}
              achat={ctx.donnees.achats.find((a) => a.id === meuble.achat)}
              onReprendre={(d) => appliquer(changer('meubles', meuble.id, { l: d.l, p: d.p, ...(d.h ? { h: d.h } : {}) }))}
              onNoter={(dimensions) =>
                void majAchat(meuble.achat!, { dimensions })
                  .then(() => ctx.recharger())
                  .catch((e: Error) => setErreur(`Pas noté dans la liste : ${e.message}`))
              }
            />
          ) : (
            <button className="text-sm font-medium text-accent" onClick={() => void ajouterALaListe(meuble)}>
              + Ajouter à notre liste « Meubler »
            </button>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" className="flex-1 !min-h-11" onClick={() => appliquer(changer('meubles', meuble.id, { rot: (((meuble.rot + 90) % 360) as Rotation) }))}>
              ↻ Tourner
            </Button>
            <Button
              variant="ghost"
              className="flex-1 !min-h-11"
              onClick={() => {
                if (!placerMeuble(meuble)) setErreur(pasDePlace(meuble))
              }}
            >
              🪄 Lui trouver une place
            </Button>
            <Button
              variant="ghost"
              className="flex-1 !min-h-11"
              onClick={() => {
                const copie: Meuble = { ...meuble, id: nouvelId(), x: meuble.x + 20, y: meuble.y + 20, achat: undefined }
                delete copie.achat
                appliquer(poser('meubles', copie))
                setSel({ coll: 'meubles', id: copie.id })
              }}
            >
              Dupliquer
            </Button>
          </div>
          <button
            className="text-sm text-wrong"
            onClick={() => {
              appliquer(retirer('meubles', meuble.id))
              setSel(null)
            }}
          >
            Supprimer
          </button>
        </Card>
      )}

      {remarques.length > 0 && (
        <>
          <Titre>À vérifier</Titre>
          <Card className="!p-2">
            <ul>
              {remarques.map((r) => (
                <li key={r.texte} className="flex items-center gap-1">
                  <button
                    className="min-w-0 flex-1 rounded-lg px-2 py-2 text-left text-sm active:bg-line/50"
                    onClick={() => {
                      const id = r.ids.find((x) => plan.meubles?.[x]) ?? r.ids[0]
                      setSel({ coll: plan.meubles?.[id] ? 'meubles' : 'ouvertures', id })
                      setVue('plan')
                    }}
                  >
                    {r.attente ? '📦' : '⚠️'} {r.texte}
                  </button>
                  {r.attente && (
                    <button className="shrink-0 rounded-lg border border-accent px-3 py-1.5 text-sm text-accent" onClick={() => placerEnAttente(r.ids)}>
                      🪄 Placer
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {(meubles.length > 0 || dispositions.length > 0) && (
        <>
          <Titre>Dispositions</Titre>
          <Card className="space-y-3 !p-3">
            {dispositions.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {dispositions.map(([id, d]) => (
                  <div key={id} className={`rounded-xl border p-1.5 ${actuelle === id ? 'border-accent bg-accent-soft/40' : 'border-line'}`}>
                    <button
                      className="block w-full text-left"
                      aria-label={actuelle === id ? `« ${d.nom} », sur le plan` : `Reprendre « ${d.nom} »`}
                      onClick={() => {
                        if (actuelle === id) return
                        if (actuelle == null && meubles.length && !window.confirm('Les meubles tels qu’ils sont posés ne sont pas gardés. Les remplacer quand même ? (↶ pour revenir)'))
                          return
                        appliquer(reprendreDisposition(id))
                        setSel(null)
                      }}
                    >
                      <ApercuPlan plan={{ ...plan, meubles: d.meubles }} className="h-24" />
                      <span className="mt-1 block truncate text-xs font-medium">{d.nom}</span>
                      <span className="block text-xs text-muted">{actuelle === id ? 'Sur le plan' : 'Toucher pour la reprendre'}</span>
                    </button>
                    <button
                      className="mt-0.5 text-xs text-muted underline underline-offset-2"
                      onClick={() => window.confirm(`Oublier « ${d.nom} » ?`) && appliquer(oublierDisposition(id))}
                    >
                      Oublier
                    </button>
                  </div>
                ))}
              </div>
            )}
            {meubles.length > 0 && actuelle == null && (
              <button
                className="text-sm font-medium text-accent"
                onClick={() => {
                  const nom = window.prompt('Nom de cette disposition', `Disposition ${String.fromCharCode(65 + dispositions.length)}`)?.trim()
                  if (nom) appliquer(garderDisposition(nouvelId(), nom, new Date().toISOString()))
                }}
              >
                ＋ Garder cette disposition
              </button>
            )}
            <p className="text-xs text-muted">
              {dispositions.length
                ? 'Déplacez les meubles pour essayer autre chose, gardez-la aussi, puis passez de l’une à l’autre (en 3D aussi).'
                : 'Gardez la disposition actuelle avant d’en essayer une autre (canapé face à la fenêtre, puis face au mur…) : on passe ensuite de l’une à l’autre.'}
            </p>
          </Card>
        </>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2 text-sm">
        {liste(plan.pieces).length > 0 && (
          <button className="font-medium text-accent underline underline-offset-2" onClick={imprimer}>
            Imprimer à l’échelle
          </button>
        )}
        {meubles.length > 0 && (
          <button
            className="text-muted underline underline-offset-2"
            onClick={() => window.confirm('Retirer tous les meubles du plan ?') && appliquer(effacerMeubles)}
          >
            Retirer tous les meubles
          </button>
        )}
        <button
          className="text-wrong underline underline-offset-2"
          onClick={() => {
            if (!window.confirm('Effacer tout le plan (pièces, portes, fenêtres et meubles) ?')) return
            appliquer(toutEffacer)
            setSel(null)
            setCadre(null)
          }}
        >
          Effacer le plan
        </button>
      </div>
    </div>
  )
}

/** Couleur foncée : écrire en blanc dessus. */
function fonce(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140
}

function Nuancier({
  label,
  couleurs,
  valeur,
  onChoix,
}: {
  label: string
  couleurs: { nom: string; couleur: string }[]
  valeur: string | undefined
  onChoix: (c: string | undefined) => void
}) {
  return (
    <div className="text-sm">
      <div className="mb-1.5 text-muted">
        {label}
        {valeur && <span className="ml-1">: {couleurs.find((c) => c.couleur === valeur)?.nom ?? valeur}</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onChoix(undefined)}
          aria-pressed={!valeur}
          className={`h-8 rounded-full border px-3 text-xs ${!valeur ? 'border-accent text-accent' : 'border-line text-muted'}`}
        >
          D’origine
        </button>
        {couleurs.map((c) => (
          <button
            key={c.couleur}
            onClick={() => onChoix(c.couleur)}
            aria-label={c.nom}
            title={c.nom}
            aria-pressed={valeur === c.couleur}
            className={`h-8 w-8 rounded-full border border-black/15 ${valeur === c.couleur ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : ''}`}
            style={{ background: c.couleur }}
          />
        ))}
      </div>
    </div>
  )
}

function ChoixPhoto({ photos, onChoix }: { photos: string[]; onChoix: (chemin: string) => void }) {
  const urls = useUrls(photos)
  if (!photos.length)
    return (
      <p className="text-sm text-muted">
        Ajoutez d’abord une capture du plan aux photos de l’annonce (depuis sa fiche), puis revenez ici.
      </p>
    )
  return (
    <div>
      <p className="mb-2 text-sm text-muted">Quelle photo montre le plan ?</p>
      <div className="flex flex-wrap gap-2">
        {photos.map((c, i) => (
          <button key={c} onClick={() => onChoix(c)} className="h-20 w-20 overflow-hidden rounded-xl border border-line bg-line/50" aria-label={`Photo ${i + 1}`}>
            {urls[c] && <img src={urls[c]} alt="" className="h-full w-full object-cover" />}
          </button>
        ))}
      </div>
    </div>
  )
}

function AjoutOuverture({ onAjout }: { onAjout: (type: TypeOuverture, cote: Cote) => void }) {
  const [cote, setCote] = useState<Cote>('n')
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-2 flex items-center gap-2 text-sm">
        <span className="text-muted">Ajouter sur le mur</span>
        <select className="rounded-lg border border-line bg-surface px-2 py-1" value={cote} onChange={(e) => setCote(e.target.value as Cote)}>
          {(Object.keys(COTES) as Cote[]).map((c) => (
            <option key={c} value={c}>
              {COTES[c]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(['porte', 'fenetre', 'porte_fenetre', 'passage', 'porte_entree'] as TypeOuverture[]).map((t) => (
          <button key={t} className="rounded-lg border border-line px-2 py-1 text-sm active:opacity-70" onClick={() => onAjout(t, cote)}>
            + {OUVERTURES[t].label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Le lien d'un meuble du plan avec notre liste « Meubler » : les dimensions
 * notées dans la liste font foi ; celles du plan peuvent y être reportées.
 */
function LienListe({
  meuble,
  achat,
  onReprendre,
  onNoter,
}: {
  meuble: Meuble
  achat: Achat | undefined
  onReprendre: (d: Dimensions) => void
  onNoter: (d: Dimensions) => void
}) {
  if (!achat) return <p className="text-xs text-muted">De notre liste « Meubler » : objet retiré de la liste.</p>
  const liste = dimensionsValides(achat.dimensions)
  const ici: Dimensions = { l: meuble.l, p: meuble.p, h: meuble.h }
  const pareil = liste && liste.l === meuble.l && liste.p === meuble.p && (!liste.h || liste.h === meuble.h)
  return (
    <div className="space-y-1 text-xs text-muted">
      <p>
        De notre liste « Meubler » : {achat.nom}
        {liste ? ` (${texteDimensions(liste)})` : ''}.
      </p>
      {liste && !pareil && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <button className="font-medium text-accent" onClick={() => onReprendre(liste)}>
            Reprendre {texteDimensions(liste)}
          </button>
          <button className="font-medium text-accent" onClick={() => onNoter(ici)}>
            Noter {texteDimensions(ici)} dans la liste
          </button>
        </div>
      )}
      {!liste && (
        <button className="font-medium text-accent" onClick={() => onNoter(ici)}>
          Noter ces dimensions dans la liste, pour les autres plans
        </button>
      )}
    </div>
  )
}

/** Le type de logement et ses grandes lignes, pour une première esquisse du plan. */
function FormEsquisse({ depart, onEsquisser }: { depart: Gabarit; onEsquisser: (g: Gabarit) => void }) {
  const [g, setG] = useState(depart)
  const [texteSurface, setTexteSurface] = useState(String(depart.surface))
  const maj = (p: Partial<Gabarit>) => setG((x) => ({ ...x, ...p }))
  const pastille = (actif: boolean) =>
    `min-h-10 rounded-full border px-3 text-sm ${actif ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-ink'}`
  const options: { cle: 'cuisineSeparee' | 'balcon' | 'wcSepare' | 'radiateurs'; label: string; inverse?: boolean }[] = [
    { cle: 'cuisineSeparee', label: 'Cuisine à part' },
    { cle: 'balcon', label: 'Balcon' },
    ...(g.pieces > 1 ? [{ cle: 'wcSepare' as const, label: 'WC séparé' }] : []),
    { cle: 'radiateurs', label: 'Chauffage au sol', inverse: true },
  ]
  const valide = g.surface >= 12 && g.surface <= 200
  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <p className="text-sm font-medium">Esquisser d’après l’annonce</p>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Type de logement">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" className={pastille(g.pieces === n)} aria-pressed={g.pieces === n} onClick={() => maj({ pieces: n, wcSepare: n > 1 && g.surface >= 35 })}>
            {nomType(n)}
          </button>
        ))}
        <label className="flex items-center gap-1.5 text-sm">
          <input
            inputMode="numeric"
            aria-label="Surface en m²"
            value={texteSurface}
            onChange={(e) => {
              setTexteSurface(e.target.value)
              const v = Number(e.target.value.replace(',', '.'))
              if (Number.isFinite(v)) maj({ surface: Math.round(v) })
            }}
            className="min-h-10 w-16 rounded-xl border border-line bg-surface px-2 text-center text-base text-ink outline-none focus:border-accent"
          />
          m²
        </label>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ce qu’il y a">
        {options.map((o) => {
          const actif = o.inverse ? !g[o.cle] : g[o.cle]
          return (
            <button key={o.cle} type="button" className={pastille(actif)} aria-pressed={actif} onClick={() => maj({ [o.cle]: !g[o.cle] })}>
              {o.label}
            </button>
          )
        })}
        {depart.chambre && g.pieces === 2 && (
          <button type="button" className={pastille(!!g.chambre)} aria-pressed={!!g.chambre} onClick={() => maj({ chambre: g.chambre ? null : depart.chambre })}>
            Chambre mesurée : {(depart.chambre.a / 100).toLocaleString('fr-FR')} × {(depart.chambre.b / 100).toLocaleString('fr-FR')} m
          </button>
        )}
      </div>
      <Button className="w-full" disabled={!valide} onClick={() => onEsquisser(g)}>
        Esquisser {g.pieces > 1 ? `ce ${nomType(g.pieces)}` : 'ce studio'} de {g.surface} m²
      </Button>
      <p className="text-xs text-muted">
        Les pièces sont réparties d’après la surface, avec cuisine, salle de bain et radiateurs déjà posés. Il restera à les
        mettre aux vraies mesures, mais on peut tout de suite y poser nos meubles et regarder en 3D.
        {g.pieces === 2 && !depart.chambre && ' Notez les mesures de la chambre pendant la visite : l’esquisse les reprendra.'}
      </p>
    </div>
  )
}
