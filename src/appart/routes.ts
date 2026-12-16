// Temps de trajet par la route, en voiture et à vélo, calculés par les
// serveurs OSRM d'OpenStreetMap (ceux qu'utilise openstreetmap.org pour ses
// itinéraires). Sans trafic : aux heures de pointe, il faut compter plus.
//
// Les résultats sont gardés 90 jours sur l'appareil : un même trajet n'est
// demandé qu'une fois. Tant qu'un trajet n'est pas connu, l'application
// garde l'estimation à vol d'oiseau.

export type Mode = 'voiture' | 'velo'

export interface Point {
  lat: number
  lon: number
}

export interface Route {
  /** Minutes. */
  min: number
  km: number
}

const SERVEURS: Record<Mode, string> = {
  voiture: 'https://routing.openstreetmap.de/routed-car',
  velo: 'https://routing.openstreetmap.de/routed-bike',
}
const CLE = 'appart-routes-v1'
const DUREE = 90 * 86_400_000

type Cache = Record<string, Route & { t: number }>
let cache: Cache | null = null

function lire(): Cache {
  if (cache) return cache
  cache = {}
  try {
    const brut = JSON.parse(globalThis.localStorage?.getItem(CLE) ?? '{}') as Cache
    const limite = Date.now() - DUREE
    for (const [k, v] of Object.entries(brut)) if (v && v.t > limite) cache[k] = v
  } catch {
    // Cache illisible : on repart de zéro.
  }
  return cache
}

function sauver() {
  try {
    globalThis.localStorage?.setItem(CLE, JSON.stringify(lire()))
  } catch {
    // Stockage plein ou indisponible : les trajets seront redemandés.
  }
}

const pt = (p: Point) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`
export const cleRoute = (de: Point, vers: Point, mode: Mode) => `${mode}:${pt(de)}>${pt(vers)}`

export function routeConnue(de: Point, vers: Point, mode: Mode): Route | undefined {
  const r = lire()[cleRoute(de, vers, mode)]
  return r ? { min: r.min, km: r.km } : undefined
}

function retenir(de: Point, vers: Point, mode: Mode, secondes: number | null | undefined, metres: number | null | undefined) {
  if (secondes == null || !Number.isFinite(secondes)) return false
  lire()[cleRoute(de, vers, mode)] = {
    min: Math.max(1, Math.round(secondes / 60)),
    km: metres != null && Number.isFinite(metres) ? Math.round(metres / 100) / 10 : 0,
    t: Date.now(),
  }
  return true
}

const coord = (p: Point) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`

/** Tous les trajets d'un coup (service « table » d'OSRM). */
async function parTable(mode: Mode, de: Point[], vers: Point[], f: typeof fetch): Promise<number> {
  const points = [...de, ...vers].map(coord).join(';')
  const sources = de.map((_, i) => i).join(';')
  const destinations = vers.map((_, i) => de.length + i).join(';')
  const r = await f(`${SERVEURS[mode]}/table/v1/driving/${points}?sources=${sources}&destinations=${destinations}&annotations=duration,distance`)
  if (!r.ok) throw new Error(`table ${r.status}`)
  const j = (await r.json()) as { code?: string; durations?: (number | null)[][]; distances?: (number | null)[][] }
  if (j.code !== 'Ok' || !j.durations) throw new Error(`table ${j.code}`)
  let n = 0
  de.forEach((o, i) => vers.forEach((d, k) => retenir(o, d, mode, j.durations?.[i]?.[k], j.distances?.[i]?.[k]) && n++))
  return n
}

/** Un trajet à la fois, si le service « table » n'est pas disponible. */
async function parRoute(mode: Mode, paires: [Point, Point][], f: typeof fetch, pause: number): Promise<number> {
  let n = 0
  for (const [i, [o, d]] of paires.entries()) {
    if (i > 0 && pause) await new Promise((ok) => setTimeout(ok, pause))
    try {
      const r = await f(`${SERVEURS[mode]}/route/v1/driving/${coord(o)};${coord(d)}?overview=false`)
      if (!r.ok) continue
      const j = (await r.json()) as { code?: string; routes?: { duration: number; distance: number }[] }
      if (j.code === 'Ok' && j.routes?.[0] && retenir(o, d, mode, j.routes[0].duration, j.routes[0].distance)) n++
    } catch {
      // Hors ligne ou serveur indisponible : on réessaiera plus tard.
    }
  }
  return n
}

let enCours: Promise<number> = Promise.resolve(0)

/**
 * Demande les trajets qui manquent entre ces logements et ces lieux de
 * travail. Renvoie le nombre de trajets nouvellement connus. Les appels se
 * suivent, jamais en parallèle, pour ménager le serveur.
 */
export function chercherRoutes(
  de: Point[],
  vers: Point[],
  opts: { f?: typeof fetch; pause?: number; modes?: Mode[] } = {},
): Promise<number> {
  const f = opts.f ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
  const pause = opts.pause ?? 1100
  const suite = enCours.then(async () => {
    let n = 0
    for (const mode of opts.modes ?? (['voiture', 'velo'] as Mode[])) {
      const paires: [Point, Point][] = []
      for (const o of de) for (const d of vers) if (!routeConnue(o, d, mode)) paires.push([o, d])
      if (!paires.length) continue
      const os = uniques(paires.map((p) => p[0]))
      const ds = uniques(paires.map((p) => p[1]))
      try {
        n += await parTable(mode, os, ds, f)
      } catch (e) {
        // Pas de réseau : inutile d'insister, on réessaiera au prochain chargement.
        if (e instanceof TypeError) break
        n += await parRoute(mode, paires.slice(0, 12), f, pause)
      }
    }
    if (n) sauver()
    return n
  })
  enCours = suite.catch(() => 0)
  return suite
}

function uniques(points: Point[]): Point[] {
  const vus = new Map<string, Point>()
  for (const p of points) vus.set(pt(p), p)
  return [...vus.values()]
}

/** Pour les tests. */
export function oublierRoutes() {
  cache = {}
}
