// Lien d'invitation : …/Moving-In/?invitation=K7RM2Q. Le code est gardé sur
// l'appareil le temps de créer son compte (et de confirmer son e-mail, qui
// peut ramener ailleurs) : il suffit ensuite de revenir et de se connecter.

const CLE = 'appart-invitation'
const PARAM = 'invitation'

/** Le code d'un lien d'invitation, en majuscules, s'il a la bonne forme. */
export function codeDuLien(search: string): string | null {
  const brut = new URLSearchParams(search).get(PARAM)?.trim().toUpperCase()
  return brut && /^[A-Z0-9]{4,12}$/.test(brut) ? brut : null
}

export function invitationGardee(): string | null {
  try {
    return globalThis.localStorage?.getItem(CLE) ?? null
  } catch {
    return null
  }
}

export function oublierInvitation() {
  try {
    globalThis.localStorage?.removeItem(CLE)
  } catch {
    // Rien à faire.
  }
}

/**
 * À l'ouverture : garde le code du lien (et le retire de l'adresse, pour
 * qu'un rechargement ou un favori ne le traîne pas), sinon celui déjà gardé.
 */
export function lireInvitation(): string | null {
  const code = codeDuLien(location.search)
  if (!code) return invitationGardee()
  try {
    localStorage.setItem(CLE, code)
  } catch {
    // Navigation privée stricte : le code vaut au moins pour cette visite.
  }
  const p = new URLSearchParams(location.search)
  p.delete(PARAM)
  const reste = p.toString()
  history.replaceState(null, '', location.pathname + (reste ? `?${reste}` : '') + location.hash)
  return code
}

/** Le lien à envoyer à l'autre. */
export function lienInvitation(base: string, code: string): string {
  return `${base}?${PARAM}=${encodeURIComponent(code)}`
}
