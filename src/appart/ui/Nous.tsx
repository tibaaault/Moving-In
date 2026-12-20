import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { deconnexion, geocoder, majMembre, majReglages } from '../db'
import { lienInvitation } from '../invitation'
import { fenetre } from '../calcul'
import { CONTRATS, texteEntree } from '../conseils'
import { POIDS_DEFAUT } from '../regles'
import type { Poids, Situation } from '../types'
import type { Ctx } from './contexte'
import { Champ, Choix, copier, Titre } from './kit'
import { annoncesCsv, sauvegardeJson, telecharger } from '../export'
import { aujourdhui } from '../etapes'
import { Notifications } from './Notifications'
import { FormulaireMotDePasse } from './Connexion'

/** Lieux de travail déjà connus, pour ne pas avoir à chercher l'adresse. */
const LIEUX_CONNUS = [{ label: 'Decathlon Campus', adresse: '4 boulevard de Mons, 59650 Villeneuve-d’Ascq' }]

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
  const [situation, setSituation] = useState<Situation>(ctx.moi.situation ?? {})
  const [entree, setEntree] = useState(foyer.reglages.entree ?? '')
  const [fen, setFen] = useState(fenetre(foyer.reglages))
  const fenAvant = fenetre(foyer.reglages)
  const majSituation = (patch: Partial<Situation>) => setSituation((x) => ({ ...x, ...patch }))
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
      await majMembre(foyer.id, ctx.user.id, { prenom: prenom.trim() || ctx.moi.prenom, travail: lieu, situation })
      await ctx.recharger()
      setEtat(lieu ? `Enregistré : ${lieu.label}` : 'Enregistré')
    } catch (err) {
      setEtat((err as Error).message)
    }
  }

  const lien = lienInvitation(`${location.origin}${location.pathname}`, foyer.code)
  const invitation = `Rejoins notre espace de recherche d’appart : ${lien}\nCrée ton compte, le code ${foyer.code} sera déjà rempli.`

  return (
    <div>
      {membres.length >= 2 ? (
        <>
          <Titre>Notre espace</Titre>
          <Card className="!p-4 text-center">
            <div className="text-2xl" aria-hidden>🔒</div>
            <div className="mt-1 font-semibold">{membres.map((m) => m.prenom).join(' et ')}</div>
            <p className="mt-1 text-sm text-muted">
              L’espace est complet : personne d’autre ne peut le rejoindre, même avec le code.
            </p>
          </Card>
        </>
      ) : (
        <>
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
                  await copier(invitation)
                  setCopie(true)
                  setTimeout(() => setCopie(false), 2000)
                }
              }}
            >
              {copie ? 'Copié ✓' : 'Envoyer l’invitation'}
            </Button>
            <p className="mt-3 text-xs text-muted">
              L’espace accepte deux personnes : dès que l’autre l’a rejoint, le code ne sert plus.
            </p>
          </Card>
        </>
      )}

      <Titre>Moi</Titre>
      <Card className="space-y-4 !p-4">
        <Champ label="Prénom" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
        <div>
          <Champ
            label="Lieu de travail"
            aide="Adresse avec la ville : elle sert à estimer vos trajets pour chaque annonce."
            placeholder="ex. 4 boulevard de Mons, Villeneuve-d’Ascq"
            value={travail}
            onChange={(e) => setTravail(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {LIEUX_CONNUS.map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={() => {
                  setTravail(l.adresse)
                  if (!situation.employeur) majSituation({ employeur: l.label.split(' ')[0] })
                }}
                className="rounded-full border border-line px-3 py-1.5 text-sm text-muted"
              >
                📍 {l.label}
              </button>
            ))}
          </div>
        </div>
        <Choix
          label="Contrat"
          options={CONTRATS}
          valeur={situation.contrat}
          onChange={(v) => majSituation({ contrat: v ?? undefined })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Employeur ou école" value={situation.employeur ?? ''} onChange={(e) => majSituation({ employeur: e.target.value || undefined })} />
          <Champ label="Poste" value={situation.poste ?? ''} onChange={(e) => majSituation({ poste: e.target.value || undefined })} />
          <Champ label="Début du contrat" type="date" value={situation.debut ?? ''} onChange={(e) => majSituation({ debut: e.target.value || undefined })} />
          {(situation.contrat === 'alternance' || situation.contrat === 'cdd') && (
            <Champ label="Fin du contrat" type="date" value={situation.fin ?? ''} onChange={(e) => majSituation({ fin: e.target.value || undefined })} />
          )}
        </div>
        <Champ
          label="Taille (cm)"
          aide="Pour vous voir à l’échelle dans la 3D, à côté des meubles."
          type="number"
          inputMode="numeric"
          min={100}
          max={230}
          value={situation.taille ?? ''}
          onChange={(e) => majSituation({ taille: Number(e.target.value) || undefined })}
        />
        <Choix
          label="Âge"
          options={[{ id: true, label: 'Moins de 30 ans' }, { id: false, label: '30 ans ou plus' }]}
          valeur={situation.moins30}
          onChange={(v) => majSituation({ moins30: v ?? undefined })}
        />
        <p className="text-xs text-muted">
          Votre situation sert à la lettre de présentation, au message aux propriétaires, aux pièces du
          dossier et aux aides auxquelles vous avez droit (onglet « Préparer »).
        </p>
        <Button className="w-full !min-h-11" onClick={() => void sauverMoi()}>Enregistrer</Button>
        {etat && <p className="text-sm text-muted">{etat}</p>}
      </Card>
      {membres
        .filter((m) => m.user_id !== ctx.user.id)
        .map((m) => (
          <p key={m.user_id} className="mt-2 text-sm text-muted">
            {m.prenom} : {CONTRATS.find((c) => c.id === m.situation?.contrat)?.label ?? 'contrat non renseigné'}
            {m.situation?.employeur ? ` chez ${m.situation.employeur}` : ''} · travail :{' '}
            {m.travail?.label ?? 'pas encore renseigné'}
          </p>
        ))}

      <Notifications ctx={ctx} />

      <Titre>Notre projet</Titre>
      <Card className="space-y-3 !p-4">
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Emménager au plus tôt" type="date" value={fen.du} onChange={(e) => setFen({ ...fen, du: e.target.value })} />
          <Champ label="Au plus tard" type="date" value={fen.au} onChange={(e) => setFen({ ...fen, au: e.target.value })} />
        </div>
        <p className="text-xs text-muted">
          Les annonces libres en dehors de ces dates sont signalées. Pensez au préavis de vos logements actuels : un mois
          dans la métropole lilloise (zone tendue), trois mois ailleurs pour un logement vide.
        </p>
        <Champ
          label="Entrée souhaitée, en toutes lettres (facultatif)"
          placeholder={texteEntree({ fenetre: fen })}
          aide="Utilisée dans la lettre et les messages aux propriétaires."
          value={entree}
          onChange={(e) => setEntree(e.target.value)}
        />
        <Button
          variant="ghost"
          className="w-full !min-h-11"
          disabled={entree === (foyer.reglages.entree ?? '') && fen.du === fenAvant.du && fen.au === fenAvant.au}
          onClick={async () => {
            await majReglages(foyer.id, { entree: entree.trim() || undefined, fenetre: fen })
            await ctx.recharger()
          }}
        >
          Enregistrer
        </Button>
      </Card>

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
            await majReglages(foyer.id, { poids })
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

      <Titre>Nos données</Titre>
      <Card className="!p-4">
        <p className="text-sm text-muted">
          Une copie de tout ce que nous avons saisi, à garder de côté ou à ouvrir dans un tableur.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant="ghost"
            className="!min-h-11"
            onClick={() => telecharger(`annonces-${aujourdhui()}.csv`, annoncesCsv(ctx.donnees), 'text/csv;charset=utf-8')}
          >
            Annonces (tableur)
          </Button>
          <Button
            variant="ghost"
            className="!min-h-11"
            onClick={() => telecharger(`moving-in-${aujourdhui()}.json`, sauvegardeJson(ctx.donnees), 'application/json')}
          >
            Tout (sauvegarde)
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">Les photos restent dans l’application : la sauvegarde ne contient que leurs noms.</p>
      </Card>

      <MotDePasse />

      <div className="mt-8 space-y-2 text-center text-sm">
        <a href="https://tibaaault.github.io/Lang/" className="block text-accent">Ouvrir Lang</a>
        <button className="text-muted" onClick={() => void deconnexion()}>Se déconnecter</button>
      </div>
    </div>
  )
}

/** Changer son mot de passe (le même compte que Lang). */
function MotDePasse() {
  const [ouvert, setOuvert] = useState(false)
  const [fait, setFait] = useState(false)
  return (
    <>
      <Titre>Mot de passe</Titre>
      <Card className="!p-4">
        {ouvert ? (
          <FormulaireMotDePasse
            onFini={() => {
              setOuvert(false)
              setFait(true)
            }}
          />
        ) : (
          <>
            {fait && (
              <p className="mb-2 text-sm" role="status">
                ✅ Nouveau mot de passe enregistré, ici comme dans Lang.
              </p>
            )}
            <Button variant="ghost" className="w-full !min-h-11" onClick={() => setOuvert(true)} aria-expanded={false}>
              Changer mon mot de passe
            </Button>
          </>
        )}
      </Card>
    </>
  )
}
