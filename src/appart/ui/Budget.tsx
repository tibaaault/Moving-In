import { useState } from 'react'
import { Card } from '../../ui/components'
import { coutEntree, coutMensuel, estElimine, loyerCC, loyerMaxRevenus, partage } from '../calcul'
import { majMembre, majReglages } from '../db'
import { BUDGET_IDEAL, BUDGET_MAX, STATUTS_ACTIFS } from '../regles'
import type { Reglages, Repartition } from '../types'
import type { Ctx } from './contexte'
import { ChampNombre, Choix, euros, Titre } from './kit'

export function Budget({ ctx }: { ctx: Ctx }) {
  const { foyer, membres, annonces } = ctx.donnees
  const [r, setR] = useState<Reglages>(foyer.reglages)
  const [revenu, setRevenu] = useState<number | null>(ctx.moi.revenu)
  const [erreur, setErreur] = useState<string | null>(null)

  async function sauverReglages(patch: Partial<Reglages>) {
    const n = { ...r, ...patch }
    setR(n)
    try {
      await majReglages(foyer.id, n)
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
  const mode: Repartition = r.repartition ?? 'egal'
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
      </Card>

      <Titre>Qui paie quoi</Titre>
      <Choix
        label="Répartition du loyer"
        options={[
          { id: 'egal', label: 'Moitié-moitié' },
          { id: 'revenus', label: 'Au prorata des revenus' },
        ]}
        valeur={mode}
        onChange={(v) => void sauverReglages({ repartition: v ?? 'egal' })}
      />
      {mode === 'revenus' && !tousRenseignes && (
        <p className="mt-2 text-xs text-muted">Il faut les deux revenus pour un partage au prorata ; en attendant, c’est moitié-moitié.</p>
      )}
      <div className="mt-2">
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

      {actives.length > 0 && (
        <>
          <Titre>Par annonce</Titre>
          <div className="space-y-3">
            {actives.map((a) => {
              const mensuel = coutMensuel(a)!
              const parts = partage(mensuel, revenus, mode)
              const entree = coutEntree(a, r.demenagement ?? 300)
              const partsEntree = partage(entree.total, revenus, mode)
              return (
                <Card key={a.id} className="!p-4">
                  <div className="font-semibold">{a.titre || 'Sans titre'}</div>
                  <div className="mt-2 grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 text-sm">
                    <span className="text-muted" />
                    <span className="text-right text-muted">par mois</span>
                    <span className="text-right text-muted">à l’entrée</span>
                    <span>Total</span>
                    <span className="text-right font-semibold tabular-nums">{euros(mensuel)}</span>
                    <span className="text-right font-semibold tabular-nums">{euros(entree.total)}</span>
                    {membres.map((m, i) => (
                      <FragmentLigne key={m.user_id} prenom={m.prenom} mois={parts[i]} entree={partsEntree[i]} />
                    ))}
                  </div>
                </Card>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-muted">
            Par mois : loyer, charges, énergie estimée selon le DPE et assurance habitation.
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

function FragmentLigne({ prenom, mois, entree }: { prenom: string; mois: number; entree: number }) {
  return (
    <>
      <span className="text-muted">{prenom}</span>
      <span className="text-right tabular-nums">{euros(mois)}</span>
      <span className="text-right tabular-nums">{euros(entree)}</span>
    </>
  )
}
