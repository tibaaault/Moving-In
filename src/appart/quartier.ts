// Autour d'un logement : transports, commerces, parcs, et ce qui fait du
// bruit (autoroute, voie ferrée, grande rue, bars), d'après OpenStreetMap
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
  /** Autoroute ou voie rapide à moins de 500 m. */
  autoroute?: Proche
  /** Voie ferrée (trains) à moins de 300 m. */
  rail?: Proche
  /** Grande rue (nationale, départementale, boulevard) à moins de 60 m. */
  axe?: Proche
  /** Bars, pubs et boîtes à moins de 100 m. */
  bars?: number
}

/** Rayons de recherche des sources de bruit, en mètres. */
export const BRUIT = { autoroute: 500, rail: 300, axe: 60, bars: 100 }

interface ElementOsm {
  type: string
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  geometry?: ({ lat: number; lon: number } | null)[]
  tags?: Record<string, string>
}

/** Distance en mètres d'un point à une ligne (projection locale, assez précise à quelques km). */
export function distanceALigne(lat: number, lon: number, ligne: { lat: number; lon: number }[]): number {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180)
  const ky = 110540
  const pts = ligne.map((p) => ({ x: (p.lon - lon) * kx, y: (p.lat - lat) * ky }))
  if (pts.length === 1) return Math.hypot(pts[0].x, pts[0].y)
  let min = Infinity
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / l2)) : 0
    min = Math.min(min, Math.hypot(a.x + t * dx, a.y + t * dy))
  }
  return min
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
  nwr${p(BRUIT.bars)}[amenity~"^(bar|pub|nightclub)$"];
);
out center tags;
(
  way${p(BRUIT.autoroute)}[highway~"^(motorway|trunk)$"];
  way${p(BRUIT.rail)}[railway=rail][!service];
  way${p(BRUIT.axe)}[highway~"^(primary|secondary)$"];
);
out tags geom;`
}

/** Minutes à pied pour une distance à vol d'oiseau (détours compris, 4,8 km/h). */
export function minutesAPied(m: number): number {
  return Math.max(1, Math.round((m * 1.3) / 80))
}

function plusProche(liste: Proche[]): Proche | undefined {
  return liste.sort((a, b) => a.m - b.m)[0]
}

export function analyser(elements: ElementOsm[], lat: number, lon: number): Quartier {
  const cat: Record<keyof Omit<Quartier, 'bus' | 'autoroute' | 'rail' | 'axe' | 'bars'>, Proche[]> = {
    metro: [], tram: [], train: [], velo: [], supermarche: [], boulangerie: [], pharmacie: [], parc: [],
  }
  const bus = new Set<string>()
  const bruit: Record<'autoroute' | 'rail' | 'axe', Proche[]> = { autoroute: [], rail: [], axe: [] }
  let bars = 0
  for (const e of elements) {
    const t = e.tags ?? {}
    const ligne = e.geometry?.filter((g): g is { lat: number; lon: number } => g != null)
    if (ligne?.length) {
      const m = Math.round(distanceALigne(lat, lon, ligne))
      const nom = (defaut: string) => [t.ref?.replace(/^([AN])\s?(\d)/, '$1$2'), t.name].filter(Boolean).join(' · ') || defaut
      if (/^(?:motorway|trunk)$/.test(t.highway ?? '') && m <= BRUIT.autoroute) bruit.autoroute.push({ nom: nom(t.highway === 'motorway' ? 'Autoroute' : 'Voie rapide'), m })
      else if (t.railway === 'rail' && m <= BRUIT.rail) bruit.rail.push({ nom: t.name || 'Voie ferrée', m })
      else if (/^(?:primary|secondary)$/.test(t.highway ?? '') && m <= BRUIT.axe) bruit.axe.push({ nom: t.name || t.ref || 'Grande rue', m })
      continue
    }
    const la = e.lat ?? e.center?.lat
    const lo = e.lon ?? e.center?.lon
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
    else if (/^(?:bar|pub|nightclub)$/.test(t.amenity ?? '') && m <= BRUIT.bars) bars++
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
    autoroute: plusProche(bruit.autoroute),
    rail: plusProche(bruit.rail),
    axe: plusProche(bruit.axe),
    bars,
  }
}

/** Ce qui risque de s'entendre depuis le logement, du plus gênant au moins gênant. */
export function bruits(q: Quartier): { icone: string; texte: string; conseil: string }[] {
  const out: { icone: string; texte: string; conseil: string }[] = []
  const d = (m: number) => `${Math.max(10, Math.round(m / 10) * 10)} m`
  if (q.autoroute)
    out.push({
      icone: '🛣️',
      texte: `${q.autoroute.nom} à ${d(q.autoroute.m)}`,
      conseil: q.autoroute.m < 200 ? 'Bruit de fond jour et nuit probable : visitez fenêtres ouvertes, regardez le double vitrage.' : 'Selon le vent, un fond sonore possible : écoutez fenêtres ouvertes.',
    })
  if (q.rail)
    out.push({
      icone: '🚆',
      texte: `${q.rail.nom} à ${d(q.rail.m)}`,
      conseil: q.rail.m < 100 ? 'Trains au plus près : demandez si les fenêtres de la chambre donnent sur les voies.' : 'Trains audibles par moments, surtout côté voies.',
    })
  if (q.axe)
    out.push({
      icone: '🚗',
      texte: `Rue passante : ${q.axe.nom}`,
      conseil: 'Préférez une chambre côté cour ; vérifiez le vitrage côté rue.',
    })
  if (q.bars)
    out.push({
      icone: '🍻',
      texte: `${q.bars} bar${q.bars > 1 ? 's' : ''} à moins de ${BRUIT.bars} m`,
      conseil: q.bars >= 3 ? 'Soirées animées du jeudi au samedi : repassez un soir vers 23 h.' : 'Repassez un soir de week-end pour écouter.',
    })
  return out
}

const SERVEURS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
// v2 : avec les sources de bruit (les anciennes réponses ne les ont pas).
const CLE = 'moving-in.quartier2.'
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
        localStorage.removeItem(`moving-in.quartier.${lat.toFixed(4)},${lon.toFixed(4)}`)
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
