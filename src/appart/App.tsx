import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Screen } from '../ui/components'
import { charger, configure, monFoyer, surChangement, utilisateur, type Donnees } from './db'
import type { Annonce } from './types'
import { Annonces } from './ui/Annonces'
import { Budget } from './ui/Budget'
import { Comparer } from './ui/Comparer'
import { Bienvenue, Connexion } from './ui/Connexion'
import type { Ctx } from './ui/contexte'
import { Detail } from './ui/Detail'
import { Dossier } from './ui/Dossier'
import { Fiche } from './ui/Fiche'
import { Navigation, type Onglet } from './ui/kit'
import { Nous } from './ui/Nous'

type Vue =
  | { type: 'onglet' }
  | { type: 'detail'; annonce: Annonce }
  | { type: 'fiche'; annonce?: Annonce }

const TITRES: Record<Onglet, string> = {
  annonces: 'Annonces',
  comparer: 'Comparer',
  budget: 'Budget',
  dossier: 'Dossier et déménagement',
  foyer: 'Nous deux',
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [foyerId, setFoyerId] = useState<string | null | undefined>(undefined)
  const [donnees, setDonnees] = useState<Donnees | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [onglet, setOnglet] = useState<Onglet>('annonces')
  const [vue, setVue] = useState<Vue>({ type: 'onglet' })

  useEffect(() => {
    if (!configure) return
    void utilisateur().then(setUser)
    return surChangement(setUser)
  }, [])

  useEffect(() => {
    if (!user) {
      setFoyerId(user === null ? null : undefined)
      setDonnees(null)
      return
    }
    monFoyer(user.id).then(setFoyerId, (e: Error) => setErreur(e.message))
  }, [user])

  const recharger = useCallback(async () => {
    if (!foyerId) return
    try {
      setDonnees(await charger(foyerId))
      setErreur(null)
    } catch (e) {
      setErreur((e as Error).message)
    }
  }, [foyerId])

  useEffect(() => {
    void recharger()
    // Au retour sur l'onglet ou l'application : récupérer ce que l'autre a ajouté.
    const auRetour = () => document.visibilityState === 'visible' && void recharger()
    document.addEventListener('visibilitychange', auRetour)
    return () => document.removeEventListener('visibilitychange', auRetour)
  }, [recharger])

  // Accolades obligatoires : les navigateurs récents font renvoyer une
  // promesse à scrollTo, que React prendrait pour une fonction de nettoyage.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [vue, onglet])

  if (!configure)
    return <p className="p-8 text-center text-muted">Supabase n’est pas configuré pour cette version.</p>
  if (user === undefined) return <Chargement />
  if (user === null) return <Connexion />
  if (foyerId === undefined) return <Chargement erreur={erreur} />
  if (foyerId === null)
    return (
      <Bienvenue
        prenomParDefaut={(user.user_metadata?.pseudo as string | undefined) ?? ''}
        onPret={setFoyerId}
      />
    )
  if (!donnees) return <Chargement erreur={erreur} />

  const moi = donnees.membres.find((m) => m.user_id === user.id)
  if (!moi) return <Chargement erreur="Vous ne faites plus partie de cet espace." />
  const ctx: Ctx = { user, donnees, moi, recharger }

  if (vue.type === 'fiche')
    return (
      <Screen title={vue.annonce ? 'Modifier l’annonce' : 'Nouvelle annonce'} onBack={() => setVue(vue.annonce ? { type: 'detail', annonce: vue.annonce } : { type: 'onglet' })}>
        <Fiche
          ctx={ctx}
          annonce={vue.annonce}
          onFini={(a) => setVue(a ? { type: 'detail', annonce: a } : { type: 'onglet' })}
        />
      </Screen>
    )

  if (vue.type === 'detail')
    return (
      <Screen title="Annonce" onBack={() => setVue({ type: 'onglet' })}>
        <Detail
          ctx={ctx}
          annonce={vue.annonce}
          onModifier={() => setVue({ type: 'fiche', annonce: vue.annonce })}
          onRetour={() => setVue({ type: 'onglet' })}
        />
      </Screen>
    )

  const ouvrir = (annonce: Annonce) => setVue({ type: 'detail', annonce })

  return (
    <>
      <Screen title={TITRES[onglet]}>
        {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}
        <div className="pb-20">
          {onglet === 'annonces' && <Annonces ctx={ctx} onOuvrir={ouvrir} onNouvelle={() => setVue({ type: 'fiche' })} />}
          {onglet === 'comparer' && <Comparer ctx={ctx} onOuvrir={ouvrir} />}
          {onglet === 'budget' && <Budget ctx={ctx} />}
          {onglet === 'dossier' && <Dossier ctx={ctx} />}
          {onglet === 'foyer' && <Nous ctx={ctx} />}
        </div>
      </Screen>
      <Navigation actif={onglet} onGo={setOnglet} />
    </>
  )
}

function Chargement({ erreur }: { erreur?: string | null }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-8 text-center text-sm text-muted">
      {erreur ?? 'Chargement…'}
    </div>
  )
}
