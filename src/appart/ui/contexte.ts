import type { User } from '@supabase/supabase-js'
import type { Donnees } from '../db'
import type { Membre } from '../types'

/** Ce que chaque écran reçoit : qui est connecté, les données du foyer, et de quoi les relire. */
export interface Ctx {
  user: User
  donnees: Donnees
  moi: Membre
  recharger: () => Promise<void>
}
