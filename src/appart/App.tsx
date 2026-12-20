import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Screen } from '../ui/components'
import { charger, configure, ecouterFoyer, ecrireCache, executer, lireCache, monFoyer, retourDeLien, surChangement, utilisateur, type Donnees } from './db'
import { appliquer, ecrireFile, estHorsLigne, lireFile, mettreEnAttente, type NouvelleOperation, type Operation } from './attente'
import { lireVues, marquerVue } from './vues'
import { aujourdhui, type Section } from './etapes'
import { journees, trajetsAVenir } from './visites'
import { chercherRoutes } from './routes'
import { lirePartage } from './partage'
import { lireInvitation, oublierInvitation } from './invitation'
import { annonceEssai } from './essai'
import { SECTEURS } from './guide'
import { notifier as notifierFoyer, type Message } from './notifications'
import type { Annonce } from './types'
import { Annonces } from './ui/Annonces'
import { Budget } from './ui/Budget'
import { Comparer } from './ui/Comparer'
import { Bienvenue, Connexion, NouveauMotDePasse } from './ui/Connexion'
import type { Ctx } from './ui/contexte'
import { Detail } from './ui/Detail'
import { Preparer } from './ui/Preparer'
import { Fiche } from './ui/Fiche'
import { Navigation, type Onglet } from './ui/kit'
import { Nous } from './ui/Nous'
import { Visite } from './ui/Visite'
// Écrans lourds, chargés seulement quand on les ouvre (le service worker les garde pour le hors-ligne).
const EtatDesLieux = lazy(() => import('./ui/EtatDesLieux').then((m) => ({ default: m.EtatDesLieux })))
const PlanAppart = lazy(() => import('./ui/Plan').then((m) => ({ default: m.PlanAppart })))
const EnChargement = () => <p className="py-8 text-center text-sm text-muted">Chargement…</p>

type Vue =
  | { type: 'onglet' }
  | { type: 'detail'; annonce: Annonce }
  | { type: 'fiche'; annonce?: Annonce; partage?: string }
  | { type: 'visite'; annonce: Annonce }
  | { type: 'edl'; annonce: Annonce }
  | { type: 'plan'; annonce: Annonce }
  | { type: 'essai'; annonce: Annonce; inspiration?: string }

const TITRES: Record<Onglet, string> = {
  annonces: 'Annonces',
  comparer: 'Comparer',
  budget: 'Budget',
  preparer: 'Préparer',
  foyer: 'Nous deux',
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [foyerId, setFoyerId] = useState<string | null | undefined>(undefined)
  const [donnees, setDonnees] = useState<Donnees | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [onglet, setOnglet] = useState<Onglet>('annonces')
  const [section, setSection] = useState<Section>('dossier')
  const [vue, setVue] = useState<Vue>({ type: 'onglet' })
  // Arrivé·e par le lien « mot de passe oublié » : on demande le nouveau avant tout.
  const [nouveauMdp, setNouveauMdp] = useState(retourDeLien.recuperation)

  useEffect(() => {
    if (!configure) return
    void utilisateur().then(setUser)
    return surChangement(setUser)
  }, [])

  const [horsLigne, setHorsLigne] = useState(false)
  // Code reçu par un lien d'invitation (voir invitation.ts).
  const [invitation] = useState(lireInvitation)
  const [vues, setVues] = useState<Set<string>>(new Set())
  const userId = user?.id

  useEffect(() => {
    if (!userId) {
      setFoyerId(user === null ? null : undefined)
      setDonnees(null)
      return
    }
    setVues(lireVues(userId))
    // Ouvrir tout de suite avec la dernière version connue, puis vérifier.
    const cache = lireCache(userId)
    if (cache) {
      setDonnees(cache)
      setFoyerId(cache.foyer.id)
    }
    monFoyer(userId).then(
      (id) => {
        setFoyerId(id)
        if (!id) setDonnees(null)
      },
      (e: Error) => (cache ? setHorsLigne(true) : setErreur(e.message)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const recharger = useCallback(async () => {
    if (!foyerId || !userId) return
    try {
      const d = await charger(foyerId)
      setDonnees(d)
      ecrireCache(userId, d)
      setErreur(null)
      setHorsLigne(false)
    } catch (e) {
      if (!navigator.onLine || /fetch|network|réseau|connexion internet/i.test((e as Error).message)) setHorsLigne(true)
      else setErreur((e as Error).message)
    }
  }, [foyerId, userId])

  // Déjà dans un espace : un code d'invitation gardé ne sert plus à rien.
  useEffect(() => {
    if (foyerId) oublierInvitation()
  }, [foyerId])

  // Ce qui a été fait sans réseau attend sur le téléphone (voir attente.ts).
  const [file, setFile] = useState<Operation[]>([])
  useEffect(() => {
    setFile(userId ? lireFile(userId) : [])
  }, [userId])
  // Un seul envoi à la fois ; un appel pendant un envoi attend la fin puis relance.
  const enCours = useRef<Promise<void> | null>(null)
  // Opérations refusées par le serveur, pour le dire à celui qui les a faites.
  const refus = useRef(new Map<string, Error>())
  const vider = useCallback(
    function viderFile(): Promise<void> {
      if (!userId) return Promise.resolve()
      if (enCours.current) return enCours.current.then(viderFile)
      if (!lireFile(userId).length) return Promise.resolve()
      const envoi = (async () => {
        let envoye = false
        for (;;) {
          const [op] = lireFile(userId)
          if (!op) break
          // Sans réseau, inutile d'attendre les nouvelles tentatives du client.
          if (navigator.onLine === false) {
            setHorsLigne(true)
            break
          }
          try {
            await executer(op)
          } catch (e) {
            if (estHorsLigne(e)) {
              setHorsLigne(true)
              break
            }
            // Refusée par le serveur (annonce supprimée entre-temps…) : on n'insiste pas.
            console.error('Opération abandonnée', op, e)
            refus.current.set(op.id, e as Error)
          }
          ecrireFile(
            userId,
            lireFile(userId).filter((o) => o.id !== op.id),
          )
          envoye = true
        }
        // L'affichage garde les opérations jusqu'à la relecture : pas de retour
        // en arrière visible entre l'envoi et l'arrivée des données à jour.
        if (envoye) await recharger()
        setFile(lireFile(userId))
      })().finally(() => {
        enCours.current = null
      })
      enCours.current = envoi
      return envoi
    },
    [userId, recharger],
  )

  /**
   * Garde l'opération sur le téléphone puis l'envoie. Si le réseau traîne
   * (cave, cage d'escalier), on rend la main au bout de quelques secondes :
   * elle partira toute seule, même si l'application est fermée entre-temps.
   */
  const ecrire = useCallback(
    async (op: NouvelleOperation): Promise<'envoye' | 'attente'> => {
      if (!userId) throw new Error('Connexion requise')
      const suite = mettreEnAttente(lireFile(userId), op)
      const id = suite[suite.length - 1].id
      if (!ecrireFile(userId, suite)) {
        // Stockage du navigateur plein : envoi direct, sans filet.
        await executer({ ...op, id } as Operation)
        await recharger()
        return 'envoye'
      }
      setFile(suite)
      await Promise.race([vider(), new Promise((r) => window.setTimeout(r, 6000))])
      const refusee = refus.current.get(id)
      if (refusee) {
        refus.current.delete(id)
        throw refusee
      }
      return lireFile(userId).some((o) => o.id === id) ? 'attente' : 'envoye'
    },
    [userId, recharger, vider],
  )

  // Le bandeau ne parle de la file que si elle traîne : un envoi normal
  // passe aussi par elle, le temps d'un aller-retour.
  const [fileLente, setFileLente] = useState(false)
  useEffect(() => {
    if (!file.length) {
      setFileLente(false)
      return
    }
    const t = window.setTimeout(() => setFileLente(true), 3000)
    return () => window.clearTimeout(t)
  }, [file.length])
  const enAttente = horsLigne || fileLente ? file.length : 0

  const affichees = useMemo(() => donnees && appliquer(donnees, file), [donnees, file])

  useEffect(() => {
    void recharger()
    void vider()
    // Au retour sur l'onglet ou l'application : récupérer ce que l'autre a ajouté.
    const auRetour = () => {
      if (document.visibilityState !== 'visible') return
      void vider()
      void recharger()
    }
    const enLigne = () => {
      void vider()
      void recharger()
    }
    const horsReseau = () => setHorsLigne(true)
    document.addEventListener('visibilitychange', auRetour)
    window.addEventListener('online', enLigne)
    window.addEventListener('offline', horsReseau)
    return () => {
      document.removeEventListener('visibilitychange', auRetour)
      window.removeEventListener('online', enLigne)
      window.removeEventListener('offline', horsReseau)
    }
  }, [recharger, vider])

  // Temps réel : ce que l'autre ajoute ou modifie apparaît sans recharger.
  // Plusieurs changements rapprochés ne déclenchent qu'une seule relecture.
  const minuterie = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!foyerId) return
    const arreter = ecouterFoyer(foyerId, () => {
      window.clearTimeout(minuterie.current)
      minuterie.current = window.setTimeout(() => void recharger(), 500)
    })
    return () => {
      window.clearTimeout(minuterie.current)
      arreter()
    }
  }, [foyerId, recharger])

  // Ouverture depuis une notification : ?annonce=<id> ouvre la fiche.
  const aOuvrir = useRef<string | null>(new URLSearchParams(window.location.search).get('annonce'))
  useEffect(() => {
    const id = aOuvrir.current
    if (!id || !donnees || !user) return
    const a = donnees.annonces.find((x) => x.id === id)
    if (!a) return
    aOuvrir.current = null
    window.history.replaceState(null, '', window.location.pathname)
    setVues(marquerVue(user.id, a.id))
    setVue({ type: 'detail', annonce: a })
  }, [donnees, user])

  // Annonce partagée depuis une autre application (Leboncoin…), sur Android
  // une fois l'application installée : ?titre=…&texte=…&lien=…
  const partage = useRef<string | null>(lirePartage())
  useEffect(() => {
    if (!partage.current || !donnees || !user) return
    const texte = partage.current
    partage.current = null
    window.history.replaceState(null, '', window.location.pathname)
    setVue({ type: 'fiche', partage: texte })
  }, [donnees, user])

  // Trajets par la route : demandés une fois pour chaque logement localisé,
  // puis gardés sur l'appareil. Une fois connus, on redessine les écrans
  // (nouvelle liste d'annonces, mêmes données) pour mettre scores et temps à jour.
  const clesTrajets = donnees
    ? [
        ...donnees.annonces.filter((a) => a.lat != null && a.lon != null).map((a) => `${a.lat},${a.lon}`),
        ...SECTEURS.map((x) => `${x.lat},${x.lon}`),
        '|',
        ...donnees.membres.filter((m) => m.travail).map((m) => `${m.travail!.lat},${m.travail!.lon}`),
      ].join(';')
    : ''
  useEffect(() => {
    if (!clesTrajets) return
    const [logements, travails] = clesTrajets.split('|').map((x) =>
      x
        .split(';')
        .filter(Boolean)
        .map((c) => ({ lat: Number(c.split(',')[0]), lon: Number(c.split(',')[1]) })),
    )
    if (!logements.length || !travails.length) return
    // Pas d'annulation : un résultat arrivé après un changement de données
    // reste bon à prendre (le cache est le même pour tous).
    chercherRoutes(logements, travails).then(
      (n) => n > 0 && setDonnees((d) => d && { ...d, annonces: [...d.annonces] }),
      () => {},
    )
  }, [clesTrajets])

  // Et d'une visite à la suivante, les jours de plusieurs visites.
  const clesVisites = donnees
    ? trajetsAVenir(journees(donnees.annonces, aujourdhui()))
        .map(([a, b]) => `${a.lat},${a.lon},${b.lat},${b.lon}`)
        .join(';')
    : ''
  useEffect(() => {
    if (!clesVisites) return
    const paires = clesVisites.split(';').map((c) => c.split(',').map(Number))
    Promise.all(paires.map(([la, oa, lb, ob]) => chercherRoutes([{ lat: la, lon: oa }], [{ lat: lb, lon: ob }], { modes: ['voiture'] }))).then(
      (ns) => ns.some((n) => n > 0) && setDonnees((d) => d && { ...d, annonces: [...d.annonces] }),
      () => {},
    )
  }, [clesVisites])

  // Accolades obligatoires : les navigateurs récents font renvoyer une
  // promesse à scrollTo, que React prendrait pour une fonction de nettoyage.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [vue, onglet])

  if (!configure)
    return <p className="p-8 text-center text-muted">Supabase n’est pas configuré pour cette version.</p>
  if (user === undefined) return <Chargement />
  if (user === null) return <Connexion invitation={invitation} />
  if (nouveauMdp) return <NouveauMotDePasse onFini={() => setNouveauMdp(false)} />
  if (foyerId === undefined) return <Chargement erreur={erreur} />
  if (foyerId === null)
    return (
      <Bienvenue
        prenomParDefaut={(user.user_metadata?.pseudo as string | undefined) ?? ''}
        invitation={invitation}
        onPret={(id) => {
          oublierInvitation()
          setFoyerId(id)
        }}
      />
    )
  if (!donnees) return <Chargement erreur={erreur} />

  const moi = donnees.membres.find((m) => m.user_id === user.id)
  if (!moi) return <Chargement erreur="Vous ne faites plus partie de cet espace." />
  const estNouvelle = (a: Annonce) => a.created_by !== user.id && !vues.has(a.id)
  const notifier = (m: Message) => notifierFoyer(donnees.foyer.id, m)
  const ctx: Ctx = { user, donnees: affichees ?? donnees, moi, recharger, estNouvelle, notifier, ecrire }

  // Toujours la version la plus récente d'une annonce (l'autre a pu la modifier).
  const frais = (a: Annonce) => donnees.annonces.find((x) => x.id === a.id) ?? a

  if (vue.type === 'fiche')
    return (
      <Screen title={vue.annonce ? 'Modifier l’annonce' : 'Nouvelle annonce'} onBack={() => setVue(vue.annonce ? { type: 'detail', annonce: vue.annonce } : { type: 'onglet' })}>
        <Fiche
          ctx={ctx}
          annonce={vue.annonce && frais(vue.annonce)}
          partage={vue.partage}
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
          onModifier={() => setVue({ type: 'fiche', annonce: frais(vue.annonce) })}
          onRetour={() => setVue({ type: 'onglet' })}
          onVisite={() => setVue({ type: 'visite', annonce: vue.annonce })}
          onEdl={() => setVue({ type: 'edl', annonce: vue.annonce })}
          onPlan={() => setVue({ type: 'plan', annonce: vue.annonce })}
        />
      </Screen>
    )

  if (vue.type === 'edl')
    return (
      <Screen title="État des lieux d’entrée" onBack={() => setVue({ type: 'detail', annonce: vue.annonce })}>
        <BandeauHorsLigne horsLigne={horsLigne} enAttente={enAttente} />
        <Suspense fallback={<EnChargement />}>
          <EtatDesLieux ctx={ctx} annonce={vue.annonce} />
        </Suspense>
      </Screen>
    )

  if (vue.type === 'plan')
    return (
      <Screen title="Plan et meubles" onBack={() => setVue({ type: 'detail', annonce: vue.annonce })}>
        <BandeauHorsLigne horsLigne={horsLigne} enAttente={enAttente} />
        <Suspense fallback={<EnChargement />}>
          <PlanAppart ctx={ctx} annonce={frais(vue.annonce)} />
        </Suspense>
      </Screen>
    )

  if (vue.type === 'essai')
    return (
      <Screen title="Essayer nos meubles" onBack={() => setVue({ type: 'onglet' })}>
        <Suspense fallback={<EnChargement />}>
          <PlanAppart ctx={ctx} annonce={vue.annonce} essai inspiration={vue.inspiration} />
        </Suspense>
      </Screen>
    )

  if (vue.type === 'visite')
    return (
      <Screen title="Visite" onBack={() => setVue({ type: 'detail', annonce: vue.annonce })}>
        <BandeauHorsLigne horsLigne={horsLigne} enAttente={enAttente} />
        <Visite ctx={ctx} annonce={vue.annonce} onFini={() => setVue({ type: 'detail', annonce: vue.annonce })} />
      </Screen>
    )

  const ouvrir = (annonce: Annonce) => {
    setVues(marquerVue(user.id, annonce.id))
    setVue({ type: 'detail', annonce })
  }

  return (
    <>
      <Screen title={TITRES[onglet]}>
        <BandeauHorsLigne horsLigne={horsLigne} enAttente={enAttente} />
        {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}
        <div className="pb-20">
          {onglet === 'annonces' && (
            <Annonces
              ctx={ctx}
              onOuvrir={ouvrir}
              onNouvelle={() => setVue({ type: 'fiche' })}
              onAller={(s) => {
                setSection(s)
                setOnglet('preparer')
              }}
              onNous={() => setOnglet('foyer')}
            />
          )}
          {onglet === 'comparer' && <Comparer ctx={ctx} onOuvrir={ouvrir} />}
          {onglet === 'budget' && <Budget ctx={ctx} />}
          {onglet === 'preparer' && (
            <Preparer ctx={ctx} section={section} onSection={setSection} onEssai={(inspiration) => setVue({ type: 'essai', annonce: annonceEssai(ctx.donnees.foyer), inspiration })} />
          )}
          {onglet === 'foyer' && <Nous ctx={ctx} />}
        </div>
      </Screen>
      <Navigation actif={onglet} onGo={setOnglet} />
    </>
  )
}

function BandeauHorsLigne({ horsLigne, enAttente }: { horsLigne: boolean; enAttente: number }) {
  if (!horsLigne && !enAttente) return null
  const modifs = `${enAttente} modification${enAttente > 1 ? 's' : ''}`
  return (
    <p className="mb-3 rounded-xl bg-line/60 px-3 py-2 text-sm text-muted" role="status">
      {horsLigne
        ? `Hors ligne : vous voyez la dernière version enregistrée sur ce téléphone.${
            enAttente ? ` ${modifs} gardée${enAttente > 1 ? 's' : ''} ici, envoyée${enAttente > 1 ? 's' : ''} au retour du réseau.` : ' Cases, notes, avis et photos restent possibles : ils partiront au retour du réseau.'
          }`
        : `Envoi de ${modifs} faite${enAttente > 1 ? 's' : ''} sans réseau…`}
    </p>
  )
}

function Chargement({ erreur }: { erreur?: string | null }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-8 text-center text-sm text-muted">
      {erreur ?? 'Chargement…'}
    </div>
  )
}
