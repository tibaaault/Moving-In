// Lecture d'un lien Pinterest : tableau, profil ou épingle, et lien court
// pin.it de l'application. Fonctions pures, partagées avec les tests.
//
// Un tableau public a un flux RSS (les 25 dernières épingles) :
//   https://www.pinterest.com/<compte>/<tableau>.rss
// À défaut, on reprend les images de la page du tableau.

export type CiblePinterest =
  | { type: 'tableau'; compte: string; tableau: string }
  | { type: 'profil'; compte: string }
  | { type: 'epingle'; id: string }
  | { type: 'court'; url: string }

export interface Epingle {
  /** Image assez grande pour l'analyse (564 px de large). */
  image: string
  /** Petite image pour la liste (236 px). */
  vignette: string
  lien: string | null
  titre: string
}

/** Pinterest et ses domaines nationaux (pinterest.fr, fr.pinterest.com, pinterest.co.uk…). */
export function estPinterest(hote: string): boolean {
  return /(^|\.)pinterest\.(com|fr|be|ch|ca|de|es|it|pt|at|ie|nz|ph|se|dk|cl|jp|co\.uk|com\.au|com\.mx)$/i.test(hote)
}

export function estPinIt(hote: string): boolean {
  return /^(www\.)?pin\.it$/i.test(hote)
}

export function estImagePinterest(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname === 'i.pinimg.com'
  } catch {
    return false
  }
}

// Premiers segments d'adresse qui ne sont pas des comptes.
const RESERVES = new Set([
  'search', 'ideas', 'today', 'explore', 'settings', 'business', 'board', 'pin', 'url_shortener', 'login', 'signup',
  'password', 'about', '_', 'categories', 'topics', 'shopping', 'news_hub', 'resource', 'oauth', 'videos',
])
// Pseudo-tableaux d'un profil : on prend alors le flux du compte.
const PSEUDO_TABLEAUX = new Set(['_saved', '_created', 'pins', '_profile', 'boards', '_shop', 'followers', 'following'])

const SEGMENT = /^[A-Za-z0-9_.%-]{1,100}$/

/** Ce que désigne un lien collé (éventuellement au milieu d'un texte), ou null. */
export function lireLienPinterest(brut: string): CiblePinterest | null {
  const trouve = brut.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? (/^(www\.)?(pin\.it|[a-z]{2}\.pinterest\.|pinterest\.)/i.test(brut.trim()) ? `https://${brut.trim()}` : null)
  if (!trouve) return null
  let u: URL
  try {
    u = new URL(trouve.replace(/[).,;!?»]+$/, ''))
  } catch {
    return null
  }
  if (estPinIt(u.hostname)) return /^\/[A-Za-z0-9]+\/?$/.test(u.pathname) ? { type: 'court', url: `https://pin.it${u.pathname}` } : null
  if (!estPinterest(u.hostname)) return null
  const segments = u.pathname.split('/').filter(Boolean).map((s) => s.trim())
  if (segments[0] === 'pin') return /^\d{5,25}$/.test(segments[1] ?? '') ? { type: 'epingle', id: segments[1] } : null
  if (!segments.length || RESERVES.has(segments[0].toLowerCase()) || !SEGMENT.test(segments[0])) return null
  const compte = segments[0]
  const tableau = segments[1]
  if (!tableau || PSEUDO_TABLEAUX.has(tableau.toLowerCase())) return { type: 'profil', compte }
  if (!SEGMENT.test(tableau)) return null
  return { type: 'tableau', compte, tableau }
}

/** Un segment d'adresse réencodé proprement (accents, espaces), même mal encodé au départ. */
function segment(s: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(s))
  } catch {
    return encodeURIComponent(s)
  }
}

/** Le flux RSS d'un tableau ou d'un profil. */
export function adresseRss(c: Extract<CiblePinterest, { type: 'tableau' | 'profil' }>): string {
  const e = segment
  return c.type === 'tableau' ? `https://www.pinterest.com/${e(c.compte)}/${e(c.tableau)}.rss` : `https://www.pinterest.com/${e(c.compte)}/feed.rss`
}

/** La page d'un tableau, d'un profil ou d'une épingle. */
export function adressePage(c: Exclude<CiblePinterest, { type: 'court' }>): string {
  const e = segment
  if (c.type === 'epingle') return `https://www.pinterest.com/pin/${c.id}/`
  return c.type === 'tableau' ? `https://www.pinterest.com/${e(c.compte)}/${e(c.tableau)}/` : `https://www.pinterest.com/${e(c.compte)}/`
}

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

export function decoder(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m
      }
      return ENTITES[e.toLowerCase()] ?? m
    })
}

const MOTIF_IMAGE = String.raw`https://i\.pinimg\.com/(?:\d+x\d*|originals)/([0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{32})\.(jpg|jpeg|png|webp|gif)`

/** Les deux tailles d'une image Pinterest, à partir de n'importe laquelle. */
export function tailles(url: string): { image: string; vignette: string } | null {
  const m = new RegExp(MOTIF_IMAGE, 'i').exec(url)
  if (!m) return null
  return { image: `https://i.pinimg.com/564x/${m[1]}.${m[2]}`, vignette: `https://i.pinimg.com/236x/${m[1]}.${m[2]}` }
}

function texteSimple(s: string, max: number): string {
  return decoder(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

/** Les épingles d'un flux RSS, dans l'ordre (les plus récentes d'abord). */
export function lireRss(xml: string, max = 12): Epingle[] {
  const r: Epingle[] = []
  const vues = new Set<string>()
  for (const item of xml.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
    const champ = (nom: string) => item.match(new RegExp(`<${nom}>([\\s\\S]*?)</${nom}>`))?.[1] ?? ''
    const description = decoder(champ('description'))
    const src = description.match(/<img[^>]+src="([^"]+)"/i)?.[1]
    const t = src ? tailles(src) : null
    if (!t || vues.has(t.image)) continue
    vues.add(t.image)
    const lien = decoder(champ('link')).trim()
    r.push({ ...t, lien: /^https:\/\/([a-z]+\.)?pinterest\.[a-z.]+\/pin\/\d+\/?$/i.test(lien) ? lien : null, titre: texteSimple(champ('title'), 200) })
    if (r.length >= max) break
  }
  return r
}

/** À défaut de flux : les images de la page, sans doublon. */
export function imagesDeLaPage(html: string, max = 12): Epingle[] {
  const r: Epingle[] = []
  const vues = new Set<string>()
  for (const m of html.matchAll(new RegExp(MOTIF_IMAGE, 'gi'))) {
    const t = tailles(m[0])
    if (!t || vues.has(t.image)) continue
    vues.add(t.image)
    r.push({ ...t, lien: null, titre: '' })
    if (r.length >= max) break
  }
  return r
}

/** L'image principale d'une page d'épingle (balise og:image). */
export function imageEpingle(html: string): Epingle | null {
  const og =
    html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)?.[1] ?? html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i)?.[1]
  const t = og ? tailles(decoder(og)) : null
  if (!t) return null
  const titre = html.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/i)?.[1] ?? ''
  return { ...t, lien: null, titre: texteSimple(titre, 200) }
}
