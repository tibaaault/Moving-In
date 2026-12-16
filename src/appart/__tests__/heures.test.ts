import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { heureLocale, instant } from '../heures'

// Les deux téléphones sont à l'heure de Paris (Node relit TZ à chaque changement).
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env
const avant = env.TZ
beforeAll(() => {
  env.TZ = 'Europe/Paris'
})
afterAll(() => {
  if (avant === undefined) delete env.TZ
  else env.TZ = avant
})

describe('heures de visite', () => {
  it('range une heure saisie comme un instant précis', () => {
    expect(instant('2026-12-20T14:30')).toBe('2026-12-20T13:30:00.000Z')
    expect(instant('2027-06-15T10:00')).toBe('2027-06-15T08:00:00.000Z')
  })
  it('relit l’instant de la base en heure locale', () => {
    expect(heureLocale('2026-12-20T13:30:00+00:00')).toBe('2026-12-20T14:30')
    expect(heureLocale('2027-06-15T08:00:00+00:00')).toBe('2027-06-15T10:00')
  })
  it('laisse une heure déjà locale telle quelle, dans les deux sens', () => {
    expect(heureLocale('2026-12-20T14:30')).toBe('2026-12-20T14:30')
    expect(heureLocale(instant('2026-12-20T23:45'))).toBe('2026-12-20T23:45')
    expect(instant(null)).toBeNull()
    expect(heureLocale('')).toBeNull()
  })
})
