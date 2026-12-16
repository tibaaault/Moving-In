import { useState } from 'react'
import { Card } from '../../ui/components'
import { coutEntree, coutMensuel, coutTrajets, estElimine, loyerCC, loyerMaxRevenus } from '../calcul'
import { majMembre, majReglages } from '../db'
import { bilanAchats, cuisineAEquiper, resteHorsCuisine } from '../meubler'
import { BUDGET_IDEAL, BUDGET_MAX, STATUTS_ACTIFS } from '../regles'
import type { Reglages } from '../types'
import type { Ctx } from './contexte'
import { ChampNombre, euros, Titre } from './kit'

export function Budget({ ctx }: { ctx: Ctx }) {
  const { foyer, membres, annonces, achats } = ctx.donnees
  const meubles = bilanAchats(achats)
  const [r, setR] = useState<Reglages>(foyer.reglages)
  const [revenu, setRevenu] = useState<number | null>(ctx.moi.revenu)
  const [erreur, setErreur] = useState<string | null>(null)

  async function sauverReglages(patch: Partial<Reglages>) {
    setR({ ...r, ...patch })
    try {
      await majReglages(foyer.id, patch)
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  async function sauverRevenu() {
    if (revenu === ctx.moi.revenu) return
    try {
      await majMembre(foyer.id, ctx.user.id, { revenu })
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  const revenus = membres.map((m) => (m.user_id === ctx.user.id ? revenu : m.revenu))
  const tousRenseignes = revenus.every((x) => x != null && x > 0)
  const maxRevenus = tousRenseignes ? loyerMaxRevenus(revenus as number[]) : null
  // Revenus « stables » : ceux d'un CDI, que tous les propriétaires acceptent.
  const stables = membres.filter((m) => m.situation?.contrat === 'cdi')
  const revenusStables = stables.map((m) => (m.user_id === ctx.user.id ? revenu : m.revenu))
  const maxStable =
    stables.length && stables.length < membres.length && revenusStables.every((x) => x != null && x > 0)
      ? loyerMaxRevenus(revenusStables as number[])
      : null
  const ideal = r.budgetIdeal ?? BUDGET_IDEAL
  const max = r.budgetMax ?? BUDGET_MAX
  const actives = annonces.filter((a) => STATUTS_ACTIFS.includes(a.statut) && !estElimine(a, r) && loyerCC(a) != null)

  return (
    <div>
      {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}
      <Titre>Notre budget loyer (charges comprises)</Titre>
      <div className="grid grid-cols-2 gap-3">
        <ChampNombre label="Idéal" suffixe="€" valeur={ideal} onChange={(v) => setR({ ...r, budgetIdeal: v ?? undefined })} />
        <ChampNombre label="Maximum" suffixe="€" valeur={max} onChange={(v) => setR({ ...r, budgetMax: v ?? undefined })} />
      </div>
      <button
        className="mt-2 text-sm text-accent"
        disabled={r.budgetIdeal === foyer.reglages.budgetIdeal && r.budgetMax === foyer.reglages.budgetMax}
        onClick={() => void sauverReglages({ budgetIdeal: r.budgetIdeal, budgetMax: r.budgetMax })}
      >
        Enregistrer le budget
      </button>

      <Titre>Nos revenus</Titre>
      <Card className="space-y-3 !p-4">
        <ChampNombre
          label="Mon salaire net mensuel"
          suffixe="€"
          aide={`Facultatif. Visible par ${membres.filter((m) => m.user_id !== ctx.user.id).map((m) => m.prenom).join(', ') || 'l’autre membre'} uniquement.`}
          valeur={revenu}
          onChange={setRevenu}
        />
        <button className="text-sm text-accent" onClick={() => void sauverRevenu()} disabled={revenu === ctx.moi.revenu}>
          Enregistrer
        </button>
        {membres
          .filter((m) => m.user_id !== ctx.user.id)
          .map((m) => (
            <div key={m.user_id} className="flex justify-between text-sm">
              <span className="text-muted">{m.prenom}</span>
              <span>{m.revenu ? euros(m.revenu) : 'non renseigné'}</span>
            </div>
          ))}
        {maxRevenus != null && (
          <p className="rounded-xl bg-accent-soft p-3 text-sm text-accent">
            Avec la règle du tiers que suivent la plupart des agences, votre loyer peut aller jusqu’à{' '}
            <strong>{euros(maxRevenus)}</strong> charges comprises.
            {maxRevenus < max && ' C’est moins que votre maximum : certains dossiers risquent d’être refusés sans garant ou Visale.'}
          </p>
        )}
        {maxStable != null && maxStable !== maxRevenus && (
          <p className="rounded-xl border border-line p-3 text-sm">
            Certains propriétaires, surtout avec une assurance loyers impayés, ne comptent que les revenus en
            CDI ({stables.map((m) => m.prenom).join(', ')}) : le loyer accepté serait alors de{' '}
            <strong>{euros(maxStable)}</strong>.{' '}
            {maxStable < max
              ? 'Pour ne pas perdre ces annonces-là, la garantie Visale (onglet « Préparer › Aides ») fait la différence.'
              : 'Cela reste dans votre budget.'}
          </p>
        )}
      </Card>

      <Titre>Déménagement</Titre>
      <div>
        <ChampNombre
          label="Coût du déménagement (camion, cartons…)"
          suffixe="€"
          valeur={r.demenagement ?? 300}
          onChange={(v) => setR({ ...r, demenagement: v ?? undefined })}
        />
        <button className="mt-2 text-sm text-accent" onClick={() => void sauverReglages({ demenagement: r.demenagement })}>
          Enregistrer
        </button>
      </div>

      <Titre>Meubler</Titre>
      <Card className="!p-4 text-sm">
        {achats.length ? (
          <>
            <div className="flex justify-between">
              <span className="text-muted">Reste à acheter (estimé)</span>
              <span className="font-semibold tabular-nums">{euros(meubles.reste)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted">Déjà dépensé</span>
              <span className="tabular-nums">{euros(meubles.depense)}</span>
            </div>
          </>
        ) : (
          <p className="text-muted">
            Le logement sera vide : la liste « Préparer › Meubler » estime ce qu’il faudra acheter, pièce par pièce.
          </p>
        )}
      </Card>

      {actives.length > 0 && (
        <>
          <Titre>Par annonce</Titre>
          <div className="space-y-3">
            {actives.map((a) => {
              const mensuel = coutMensuel(a)!
              const entree = coutEntree(a, r.demenagement ?? 300, cuisineAEquiper(a, achats))
              // Le reste de la liste, sans les appareils de cuisine déjà comptés (ou inutiles) ici.
              const resteMeubles = resteHorsCuisine(achats)
              const carburant = coutTrajets(a, membres)
              return (
                <Card key={a.id} className="!p-4">
                  <div className="font-semibold">{a.titre || 'Sans titre'}</div>
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-muted">Par mois</span>
                    <span className="font-semibold tabular-nums">{euros(mensuel)}</span>
                  </div>
                  {carburant && (
                    <div className="mt-1 flex justify-between text-sm">
                      <span className="text-muted">Avec le carburant pour le travail</span>
                      <span className="tabular-nums">{euros(mensuel + carburant.total)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-muted">À l’entrée{entree.cuisine > 0 ? ', cuisine à équiper comprise' : ''}</span>
                    <span className="font-semibold tabular-nums">{euros(entree.total)}</span>
                  </div>
                  {resteMeubles > 0 && (
                    <div className="mt-1 flex justify-between text-sm">
                      <span className="text-muted">Entrée + meubles restants</span>
                      <span className="tabular-nums">{euros(entree.total + resteMeubles)}</span>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-muted">
            Par mois : loyer, charges, énergie estimée selon le DPE et assurance habitation. Le carburant compte
            l’aller-retour de chacun jusqu’au travail, 19 jours par mois. À l’entrée : dépôt, honoraires, premier loyer,
            déménagement, et frigo, plaques et four quand la cuisine est nue (sauf ce que la liste « Meubler » marque comme
            déjà là ou acheté).
          </p>
        </>
      )}

      <Titre>Aides à vérifier</Titre>
      <Card className="space-y-2 !p-4 text-sm">
        <a className="block text-accent underline" target="_blank" rel="noreferrer" href="https://wwwd.caf.fr/wps/portal/caffr/aidesetdemarches/mesdemarches/faireunesimulation/lelogement">
          Simuler les APL sur caf.fr ↗
        </a>
        <a className="block text-accent underline" target="_blank" rel="noreferrer" href="https://www.visale.fr/">
          Visale : garantie gratuite d’Action Logement ↗
        </a>
        <a className="block text-accent underline" target="_blank" rel="noreferrer" href="https://www.actionlogement.fr/l-avance-loca-pass">
          Avance Loca-Pass : le dépôt de garantie avancé sans intérêt ↗
        </a>
      </Card>
    </div>
  )
}
