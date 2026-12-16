// Autour d'un logement : transports, commerces, parcs, d'après OpenStreetMap
// (service public Overpass, interrogé depuis le navigateur). Les résultats
// sont gardés 30 jours sur l'appareil.

import { distanceKm } from './calcul'

export interface Proche {
  nom: string
  m: number
}

export interface Quartier {
  metro?: Proche
  tram?: Proche
  train?: Proche
  bus: number
  velo?: Proche
  supermarche?: Proche
  boulangerie?: Proche
  pharmacie?: Proche
  parc?: Proche
}

interface ElementOsm {
  type: string
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

export function requete(lat: number, lon: number): string {
  const p = (r: number) => `(around:${r},${lat},${lon})`
  return `[out:json][timeout:20];
(
  node${p(1500)}[railway=station];
  node${p(1500)}[railway=halt];
  node${p(1000)}[railway=tram_stop];
  node${p(500)}[highway=bus_stop];
  node${p(700)}[amenity=bicycle_rental];
  nwr${p(800)}[shop=supermarket];
  node${p(800)}[shop=convenience];
  node${p(600)}[shop=bakery];
  node${p(800)}[amenity=pharmacy];
  nwr${p(1000)}[leisure=park][name];
);
out center tags;`
}

/** Minutes à pied pour une distance à vol d'oiseau (détours compris, 4,8 km/h). */
export function minutesAPied(m: number): number {
  return Math.max(1, Math.round((m * 1.3) / 80))
}

function plusProche(liste: Proche[]): Proche | undefined {
  return liste.sort((a, b) => a.m - b.m)[0]
}

export function analyser(elements: ElementOsm[], lat: number, lon: number): Quartier {
  const cat: Record<keyof Omit<Quartier, 'bus'>, Proche[]> = {
    metro: [], tram: [], train: [], velo: [], supermarche: [], boulangerie: [], pharmacie: [], parc: [],
  }
  const bus = new Set<string>()
  for (const e of elements) {
    const la = e.lat ?? e.center?.lat
    const lo = e.lon ?? e.center?.lon
    const t = e.tags ?? {}
    if (la == null || lo == null) continue
    const m = Math.round(distanceKm({ lat, lon }, { lat: la, lon: lo }) * 1000)
    const lieu = (defaut: string): Proche => ({ nom: t.name || defaut, m })
    if (t.railway === 'station' || t.railway === 'halt') {
      if (t.station === 'subway' || t.subway === 'yes') cat.metro.push(lieu('Station de métro'))
      else if (t.station === 'light_rail' || t.tram === 'yes') cat.tram.push(lieu('Station de tram'))
      else cat.train.push(lieu('Gare'))
    } else if (t.railway === 'tram_stop') cat.tram.push(lieu('Arrêt de tram'))
    else if (t.highway === 'bus_stop') bus.add(t.name || `${la.toFixed(4)},${lo.toFixed(4)}`)
    else if (t.amenity === 'bicycle_rental') cat.velo.push(lieu('Station de vélos'))
    else if (t.shop === 'supermarket' || t.shop === 'convenience') cat.supermarche.push(lieu(t.brand || 'Supérette'))
    else if (t.shop === 'bakery') cat.boulangerie.push(lieu('Boulangerie'))
    else if (t.amenity === 'pharmacy') cat.pharmacie.push(lieu('Pharmacie'))
    else if (t.leisure === 'park') cat.parc.push(lieu('Parc'))
  }
  return {
    metro: plusProche(cat.metro),
    tram: plusProche(cat.tram),
    train: plusProche(cat.train),
    bus: bus.size,
    velo: plusProche(cat.velo),
    supermarche: plusProche(cat.supermarche),
    boulangerie: plusProche(cat.boulangerie),
    pharmacie: plusProche(cat.pharmacie),
    parc: plusProche(cat.parc),
  }
}

const SERVEURS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
const CLE = 'moving-in.quartier.'
const DUREE = 30 * 24 * 3600 * 1000

export function cleQuartier(lat: number, lon: number): string {
  return `${CLE}${lat.toFixed(4)},${lon.toFixed(4)}`
}

export function quartierGarde(lat: number, lon: number): Quartier | null {
  try {
    const brut = localStorage.getItem(cleQuartier(lat, lon))
    if (!brut) return null
    const { le, q } = JSON.parse(brut) as { le: number; q: Quartier }
    return Date.now() - le < DUREE ? q : null
  } catch {
    return null
  }
}

export async function chercherQuartier(lat: number, lon: number): Promise<Quartier> {
  const garde = quartierGarde(lat, lon)
  if (garde) return garde
  let derniere: unknown
  for (const serveur of SERVEURS) {
    try {
      const r = await fetch(serveur, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(requete(lat, lon))}`,
      })
      if (!r.ok) throw new Error(`Overpass ${r.status}`)
      const json = (await r.json()) as { elements?: ElementOsm[] }
      const q = analyser(json.elements ?? [], lat, lon)
      try {
        localStorage.setItem(cleQuartier(lat, lon), JSON.stringify({ le: Date.now(), q }))
      } catch {
        // Stockage plein : tant pis pour le cache.
      }
      return q
    } catch (e) {
      derniere = e
    }
  }
  throw derniere instanceof Error ? derniere : new Error('Service indisponible')
}
