import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { deconnexion, geocoder, majMembre, majReglages } from '../db'
import { POIDS_DEFAUT } from '../regles'
import type { Poids } from '../types'
import type { Ctx } from './contexte'
import { Champ, Titre } from './kit'

const LIBELLES_POIDS: Record<keyof Poids, string> = {
  prix: 'Prix',
  trajet: 'Trajets',
  avis: 'Nos avis après visite',
  atouts: 'Atouts (balcon, parking, rue, DPE)',
}

export function Nous({ ctx }: { ctx: Ctx }) {
  const { foyer, membres } = ctx.donnees
  const [prenom, setPrenom] = useState(ctx.moi.prenom)
  const [travail, setTravail] = useState(ctx.moi.travail?.label ?? '')
  const [etat, setEtat] = useState<string | null>(null)
  const [poids, setPoids] = useState<Poids>({ ...POIDS_DEFAUT, ...foyer.reglages.poids })
  const [copie, setCopie] = useState(false)

  async function sauverMoi() {
    setEtat('Enregistrement…')
    try {
      let lieu = ctx.moi.travail
      if (travail.trim() && travail !== ctx.moi.travail?.label) {
        lieu = await geocoder(travail)
        if (!lieu) {
          setEtat('Adresse introuvable : essayez avec la rue et la ville.')
          return
        }
        setTravail(lieu.label)
      } else if (!travail.trim()) lieu = null
      await majMembre(foyer.id, ctx.user.id, { prenom: prenom.trim() || ctx.moi.prenom, travail: lieu })
      await ctx.recharger()
      setEtat(lieu ? `Enregistré : ${lieu.label}` : 'Enregistré')
    } catch (err) {
      setEtat((err as Error).message)
    }
  }

  const lien = `${location.origin}${location.pathname}`
  const invitation = `Rejoins notre espace de recherche d’appart : ${lien}\nCrée ton compte puis entre le code ${foyer.code}`

  return (
    <div>
      <Titre>Inviter</Titre>
      <Card className="!p-4 text-center">
        <div className="text-sm text-muted">Code d’invitation</div>
        <div className="mt-1 font-mono text-3xl font-semibold tracking-[0.3em]">{foyer.code}</div>
        <Button
          variant="ghost"
          className="mt-3 w-full !min-h-11"
          onClick={async () => {
            if (navigator.share) await navigator.share({ text: invitation }).catch(() => undefined)
            else {
              await navigator.clipboard?.writeText(invitation)
              setCopie(true)
              setTimeout(() => setCopie(false), 2000)
            }
          }}
        >
          {copie ? 'Copié ✓' : 'Envoyer l’invitation'}
        </Button>
        <div className="mt-3 text-sm text-muted">
          Membres : {membres.map((m) => m.prenom).join(', ')}
        </div>
      </Card>

      <Titre>Moi</Titre>
      <Card className="space-y-3 !p-4">
        <Champ label="Prénom" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
        <Champ
          label="Lieu de travail"
          aide="Adresse avec la ville : elle sert à estimer vos trajets pour chaque annonce."
          placeholder="ex. 4 boulevard de Mons, Villeneuve-d’Ascq"
          value={travail}
          onChange={(e) => setTravail(e.target.value)}
        />
        <Button className="w-full !min-h-11" onClick={() => void sauverMoi()}>Enregistrer</Button>
        {etat && <p className="text-sm text-muted">{etat}</p>}
      </Card>
      {membres
        .filter((m) => m.user_id !== ctx.user.id)
        .map((m) => (
          <p key={m.user_id} className="mt-2 text-sm text-muted">
            Travail de {m.prenom} : {m.travail?.label ?? 'pas encore renseigné'}
          </p>
        ))}

      <Titre>Ce qui compte dans le score</Titre>
      <Card className="space-y-4 !p-4">
        {(Object.keys(LIBELLES_POIDS) as (keyof Poids)[]).map((k) => (
          <label key={k} className="block">
            <div className="flex justify-between text-sm">
              <span>{LIBELLES_POIDS[k]}</span>
              <span className="text-muted tabular-nums">{poids[k]}</span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              value={poids[k]}
              onChange={(e) => setPoids({ ...poids, [k]: Number(e.target.value) })}
              className="mt-1 w-full accent-[var(--color-accent)]"
            />
          </label>
        ))}
        <Button
          variant="ghost"
          className="w-full !min-h-11"
          onClick={async () => {
            await majReglages(foyer.id, { ...foyer.reglages, poids })
            await ctx.recharger()
          }}
        >
          Enregistrer les priorités
        </Button>
        <p className="text-xs text-muted">
          Les critères éliminatoires (meublé, pas de chambre séparée, pas de parking, hors budget, DPE G)
          ne comptent pas dans le score : l’annonce est simplement signalée et passe en fin de liste.
        </p>
      </Card>

      <div className="mt-8 space-y-2 text-center text-sm">
        <a href="https://tibaaault.github.io/Lang/" className="block text-accent">Ouvrir Lang</a>
        <button className="text-muted" onClick={() => void deconnexion()}>Se déconnecter</button>
      </div>
    </div>
  )
}
