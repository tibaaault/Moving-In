import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { changerMotDePasse, connexion, creerFoyer, deconnexion, inscription, motDePasseOublie, rejoindre, retourDeLien } from '../db'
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
  const [mode, setMode] = useState<'connexion' | 'inscription' | 'oubli'>(invitation ? 'inscription' : 'connexion')
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState('')
  const [prenom, setPrenom] = useState('')
  const [busy, setBusy] = useState(false)
  // Un lien « mot de passe oublié » périmé ramène ici avec son erreur.
  const [erreur, setErreur] = useState<string | null>(retourDeLien.erreur)
  const [envoye, setEnvoye] = useState(false)

  async function valider(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErreur(null)
    try {
      if (mode === 'oubli') {
        await motDePasseOublie(email.trim())
        setEnvoye(true)
      } else if (mode === 'connexion') await connexion(email.trim(), mdp)
      else await inscription(email.trim(), mdp, prenom.trim())
    } catch (err) {
      setErreur((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-lg px-5 pb-10">
      <Entete />
      {invitation && (
        <p className="mb-4 rounded-2xl bg-accent-soft p-4 text-sm" role="status">
          Vous êtes invité·e à rejoindre un espace. Créez votre compte (ou connectez-vous si vous en avez déjà un) :
          le code <span className="font-mono font-semibold">{invitation}</span> sera rempli tout seul.
        </p>
      )}
      <Card>
        {mode === 'oubli' && envoye ? (
          <div className="space-y-3 text-sm leading-relaxed" role="status">
            <p className="font-medium">📬 Regardez vos e-mails</p>
            <p>
              Si un compte existe pour <strong>{email.trim()}</strong>, un lien vient de partir (pensez aux courriers
              indésirables). Ouvrez-le <strong>sur ce téléphone</strong> : l’application vous demandera un nouveau mot de passe.
            </p>
            <p className="text-muted">
              Si le lien ouvre Lang plutôt que cette application, revenez ici : vous serez connecté·e, et le mot de passe se
              change dans « Nous ».
            </p>
          </div>
        ) : (
          <form onSubmit={valider} className="space-y-4">
            {mode === 'oubli' && (
              <p className="text-sm text-muted">
                Indiquez l’e-mail du compte : vous recevrez un lien pour choisir un nouveau mot de passe. Vos annonces et
                votre espace restent comme ils sont.
              </p>
            )}
            {mode === 'inscription' && (
              <Champ label="Prénom" value={prenom} onChange={(e) => setPrenom(e.target.value)} required />
            )}
            <Champ label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            {mode !== 'oubli' && (
              <Champ
                label="Mot de passe"
                type="password"
                autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'}
                minLength={6}
                value={mdp}
                onChange={(e) => setMdp(e.target.value)}
                required
              />
            )}
            {erreur && (
              <p className="text-sm text-wrong" role="alert">
                {erreur}
              </p>
            )}
            <Button className="w-full" disabled={busy}>
              {mode === 'oubli' ? (busy ? 'Envoi…' : 'Recevoir le lien') : mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}
            </Button>
          </form>
        )}
        {mode === 'connexion' && (
          <button
            className="mt-3 w-full text-center text-sm text-muted underline"
            onClick={() => {
              setMode('oubli')
              setErreur(null)
              setEnvoye(false)
            }}
          >
            Mot de passe oublié ?
          </button>
        )}
        <button
          className="mt-4 w-full text-center text-sm text-accent"
          onClick={() => {
            setMode(mode === 'inscription' ? 'connexion' : mode === 'oubli' ? 'connexion' : 'inscription')
            setErreur(null)
            setEnvoye(false)
          }}
        >
          {mode === 'connexion' ? 'Pas encore de compte ? En créer un' : mode === 'oubli' ? '← Revenir à la connexion' : 'Déjà un compte ? Se connecter'}
        </button>
      </Card>
      <p className="mt-4 text-center text-xs leading-relaxed text-muted">
        Les comptes sont les mêmes que ceux de Lang : si vous en avez un, utilisez-le.
      </p>
    </main>
  )
}

/** Deux champs pour un nouveau mot de passe ; `onFini` une fois enregistré. */
export function FormulaireMotDePasse({ onFini, bouton = 'Enregistrer' }: { onFini: () => void; bouton?: string }) {
  const [mdp, setMdp] = useState('')
  const [mdp2, setMdp2] = useState('')
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function valider(e: React.FormEvent) {
    e.preventDefault()
    if (mdp !== mdp2) return setErreur('Les deux mots de passe ne sont pas les mêmes.')
    setBusy(true)
    setErreur(null)
    try {
      await changerMotDePasse(mdp)
      onFini()
    } catch (err) {
      setErreur((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={valider} className="space-y-4">
      <Champ
        label="Nouveau mot de passe"
        aide="6 caractères au moins. Il vaut aussi pour Lang."
        type="password"
        autoComplete="new-password"
        minLength={6}
        value={mdp}
        onChange={(e) => setMdp(e.target.value)}
        required
      />
      <Champ label="Le même, encore une fois" type="password" autoComplete="new-password" minLength={6} value={mdp2} onChange={(e) => setMdp2(e.target.value)} required />
      {erreur && (
        <p className="text-sm text-wrong" role="alert">
          {erreur}
        </p>
      )}
      <Button className="w-full" disabled={busy}>
        {busy ? 'Enregistrement…' : bouton}
      </Button>
    </form>
  )
}

/** Retour du lien « mot de passe oublié » : on est connecté·e, reste à choisir le nouveau. */
export function NouveauMotDePasse({ onFini }: { onFini: () => void }) {
  const [fait, setFait] = useState(false)
  return (
    <main className="mx-auto w-full max-w-lg px-5 pb-10">
      <Entete />
      <Card className="space-y-4">
        {fait ? (
          <>
            <p className="text-sm leading-relaxed" role="status">
              ✅ C’est enregistré. Ce mot de passe sert maintenant pour vous connecter, ici comme dans Lang.
            </p>
            <Button className="w-full" onClick={onFini}>
              Continuer
            </Button>
          </>
        ) : (
          <>
            <h2 className="font-semibold">Choisir un nouveau mot de passe</h2>
            <FormulaireMotDePasse onFini={() => setFait(true)} />
          </>
        )}
      </Card>
      {!fait && (
        <button className="mt-4 w-full text-center text-sm text-muted" onClick={onFini}>
          Plus tard
        </button>
      )}
    </main>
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
    <main className="mx-auto w-full max-w-lg px-5 pb-10">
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
    </main>
  )
}
