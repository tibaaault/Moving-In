import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { A_VERIFIER, AVANT_SORTIE, CLAUSES_INTERDITES, envoiAuPlusTard, finPreavis, lettreConge, lettreDepot, limiteDepot, majoration, moisDeRetard, moisPreavis } from '../bail'
import { majMembre, majReglages } from '../db'
import type { Conge } from '../types'
import type { Ctx } from './contexte'
import { Case, Champ, ChampNombre, Choix, copier, euros, Titre } from './kit'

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
      {!ctx.moi.situation?.conge?.aucun && <MonDepot ctx={ctx} />}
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
      // Seulement le congé : le dépôt (MonDepot) s'enregistre à part, sur la même fiche.
      const { adresse, bailleur, meuble, zoneTendue, depart, aucun } = c
      const conge = { ...ctx.moi.situation?.conge, adresse, bailleur, meuble, zoneTendue, depart, aucun }
      await majMembre(ctx.donnees.foyer.id, ctx.user.id, { situation: { ...ctx.moi.situation, conge } })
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

/** Rendre l'ancien logement et récupérer le dépôt de garantie (article 22 de la loi de 1989). */
function MonDepot({ ctx }: { ctx: Ctx }) {
  const [c, setC] = useState<Conge>(ctx.moi.situation?.conge ?? {})
  const [etat, setEtat] = useState<string | null>(null)
  const [copie, setCopie] = useState(false)
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const sortie = c.sortie ?? {}
  const faits = AVANT_SORTIE.filter((x) => sortie[x.id]).length
  const limite = c.cles ? limiteDepot(c.cles, c.conforme !== false) : null
  const retard = limite && !c.rendu ? moisDeRetard(limite, aujourdhui) : 0
  const plus = majoration(c.loyerHc, retard)

  async function enregistrer(suivant: Conge) {
    setC(suivant)
    setEtat('Enregistrement…')
    try {
      // On repart de la fiche à jour : la lettre de congé s'enregistre à part.
      const actuel = ctx.moi.situation?.conge ?? {}
      const { cles, conforme, depot, loyerHc, rendu, sortie: s } = suivant
      await majMembre(ctx.donnees.foyer.id, ctx.user.id, {
        situation: { ...ctx.moi.situation, conge: { ...actuel, cles, conforme, depot, loyerHc, rendu, sortie: s } },
      })
      await ctx.recharger()
      setEtat(null)
    } catch (e) {
      setEtat((e as Error).message)
    }
  }
  const maj = (p: Partial<Conge>) => setC((x) => ({ ...x, ...p }))

  return (
    <>
      <Titre droite={<span className="text-xs text-muted">{faits}/{AVANT_SORTIE.length}</span>}>Rendre mon logement</Titre>
      <Card className="!px-4 !py-2">
        {AVANT_SORTIE.map((x) => (
          <Case key={x.id} coche={sortie[x.id] === true} aide={x.aide} onChange={(v) => void enregistrer({ ...c, sortie: { ...sortie, [x.id]: v } })}>
            {x.label}
          </Case>
        ))}
      </Card>

      <Titre>Récupérer mon dépôt de garantie</Titre>
      <Card className="space-y-3 !p-4">
        <Champ label="Remise des clés" type="date" value={c.cles ?? ''} onChange={(e) => maj({ cles: e.target.value || undefined })} />
        <Choix
          label="L’état des lieux de sortie est"
          options={[
            { id: true, label: 'Conforme à l’entrée' },
            { id: false, label: 'Avec des différences' },
          ]}
          valeur={c.conforme ?? true}
          onChange={(v) => maj({ conforme: v ?? true })}
        />
        <div className="grid grid-cols-2 gap-3">
          <ChampNombre label="Dépôt versé" suffixe="€" valeur={c.depot} onChange={(v) => maj({ depot: v })} />
          <ChampNombre label="Loyer hors charges" suffixe="€" valeur={c.loyerHc} onChange={(v) => maj({ loyerHc: v })} />
        </div>
        {limite && (
          <p className={`rounded-xl p-3 text-sm ${retard > 0 ? 'bg-wrong-soft text-wrong' : 'bg-accent-soft text-accent'}`}>
            {c.rendu
              ? 'Dépôt revenu ✓'
              : retard > 0
                ? `Le bailleur devait le rendre au plus tard le ${dateLongue(limite)} : ${retard} mois de retard commencé${retard > 1 ? 's' : ''}${
                    plus ? `, il doit ${euros(plus)} de plus (10 % du loyer par mois commencé)` : ' : 10 % du loyer hors charges en plus par mois commencé'
                  }.`
                : `Le bailleur a jusqu’au ${dateLongue(limite)} pour le rendre${c.depot ? ` (${euros(c.depot)})` : ''}, moins les seules retenues justifiées (devis, factures).`}
          </p>
        )}
        {limite && <Case coche={!!c.rendu} onChange={(v) => void enregistrer({ ...c, rendu: v })}>Le dépôt est revenu</Case>}
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1 !min-h-11" onClick={() => void enregistrer(c)}>
            Enregistrer
          </Button>
          {retard > 0 && (
            <Button
              variant="ghost"
              className="flex-1 !min-h-11"
              onClick={() => {
                void copier(lettreDepot(ctx.moi, c, aujourdhui))
                setCopie(true)
                setTimeout(() => setCopie(false), 2000)
              }}
            >
              {copie ? 'Copié ✓' : 'Copier la mise en demeure'}
            </Button>
          )}
        </div>
        {etat && <p className="text-sm text-muted">{etat}</p>}
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
          <li>L’usure normale (peinture passée, parquet un peu terni) ne se retient pas.</li>
          <li>En immeuble, le bailleur peut garder au plus 20 % jusqu’à la régularisation annuelle des charges, justificatif à l’appui.</li>
          <li>Litige : la commission départementale de conciliation du Nord est gratuite, avant le tribunal.</li>
        </ul>
      </Card>
    </>
  )
}
