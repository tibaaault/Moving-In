// Idées déco : appliquer au plan ce que Claude a tiré d'un tableau Pinterest
// (peinture des murs, couleurs des meubles, objets proposés), et passer une
// idée dans la liste « Meubler ».

import type { Analyse, Idee, PieceIdee } from '../../supabase/functions/appart-deco/analyse.ts'
import { CATALOGUE, liste, modele, nouveauMeuble, TEINTABLES, type Meuble, type Modif, type Piece, type Plan, type TypeMeuble, type TypePiece } from './plan'
import { trouverPlace } from './placement'
import type { Achat, Priorite } from './types'

export type { Analyse, Idee }

/** Les pièces du plan où va une idée. */
export const PIECES_PLAN: Record<PieceIdee, TypePiece[]> = {
  Salon: ['sejour'],
  Chambre: ['chambre'],
  Cuisine: ['cuisine', 'sejour'],
  Entrée: ['entree', 'sejour'],
  'Salle de bain': ['sdb'],
  Partout: [],
}

/** La pièce de la liste « Meubler » pour une idée. */
const PIECE_ACHAT: Record<PieceIdee, string | null> = {
  Salon: 'Salon',
  Chambre: 'Chambre',
  Cuisine: 'Cuisine',
  Entrée: 'Entrée',
  'Salle de bain': 'Salle de bain',
  Partout: null,
}

/** Quelle teinte de l'analyse va sur quel meuble. */
const GROUPE: Partial<Record<TypeMeuble, keyof Analyse['teintes']>> = {
  canape3: 'canape',
  canape2: 'canape',
  canape_angle: 'canape',
  fauteuil: 'accent',
  pouf: 'accent',
  suspension: 'accent',
  applique: 'accent',
  tapis: 'textile',
  tapis_rond: 'textile',
  rideaux: 'textile',
  lit160: 'textile',
  lit140: 'textile',
  lit90: 'textile',
  buffet: 'bois',
  table_ronde: 'bois',
  console: 'bois',
  chaussures: 'bois',
  banc: 'bois',
  table_basse: 'bois',
  table4: 'bois',
  table6: 'bois',
  bureau: 'bois',
  chaise: 'bois',
  meuble_tv: 'bois',
  bibliotheque: 'bois',
  chevet: 'bois',
  armoire: 'bois',
  commode: 'bois',
  dressing: 'bois',
  etagere_murale: 'bois',
  cadre: 'bois',
  cadres: 'bois',
  miroir: 'bois',
}

export interface Bilan {
  /** Pièces repeintes. */
  murs: number
  /** Meubles déjà là qui changent de couleur. */
  teintes: number
  /** Objets ajoutés au plan. */
  ajoutes: string[]
  /** Objets proposés pour lesquels il n'y avait pas de place. */
  sansPlace: string[]
}

function mur(p: Piece, a: Analyse): string | undefined {
  if (p.type === 'sejour' || p.type === 'entree') return a.murs.salon.hex
  if (p.type === 'chambre') return a.murs.chambre.hex
  return undefined
}

/** La pièce où se trouve un meuble (son centre). */
function pieceDe(plan: Plan, m: Pick<Meuble, 'x' | 'y'>): Piece | undefined {
  return liste(plan.pieces).find((p) => m.x >= p.x && m.x <= p.x + p.l && m.y >= p.y && m.y <= p.y + p.p)
}

/**
 * Ce que l'idée change au plan, sous forme de modification (pour pouvoir
 * l'annuler), et son bilan. `gardes` : nos vrais meubles (déjà achetés ou à
 * nous), dont on ne change pas la couleur. Les objets ajoutés sont placés
 * sur `plan` ; leurs identifiants sont fixés ici, pour que les deux
 * téléphones voient les mêmes.
 */
export function inspirer(plan: Plan, a: Analyse, gardes: ReadonlySet<string> = new Set()): { modif: Modif; bilan: Bilan } {
  // 1. Couleur voulue pour chaque meuble déjà là : celle d'une idée du même objet dans sa pièce, sinon celle du groupe.
  const couleurIdee = (type: TypeMeuble, piece?: Piece): string | null => {
    const i = a.idees.find((x) => x.objet === type && x.couleur && (!piece || !PIECES_PLAN[x.piece].length || PIECES_PLAN[x.piece].includes(piece.type)))
    return i?.couleur ?? null
  }
  const couleurs: Record<string, string> = {}
  for (const m of liste(plan.meubles)) {
    if (gardes.has(m.id) || m.achat && gardes.has(m.achat) || !TEINTABLES[m.type]) continue
    const groupe = GROUPE[m.type]
    const c = couleurIdee(m.type, pieceDe(plan, m)) ?? (groupe ? a.teintes[groupe].hex : null)
    if (c && c !== m.couleur) couleurs[m.id] = c
  }

  // 2. Les objets proposés qui manquent, un par type, placés l'un après l'autre.
  let courant = plan
  const nouveaux: Meuble[] = []
  const sansPlace: string[] = []
  const vus = new Set<TypeMeuble>()
  for (const i of a.idees) {
    const type = i.objet as TypeMeuble | null
    if (!type || !(type in CATALOGUE) || vus.has(type)) continue
    vus.add(type)
    const voulues = PIECES_PLAN[i.piece]
    const deja = liste(courant.meubles).some((m) => {
      if (m.type !== type) return false
      const p = pieceDe(courant, m)
      return !voulues.length || (p !== undefined && voulues.includes(p.type))
    })
    if (deja) continue
    const m: Meuble = { ...nouveauMeuble(type, 0, 0), ...(i.couleur && TEINTABLES[type] ? { couleur: i.couleur } : {}) }
    const pose = trouverPlace(courant, m, voulues)
    if (!pose) {
      sansPlace.push(modele(type).nom)
      continue
    }
    const place = { ...m, ...pose }
    nouveaux.push(place)
    courant = { ...courant, meubles: { ...courant.meubles, [place.id]: place } }
  }

  const repeintes = liste(plan.pieces).filter((p) => {
    const c = mur(p, a)
    return c && c !== p.mur
  })

  const modif: Modif = (p) => {
    const pieces = Object.fromEntries(
      Object.entries(p.pieces ?? {}).map(([id, pc]) => {
        const c = mur(pc, a)
        return [id, c ? { ...pc, mur: c } : pc]
      }),
    )
    const meubles = Object.fromEntries(
      Object.entries(p.meubles ?? {}).map(([id, m]) => [id, couleurs[id] ? { ...m, couleur: couleurs[id] } : m]),
    )
    for (const n of nouveaux) meubles[n.id] = n
    return { ...p, pieces, meubles }
  }

  return {
    modif,
    bilan: { murs: repeintes.length, teintes: Object.keys(couleurs).length, ajoutes: nouveaux.map((m) => m.nom), sansPlace },
  }
}

/** Le bilan en une phrase (« 2 pièces repeintes, 5 meubles recolorés, 3 objets ajoutés »). */
export function texteBilan(b: Bilan): string {
  const s = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`
  const parts = [
    b.murs ? s(b.murs, 'pièce repeinte', 'pièces repeintes') : '',
    b.teintes ? s(b.teintes, 'meuble recoloré', 'meubles recolorés') : '',
    b.ajoutes.length ? s(b.ajoutes.length, 'objet ajouté', 'objets ajoutés') : '',
  ].filter(Boolean)
  const fin = b.sansPlace.length ? ` Pas de place pour : ${b.sansPlace.join(', ').toLowerCase()}.` : ''
  return (parts.length ? `${parts.join(', ')}.` : 'Rien à changer : le plan suit déjà ces idées.') + fin
}

/** Une idée prête à entrer dans la liste « Meubler ». */
export function ideeEnAchat(i: Idee): Pick<Achat, 'nom' | 'piece' | 'priorite' | 'prix_estime' | 'notes'> {
  return {
    nom: i.titre,
    piece: PIECE_ACHAT[i.piece],
    priorite: 'plus_tard' as Priorite,
    prix_estime: i.prix,
    notes: i.detail || null,
  }
}

/** Les idées qui ne sont pas déjà dans la liste (même nom, ou marquées « déjà prévu »). */
export function ideesAAjouter(a: Analyse, achats: Pick<Achat, 'nom'>[]): Idee[] {
  const noms = new Set(achats.map((x) => x.nom.trim().toLowerCase()))
  return a.idees.filter((i) => !i.deja_prevu && !noms.has(i.titre.trim().toLowerCase()))
}

/** Total indicatif des idées qui restent à acheter. */
export function budgetIdees(idees: Idee[]): number {
  return idees.reduce((s, i) => s + (i.prix ?? 0), 0)
}
