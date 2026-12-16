// Génère le service worker au moment du build : il connaît la liste exacte
// des fichiers à garder pour que l'application s'ouvre sans réseau.

import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/** Fichiers de `public/`, copiés tels quels (absents du bundle). */
const PUBLICS = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']

export function serviceWorker(): Plugin {
  return {
    name: 'moving-in-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const fichiers = [...Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html'), ...PUBLICS].sort()
      const version = createHash('sha256').update(fichiers.join('\n')).digest('hex').slice(0, 10)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: code(`${Date.now()}-${version}`, fichiers) })
    },
  }
}

function code(version: string, fichiers: string[]): string {
  return `// Généré au build (build/service-worker.ts). Ne pas modifier.
const VERSION = ${JSON.stringify(version)}
const PREFIXE = 'moving-in-app-'
const CACHE = PREFIXE + VERSION
const PHOTOS = 'moving-in-photos'
const FICHIERS = ${JSON.stringify(fichiers)}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(['./', ...FICHIERS])).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  // On garde la version précédente : une page déjà ouverte peut encore
  // demander l'un de ses fichiers.
  e.waitUntil(
    caches.keys().then((noms) => {
      const anciens = noms.filter((n) => n.startsWith(PREFIXE) && n !== CACHE).sort().reverse()
      return Promise.all(anciens.slice(1).map((n) => caches.delete(n)))
    }).then(() => self.clients.claim()),
  )
})

function delai(ms) {
  return new Promise((_, non) => setTimeout(() => non(new Error('délai')), ms))
}

async function page(requete) {
  // Réseau d'abord (nouvelle version), mais sans attendre indéfiniment
  // dans une cage d'escalier : au bout de 4 secondes, la version gardée.
  try {
    const r = await Promise.race([fetch(requete), delai(4000)])
    if (r.ok) {
      const c = await caches.open(CACHE)
      await c.put('./', r.clone())
    }
    return r
  } catch {
    return (await caches.match('./', { ignoreVary: true })) || Response.error()
  }
}

async function fichier(requete) {
  // Les scripts du bundle partent avec un en-tête Origin (crossorigin) et le
  // serveur peut répondre « Vary: Origin » : sans ignoreVary, la copie gardée
  // ne correspondrait jamais et l'application resterait blanche hors ligne.
  // Les noms de fichiers changent à chaque version, on ne risque rien.
  const garde = await caches.match(requete, { ignoreVary: true })
  if (garde) return garde
  const r = await fetch(requete)
  if (r.ok) (await caches.open(CACHE)).put(requete, r.clone())
  return r
}

async function photo(requete) {
  // Les adresses signées changent toutes les heures : on range la photo
  // sous son chemin, sans le jeton, pour la revoir hors ligne.
  const url = new URL(requete.url)
  const cle = url.origin + url.pathname
  const c = await caches.open(PHOTOS)
  try {
    const r = await fetch(requete)
    if (r.ok || r.type === 'opaque') {
      await c.put(cle, r.clone())
      const cles = await c.keys()
      for (const k of cles.slice(0, Math.max(0, cles.length - 400))) await c.delete(k)
    }
    return r
  } catch {
    return (await c.match(cle, { ignoreVary: true })) || Response.error()
  }
}

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET') return
  const url = new URL(r.url)
  if (url.pathname.includes('/storage/v1/object/sign/appart-photos/')) return e.respondWith(photo(r))
  if (url.origin !== self.location.origin) return
  if (r.mode === 'navigate') return e.respondWith(page(r))
  if (url.pathname.startsWith(new URL(self.registration.scope).pathname)) e.respondWith(fichier(r))
})

self.addEventListener('push', (e) => {
  let m = {}
  try {
    m = e.data ? e.data.json() : {}
  } catch {
    m = { titre: e.data ? e.data.text() : '' }
  }
  const portee = self.registration.scope
  e.waitUntil(
    self.registration.showNotification(m.titre || 'Notre appart', {
      body: m.texte || '',
      icon: portee + 'icon-192.png',
      badge: portee + 'icon-192.png',
      tag: m.tag || undefined,
      data: { lien: m.lien || './' },
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const portee = self.registration.scope
  const cible = new URL((e.notification.data && e.notification.data.lien) || './', portee).href
  e.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const ouverte = fenetres.find((f) => f.url.startsWith(portee))
      if (ouverte) {
        await ouverte.focus()
        return ouverte.navigate ? ouverte.navigate(cible) : undefined
      }
      return self.clients.openWindow(cible)
    })(),
  )
})

self.addEventListener('message', (e) => {
  // À la déconnexion : les photos gardées sur l'appareil sont effacées.
  if (e.data === 'oublier-photos') e.waitUntil(caches.delete(PHOTOS))
})
`
}
