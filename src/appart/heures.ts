// Les heures de visite sont saisies et affichées en heure locale
// (« 2026-12-20T14:30 », le format des champs date et heure), mais rangées
// en base comme un instant précis (timestamptz) : sans fuseau, Postgres les
// prendrait pour de l'heure UTC, et l'agenda ou les rappels se décaleraient
// d'une ou deux heures.

const deux = (n: number) => String(n).padStart(2, '0')
const AVEC_FUSEAU = /T.*(?:[zZ]|[+-]\d\d(?::?\d\d)?)$/

/** Instant de la base → heure locale « AAAA-MM-JJTHH:MM ». Sans fuseau, elle l'est déjà. */
export function heureLocale(v: string | null | undefined): string | null {
  if (!v) return null
  if (!AVEC_FUSEAU.test(v)) return v.slice(0, 16)
  const d = new Date(v)
  if (Number.isNaN(+d)) return null
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}`
}

/** Heure locale saisie → instant avec fuseau, pour la base. */
export function instant(v: string | null | undefined): string | null {
  if (!v) return null
  if (AVEC_FUSEAU.test(v)) return v
  // Une date et heure sans fuseau est lue en heure locale.
  const d = new Date(v)
  return Number.isNaN(+d) ? null : d.toISOString()
}
