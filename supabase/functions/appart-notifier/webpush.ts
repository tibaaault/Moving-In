// Web Push sans dépendance : chiffrement du message (RFC 8291, aes128gcm)
// et signature VAPID (RFC 8292), avec la seule API WebCrypto. Fonctionne
// dans Deno (Supabase Edge Functions) comme dans Node 22, pour les tests.

const enc = new TextEncoder()

export function b64url(octets: Uint8Array): string {
  let s = ''
  for (const o of octets) s += String.fromCharCode(o)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function deB64url(texte: string): Uint8Array {
  const s = atob(texte.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (texte.length % 4)) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}

async function hmac(cle: Uint8Array, donnees: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', cle, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, donnees))
}

export interface ClesVapid {
  /** Clé publique brute (65 octets) en base64url : l'applicationServerKey du navigateur. */
  publique: string
  /** Clé privée au format JWK. */
  privee: JsonWebKey
}

export async function genererClesVapid(): Promise<ClesVapid> {
  const paire = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const brute = new Uint8Array(await crypto.subtle.exportKey('raw', paire.publicKey))
  return { publique: b64url(brute), privee: await crypto.subtle.exportKey('jwk', paire.privateKey) }
}

/** En-tête Authorization VAPID pour un service de push donné. */
export async function enTeteVapid(endpoint: string, cles: ClesVapid, sujet: string, maintenant = Date.now()): Promise<string> {
  const aud = new URL(endpoint).origin
  const entete = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const corps = b64url(enc.encode(JSON.stringify({ aud, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: sujet })))
  const cle = await crypto.subtle.importKey('jwk', { ...cles.privee, key_ops: ['sign'] }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, enc.encode(`${entete}.${corps}`)))
  return `vapid t=${entete}.${corps}.${b64url(signature)}, k=${cles.publique}`
}

export interface Abonnement {
  endpoint: string
  p256dh: string
  auth: string
}

/**
 * Chiffre un message pour un abonné (RFC 8291). `ephemere` et `sel` ne
 * servent qu'aux tests : en temps normal, ils sont tirés au hasard.
 */
export async function chiffrer(
  message: string,
  abonne: Pick<Abonnement, 'p256dh' | 'auth'>,
  ephemere?: CryptoKeyPair,
  sel: Uint8Array = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Uint8Array> {
  const uaPublique = deB64url(abonne.p256dh)
  const secretAuth = deB64url(abonne.auth)
  const paire = ephemere ?? ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair)
  const asPublique = new Uint8Array(await crypto.subtle.exportKey('raw', paire.publicKey))
  const cleUa = await crypto.subtle.importKey('raw', uaPublique, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const secretEcdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: cleUa }, paire.privateKey, 256))

  // IKM = HKDF(sel = auth, secret ECDH, info = « WebPush: info » ‖ clés)
  const prkCle = await hmac(secretAuth, secretEcdh)
  const ikm = await hmac(prkCle, concat(enc.encode('WebPush: info\0'), uaPublique, asPublique, new Uint8Array([1])))
  const prk = await hmac(sel, ikm)
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16)
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12)

  // Un seul enregistrement : le message suivi du délimiteur 0x02.
  const clair = concat(enc.encode(message), new Uint8Array([2]))
  const cleAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, cleAes, clair))

  const rs = new Uint8Array([0, 0, 16, 0]) // 4096
  return concat(sel, rs, new Uint8Array([asPublique.length]), asPublique, chiffre)
}

/** Envoie un message ; renvoie le code HTTP du service de push. */
export async function envoyer(abonne: Abonnement, message: string, cles: ClesVapid, sujet: string): Promise<number> {
  const corps = await chiffrer(message, abonne)
  const r = await fetch(abonne.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await enTeteVapid(abonne.endpoint, cles, sujet),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'normal',
    },
    body: corps,
  })
  await r.body?.cancel()
  return r.status
}
