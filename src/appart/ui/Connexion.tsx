import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { connexion, creerFoyer, deconnexion, inscription, rejoindre } from '../db'
import { Champ } from './kit'

function Entete() {
  return (
    <div className="pt-10 pb-6 text-center">
      <div className="text-5xl" aria-hidden>🏠</div>
      <h1 className="mt-3 text-2xl font-semibold">Notre appart</h1>
      <p className="mt-1 text-sm text-muted">La recherche d’appartement, à deux.</p>
    </div>
  )
}

export function Connexion({ invitation }: { invitation?: string | null }) {
  // Invité·e : on suppose qu'il faut d'abord créer son compte.
  const [mode, setMode] = useState<'connexion' | 'inscription'>(invitation ? 'inscription' : 'connexion')
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState('')
  const [prenom, setPrenom] = useState('')
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function valider(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErreur(null)
    try {
      if (mode === 'connexion') await connexion(email.trim(), mdp)
      else await inscription(email.trim(), mdp, prenom.trim())
    } catch (err) {
      setErreur((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg px-5 pb-10">
      <Entete />
      {invitation && (
        <p className="mb-4 rounded-2xl bg-accent-soft p-4 text-sm" role="status">
          Vous êtes invité·e à rejoindre un espace. Créez votre compte (ou connectez-vous si vous en avez déjà un) :
          le code <span className="font-mono font-semibold">{invitation}</span> sera rempli tout seul.
        </p>
      )}
      <Card>
        <form onSubmit={valider} className="space-y-4">
          {mode === 'inscription' && (
            <Champ label="Prénom" value={prenom} onChange={(e) => setPrenom(e.target.value)} required />
          )}
          <Champ label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Champ
            label="Mot de passe"
            type="password"
            autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'}
            minLength={6}
            value={mdp}
            onChange={(e) => setMdp(e.target.value)}
            required
          />
          {erreur && <p className="text-sm text-wrong">{erreur}</p>}
          <Button className="w-full" disabled={busy}>
            {mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}
          </Button>
        </form>
        <button
          className="mt-4 w-full text-center text-sm text-accent"
          onClick={() => {
            setMode(mode === 'connexion' ? 'inscription' : 'connexion')
            setErreur(null)
          }}
        >
          {mode === 'connexion' ? 'Pas encore de compte ? En créer un' : 'Déjà un compte ? Se connecter'}
        </button>
      </Card>
      <p className="mt-4 text-center text-xs leading-relaxed text-muted">
        Les comptes sont les mêmes que ceux de Lang : si vous en avez un, utilisez-le.
      </p>
    </div>
  )
}

export function Bienvenue({
  prenomParDefaut,
  invitation,
  onPret,
}: {
  prenomParDefaut: string
  invitation?: string | null
  onPret: (foyerId: string) => void
}) {
  const [prenom, setPrenom] = useState(prenomParDefaut)
  const [code, setCode] = useState(invitation ?? '')
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function agir(f: () => Promise<string>) {
    if (!prenom.trim()) return setErreur('Indiquez votre prénom.')
    setBusy(true)
    setErreur(null)
    try {
      onPret(await f())
    } catch (err) {
      setErreur((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const creer = (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">{invitation ? 'Ou bien créer un autre espace' : 'On commence ?'}</h2>
      <p className="text-sm text-muted">
        Créez votre espace commun. Vous obtiendrez un code à envoyer à l’autre pour qu’il ou elle le rejoigne.
      </p>
      <Button
        variant={invitation ? 'ghost' : undefined}
        className="w-full"
        disabled={busy}
        onClick={() => agir(() => creerFoyer('Notre appart', prenom))}
      >
        Créer notre espace
      </Button>
    </Card>
  )

  const rejoindreCarte = (
    <Card className="mt-4 space-y-3">
      <h2 className="font-semibold">J’ai reçu un code</h2>
      <Champ
        label="Code d’invitation"
        value={code}
        autoCapitalize="characters"
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="ex. K7RM2Q"
      />
      <Button
        variant={invitation ? undefined : 'ghost'}
        className="w-full"
        disabled={busy || code.trim().length < 6}
        onClick={() => agir(() => rejoindre(code, prenom))}
      >
        Rejoindre
      </Button>
    </Card>
  )

  return (
    <div className="mx-auto w-full max-w-lg px-5 pb-10">
      <Entete />
      <Card className="space-y-4">
        <Champ label="Votre prénom" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
      </Card>
      {invitation ? (
        <>
          {rejoindreCarte}
          {creer}
        </>
      ) : (
        <>
          {creer}
          {rejoindreCarte}
        </>
      )}
      {erreur && <p className="mt-4 text-center text-sm text-wrong">{erreur}</p>}
      <button className="mt-6 w-full text-center text-sm text-muted" onClick={() => void deconnexion()}>
        Se déconnecter
      </button>
    </div>
  )
}
