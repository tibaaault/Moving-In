// Notifications sur le téléphone : abonnement de l'appareil et envoi à
// l'autre membre, par la fonction serveur appart-notifier.

import { supabase } from './db'

export type EtatNotifications = 'actives' | 'inactives' | 'refusees' | 'impossible'

export function notificationsPossibles(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function estIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function estInstallee(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

function octets(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function appeler<T>(corps: object): Promise<T> {
  if (!supabase) throw new Error('Supabase n’est pas configuré')
  const { data, error } = await supabase.functions.invoke('appart-notifier', { body: corps })
  if (error) throw new Error('Le service de notifications ne répond pas.')
  return data as T
}

async function enregistrement(): Promise<ServiceWorkerRegistration | null> {
  if (!notificationsPossibles()) return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

export async function etatNotifications(): Promise<EtatNotifications> {
  if (!notificationsPossibles()) return 'impossible'
  if (Notification.permission === 'denied') return 'refusees'
  const reg = await enregistrement()
  if (!reg) return 'impossible'
  const abonnement = await reg.pushManager.getSubscription()
  return abonnement && Notification.permission === 'granted' ? 'actives' : 'inactives'
}

function nomAppareil(): string {
  const ua = navigator.userAgent
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Navigateur'
  const nav = /Firefox/.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Edge' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : ''
  return [os, nav].filter(Boolean).join(' · ')
}

export async function activerNotifications(foyerId: string): Promise<void> {
  if (!notificationsPossibles()) throw new Error('Ce navigateur ne gère pas les notifications.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notifications refusées : autorisez-les pour ce site dans les réglages.')
  const reg = await navigator.serviceWorker.ready
  const cle = (await appeler<{ cle?: string } | null>({ action: 'cle' }))?.cle
  if (!cle) throw new Error('Le service de notifications ne répond pas.')
  let abonnement = await reg.pushManager.getSubscription()
  // Abonnement fait avec une autre clé serveur : on le refait.
  const actuelle = abonnement?.options.applicationServerKey
  if (abonnement && actuelle && btoa(String.fromCharCode(...new Uint8Array(actuelle))) !== btoa(String.fromCharCode(...octets(cle)))) {
    await abonnement.unsubscribe()
    abonnement = null
  }
  abonnement ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(cle) })
  const json = abonnement.toJSON()
  const { error } = await supabase!.from('appart_abonnements').upsert({
    endpoint: abonnement.endpoint,
    foyer_id: foyerId,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth,
    appareil: nomAppareil(),
  })
  if (error) throw new Error(error.message)
  await appeler({ action: 'test', foyer_id: foyerId }).catch(() => undefined)
}

export async function desactiverNotifications(): Promise<void> {
  const reg = await enregistrement()
  const abonnement = await reg?.pushManager.getSubscription()
  if (!abonnement) return
  await supabase?.from('appart_abonnements').delete().eq('endpoint', abonnement.endpoint)
  await abonnement.unsubscribe()
}

export async function testerNotifications(foyerId: string): Promise<number> {
  const r = await appeler<{ envoyes?: number } | null>({ action: 'test', foyer_id: foyerId })
  return r?.envoyes ?? 0
}

export interface Message {
  titre: string
  texte?: string
  annonceId?: string
  /** Remplace une notification précédente du même sujet. */
  tag?: string
}

/** Prévient l'autre membre. Sans réseau ou sans abonnement, rien ne se passe. */
export function notifier(foyerId: string, m: Message): void {
  if (!supabase || !navigator.onLine) return
  void appeler({
    action: 'envoyer',
    foyer_id: foyerId,
    titre: m.titre,
    texte: m.texte ?? '',
    lien: m.annonceId ? `./?annonce=${m.annonceId}` : './',
    tag: m.tag,
  }).catch(() => undefined)
}
