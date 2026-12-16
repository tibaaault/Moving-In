import { beforeEach, describe, expect, it } from 'vitest'
import { trajet } from '../calcul'
import { chercherRoutes, oublierRoutes, routeConnue } from '../routes'

const logement = { lat: 50.6405, lon: 3.0635 }
const lou = { label: 'Decathlon', lat: 50.6224, lon: 3.1397 }
const thibault = { label: 'Unis', lat: 50.6466, lon: 3.1443 }

function reponse(corps: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } }))
}

describe('trajets par la route', () => {
  beforeEach(() => oublierRoutes())

  it('estime à vol d’oiseau tant que rien n’est connu', () => {
    const t = trajet(logement, lou)
    expect(t.reel).toBe(false)
    expect(t.voiture).toBeGreaterThan(10)
  })

  it('demande tous les trajets en une fois, puis ne redemande rien', async () => {
    const urls: string[] = []
    const f = ((url: string) => {
      urls.push(url)
      const velo = url.includes('routed-bike')
      return reponse({ code: 'Ok', durations: [[velo ? 1800 : 1020, velo ? 1900 : 960]], distances: [[7100, 7600]] })
    }) as typeof fetch
    expect(await chercherRoutes([logement], [lou, thibault], { f })).toBe(4)
    expect(urls).toHaveLength(2)
    expect(urls[0]).toContain('/routed-car/table/v1/driving/3.06350,50.64050;3.13970,50.62240;3.14430,50.64660?sources=0&destinations=1;2')
    expect(routeConnue(logement, lou, 'voiture')).toEqual({ min: 17, km: 7.1 })
    const t = trajet(logement, lou)
    expect(t).toMatchObject({ reel: true, voiture: 19, velo: 30, km: 7.1 })
    expect(await chercherRoutes([logement], [lou, thibault], { f })).toBe(0)
    expect(urls).toHaveLength(2)
  })

  it('se rabat sur un trajet à la fois si la table est refusée', async () => {
    const urls: string[] = []
    const f = ((url: string) => {
      urls.push(url)
      if (url.includes('/table/')) return reponse({ code: 'TooBig' }, 400)
      return reponse({ code: 'Ok', routes: [{ duration: 600, distance: 5000 }] })
    }) as typeof fetch
    expect(await chercherRoutes([logement], [lou], { f, pause: 0 })).toBe(2)
    expect(urls.filter((u) => u.includes('/route/v1/'))).toHaveLength(2)
    expect(routeConnue(logement, lou, 'velo')).toEqual({ min: 10, km: 5 })
  })

  it('ne casse rien hors ligne, et n’insiste pas', async () => {
    let appels = 0
    const f = (() => (appels++, Promise.reject(new TypeError('Failed to fetch')))) as typeof fetch
    expect(await chercherRoutes([logement], [lou], { f, pause: 0 })).toBe(0)
    expect(appels).toBe(1)
    expect(trajet(logement, lou).reel).toBe(false)
  })
})
