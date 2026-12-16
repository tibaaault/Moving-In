import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { A_VERIFIER, CLAUSES_INTERDITES, envoiAuPlusTard, finPreavis, lettreConge, moisPreavis } from '../bail'
import { majMembre, majReglages } from '../db'
import type { Conge } from '../types'
import type { Ctx } from './contexte'
import { Case, Champ, Choix, copier, Titre } from './kit'

function dateLongue(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Signer le bail et quitter nos logements actuels. */
export function Bail({ ctx }: { ctx: Ctx }) {
  const { foyer, membres } = ctx.donnees
  const [local, setLocal] = useState<Record<string, boolean>>({})
  const taches = { ...(foyer.reglages.taches ?? {}), ...local }
  const [erreur, setErreur] = useState<string | null>(null)
  const faits = A_VERIFIER.filter((v) => taches[v.id]).length

  async function cocher(id: string, v: boolean) {
    setLocal((x) => ({ ...x, [id]: v }))
    try {
      await majReglages(foyer.id, (r) => ({ ...r, taches: { ...r.taches, [id]: v } }))
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  return (
    <div>
      {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}
      <Titre droite={<span className="text-xs text-muted">{faits}/{A_VERIFIER.length}</span>}>Avant de signer le bail</Titre>
      <ProgressBar value={faits / A_VERIFIER.length} />
      <Card className="mt-2 !px-4 !py-2">
        {A_VERIFIER.map((v) => (
          <Case key={v.id} coche={taches[v.id] === true} onChange={(c) => void cocher(v.id, c)} aide={v.aide}>
            {v.label}
          </Case>
        ))}
      </Card>

      <Titre>Clauses sans effet</Titre>
      <Card className="!p-4">
        <p className="text-sm text-muted">Même signées, ces clauses ne s’appliquent pas : inutile de les négocier, mais elles en disent long sur le bailleur.</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {CLAUSES_INTERDITES.map((c) => (
            <li key={c}>✗ {c}</li>
          ))}
        </ul>
      </Card>

      <Titre>Quitter nos logements actuels</Titre>
      <MonConge ctx={ctx} />
      {membres
        .filter((m) => m.user_id !== ctx.user.id)
        .map((m) => {
          const c = m.situation?.conge
          return (
            <p key={m.user_id} className="mt-2 text-sm text-muted">
              {m.prenom} :{' '}
              {!c
                ? 'pas encore renseigné'
                : c.aucun
                  ? 'pas de logement à quitter'
                  : `préavis de ${moisPreavis(c)} mois${c.depart ? `, départ visé le ${dateLongue(c.depart)}` : ''}`}
            </p>
          )
        })}
    </div>
  )
}

function MonConge({ ctx }: { ctx: Ctx }) {
  const [c, setC] = useState<Conge>(ctx.moi.situation?.conge ?? {})
  const [etat, setEtat] = useState<string | null>(null)
  const [copie, setCopie] = useState(false)
  const maj = (p: Partial<Conge>) => setC((x) => ({ ...x, ...p }))
  const mois = moisPreavis(c)
  const envoi = c.depart ? envoiAuPlusTard(c.depart, mois) : null
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const finSiEnvoiAujourdhui = finPreavis(aujourdhui, mois)

  async function sauver() {
    setEtat('Enregistrement…')
    try {
      await majMembre(ctx.donnees.foyer.id, ctx.user.id, { situation: { ...ctx.moi.situation, conge: c } })
      await ctx.recharger()
      setEtat('Enregistré ✓')
    } catch (e) {
      setEtat((e as Error).message)
    }
  }

  return (
    <Card className="space-y-3 !p-4">
      <Case coche={!!c.aucun} onChange={(v) => maj({ aucun: v })}>
        Je n’ai pas de bail à résilier (chez mes parents, colocation sans bail à mon nom…)
      </Case>
      {!c.aucun && (
        <>
          <Champ label="Adresse du logement que je quitte" value={c.adresse ?? ''} onChange={(e) => maj({ adresse: e.target.value || undefined })} />
          <Champ
            label="Propriétaire ou agence (nom et adresse)"
            value={c.bailleur ?? ''}
            onChange={(e) => maj({ bailleur: e.target.value || undefined })}
          />
          <Choix
            label="Mon logement actuel est"
            options={[
              { id: false, label: 'Vide' },
              { id: true, label: 'Meublé' },
            ]}
            valeur={c.meuble ?? false}
            onChange={(v) => maj({ meuble: v ?? false })}
          />
          {!c.meuble && (
            <Choix
              label="Dans une zone tendue ?"
              options={[
                { id: true, label: 'Oui (métropole lilloise)' },
                { id: false, label: 'Non' },
              ]}
              valeur={c.zoneTendue ?? true}
              onChange={(v) => maj({ zoneTendue: v ?? true })}
            />
          )}
          <Champ label="Date de départ visée" type="date" value={c.depart ?? ''} onChange={(e) => maj({ depart: e.target.value || undefined })} />
          <p className="rounded-xl bg-accent-soft p-3 text-sm text-accent">
            Préavis : <strong>{mois} mois</strong>, à partir de la réception de la lettre.{' '}
            {envoi
              ? envoi < aujourdhui
                ? `Pour partir à cette date, il fallait l’envoyer avant le ${dateLongue(envoi)} : envoyée aujourd’hui, le bail s’arrête vers le ${finSiEnvoiAujourdhui ? dateLongue(finSiEnvoiAujourdhui) : '…'}.`
                : `Pour partir à cette date, envoyez la lettre recommandée au plus tard le ${dateLongue(envoi)}.`
              : 'Envoyez la lettre seulement une fois le nouveau bail signé : sinon, deux loyers ou pas de toit.'}
          </p>
        </>
      )}
      <div className="flex gap-2">
        <Button variant="ghost" className="flex-1 !min-h-11" onClick={() => void sauver()}>
          Enregistrer
        </Button>
        {!c.aucun && (
          <Button
            variant="ghost"
            className="flex-1 !min-h-11"
            onClick={() => {
              void copier(lettreConge(ctx.moi, c))
              setCopie(true)
              setTimeout(() => setCopie(false), 2000)
            }}
          >
            {copie ? 'Copié ✓' : 'Copier la lettre'}
          </Button>
        )}
      </div>
      {etat && <p className="text-sm text-muted">{etat}</p>}
      {!c.aucun && (
        <p className="text-xs text-muted">
          Lettre recommandée avec accusé de réception, ou remise en main propre contre signature. Vous pouvez aussi passer par
          un service de recommandé en ligne. Pendant le préavis, le loyer reste dû.
        </p>
      )}
    </Card>
  )
}
