import type { User } from '@supabase/supabase-js'
import type { Donnees } from '../db'
import type { Message } from '../notifications'
import type { NouvelleOperation } from '../attente'
import type { Annonce, Membre } from '../types'

/** Ce que chaque écran reçoit : qui est connecté, les données du foyer, et de quoi les relire. */
export interface Ctx {
  user: User
  donnees: Donnees
  moi: Membre
  recharger: () => Promise<void>
  /** Ajoutée par l'autre et pas encore ouverte sur cet appareil. */
  estNouvelle: (a: Annonce) => boolean
  /** Prévient l'autre membre sur son téléphone (s'il a activé les notifications). */
  notifier: (m: Message) => void
  /** Cases, notes, avis, photos : envoyés tout de suite, ou gardés sur le téléphone sans réseau. */
  ecrire: (op: NouvelleOperation) => Promise<'envoye' | 'attente'>
  /** Modifications faites sans réseau, pas encore envoyées. */
}
