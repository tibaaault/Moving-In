// Ce qui est fait sans réseau (dans une cave, une cage d'escalier) : cases
// cochées, notes, avis, photos. C'est gardé sur le téléphone, affiché tout
// de suite comme si c'était enregistré, et envoyé au retour du réseau.

import type { Donnees } from './db'
import type { Avis } from './types'

export type Operation = { id: string } & (
  | { type: 'checklist'; annonceId: string; valeurs: Record<string, boolean | string> }
  | { type: 'notes'; annonceId: string; notes: string | null }
  | { type: 'avis'; avis: Avis }
  /** Le fichier lui-même attend dans IndexedDB, sous son chemin. */
  | { type: 'photo'; annonceId: string; chemin: string; piece?: string }
)

type SansId<T> = T extends unknown ? Omit<T, 'id'> : never
export type NouvelleOperation = SansId<Operation>

const cle = (u: string) => `appart-attente-v1:${u}`
const nouvelId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

export function lireFile(u: string): Operation[] {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(cle(u)) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** Faux si le navigateur refuse (stockage plein, navigation privée stricte). */
export function ecrireFile(u: string, file: Operation[]): boolean {
  try {
    if (file.length) globalThis.localStorage.setItem(cle(u), JSON.stringify(file))
    else globalThis.localStorage.removeItem(cle(u))
    return true
  } catch {
    return false
  }
}

export function oublierFiles() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('appart-attente-v1:')) localStorage.removeItem(k)
  } catch {
    // Rien à faire.
  }
}

/**
 * Ajoute une opération. Deux modifications de la même chose n'en font
 * qu'une (la plus récente, cases cochées réunies), avec un nouvel
 * identifiant : un envoi en cours de l'ancienne ne retirera pas la nouvelle.
 */
export function mettreEnAttente(file: Operation[], op: NouvelleOperation): Operation[] {
  const meme = (o: Operation) =>
    (op.type === 'checklist' && o.type === 'checklist' && o.annonceId === op.annonceId) ||
    (op.type === 'notes' && o.type === 'notes' && o.annonceId === op.annonceId) ||
    (op.type === 'avis' && o.type === 'avis' && o.avis.annonce_id === op.avis.annonce_id && o.avis.user_id === op.avis.user_id)
  const ancienne = file.find(meme)
  let nouvelle = { ...op, id: nouvelId() } as Operation
  if (ancienne?.type === 'checklist' && nouvelle.type === 'checklist')
    nouvelle = { ...nouvelle, valeurs: { ...ancienne.valeurs, ...nouvelle.valeurs } }
  return [...file.filter((o) => o !== ancienne), nouvelle]
}

/** Les données telles qu'elles seront une fois tout envoyé. */
export function appliquer(d: Donnees, file: Operation[]): Donnees {
  if (!file.length) return d
  let annonces = d.annonces
  let avis = d.avis
  const changer = (id: string, f: (a: Donnees['annonces'][number]) => Donnees['annonces'][number]) => {
    annonces = annonces.map((a) => (a.id === id ? f(a) : a))
  }
  for (const op of file) {
    if (op.type === 'checklist') changer(op.annonceId, (a) => ({ ...a, checklist: { ...a.checklist, ...op.valeurs } }))
    else if (op.type === 'notes') changer(op.annonceId, (a) => ({ ...a, notes: op.notes }))
    else if (op.type === 'avis')
      avis = [...avis.filter((v) => !(v.annonce_id === op.avis.annonce_id && v.user_id === op.avis.user_id)), op.avis]
    else if (op.piece) {
      const piece = op.piece
      changer(op.annonceId, (a) => {
        const p = a.edl?.pieces?.[piece] ?? {}
        if (p.photos?.includes(op.chemin)) return a
        return { ...a, edl: { ...a.edl, pieces: { ...a.edl?.pieces, [piece]: { ...p, photos: [...(p.photos ?? []), op.chemin] } } } }
      })
    } else changer(op.annonceId, (a) => (a.photos?.includes(op.chemin) ? a : { ...a, photos: [...(a.photos ?? []), op.chemin] }))
  }
  return { ...d, annonces, avis }
}

/** Échec dû au réseau (on réessaiera), et non refus du serveur. */
export function estHorsLigne(e: unknown): boolean {
  if (globalThis.navigator && navigator.onLine === false) return true
  const m = e instanceof Error ? e.message : String(e)
  return e instanceof TypeError || /Failed to fetch|NetworkError|Load failed|connexion internet|network/i.test(m)
}
