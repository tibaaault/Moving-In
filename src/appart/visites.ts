// La journée de visites : les visites d'un même jour dans l'ordre, le temps
// de route entre deux visites, et l'itinéraire complet.

import { distanceKm } from './calcul'
import { routeConnue } from './routes'
import type { Annonce } from './types'

/** Durée d'une visite, questions comprises. */
export const DUREE_VISITE = 30

export interface Enchainement {
  de: Annonce
  vers: Annonce
  /** Minutes de route estimées entre les deux. */
  route: number
  /** Minutes entre la fin prévue de la première visite et le début de la suivante (négatif : impossible). */
  marge: number
}

export interface Journee {
  /** AAAA-MM-JJ */
  jour: string
  visites: Annonce[]
  enchainements: Enchainement[]
  /** Itinéraire Google Maps de la journée, à partir de deux visites. */
  lien: string | null
}

const minutes = (iso: string) => {
  const m = iso.match(/T(\d{2}):(\d{2})/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/**
 * Temps de route entre deux logements : par la route si le trajet est déjà
 * connu (routes.ts), sinon estimé à vol d'oiseau × 1,35, à 25 km/h pour les
 * 5 premiers kilomètres puis 55 km/h (voies rapides), plus 4 min pour se garer.
 */
export function routeEntre(a: Annonce, b: Annonce): number | null {
  if (a.lat == null || a.lon == null || b.lat == null || b.lon == null) return null
  const de = { lat: a.lat, lon: a.lon }
  const vers = { lat: b.lat, lon: b.lon }
  const connue = routeConnue(de, vers, 'voiture')
  if (connue) return connue.min + 4
  const km = distanceKm(de, vers) * 1.35
  return Math.round(4 + (Math.min(km, 5) / 25) * 60 + (Math.max(km - 5, 0) / 55) * 60)
}

/** Les trajets à calculer : d'une visite à la suivante, le même jour. */
export function trajetsAVenir(js: Journee[]): [Annonce, Annonce][] {
  return js.flatMap((j) => j.enchainements.map((e) => [e.de, e.vers] as [Annonce, Annonce]))
}

function lieu(a: Annonce): string | null {
  if (a.adresse) return [a.adresse, a.ville].filter(Boolean).join(', ')
  if (a.lat != null && a.lon != null) return `${a.lat},${a.lon}`
  return a.ville
}

export function lienJournee(visites: Annonce[]): string | null {
  const lieux = visites.map(lieu).filter((x): x is string => !!x)
  if (lieux.length < 2) return null
  const p = new URLSearchParams({ api: '1', origin: lieux[0], destination: lieux[lieux.length - 1], travelmode: 'driving' })
  if (lieux.length > 2) p.set('waypoints', lieux.slice(1, -1).join('|'))
  return `https://www.google.com/maps/dir/?${p}`
}

/** Les visites prévues à partir d'aujourd'hui, jour par jour. */
export function journees(annonces: Annonce[], depuis: string): Journee[] {
  const parJour = new Map<string, Annonce[]>()
  for (const a of annonces) {
    if (a.statut !== 'visite_prevue' || !a.visite_le || a.visite_le.slice(0, 10) < depuis) continue
    const j = a.visite_le.slice(0, 10)
    parJour.set(j, [...(parJour.get(j) ?? []), a])
  }
  return [...parJour.entries()]
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([jour, vs]) => {
      const visites = vs.sort((x, y) => x.visite_le!.localeCompare(y.visite_le!))
      const enchainements: Enchainement[] = []
      for (let i = 1; i < visites.length; i++) {
        const de = visites[i - 1]
        const vers = visites[i]
        const route = routeEntre(de, vers)
        const t0 = minutes(de.visite_le!)
        const t1 = minutes(vers.visite_le!)
        if (route == null || t0 == null || t1 == null) continue
        enchainements.push({ de, vers, route, marge: t1 - t0 - DUREE_VISITE - route })
      }
      return { jour, visites, enchainements, lien: lienJournee(visites) }
    })
}
