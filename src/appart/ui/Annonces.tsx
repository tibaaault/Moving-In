import { useMemo, useState } from 'react'
import { Button } from '../../ui/components'
import { alertes, estElimine, loyerCC, score, trajetsMembres } from '../calcul'
import { STATUTS, STATUTS_ACTIFS } from '../regles'
import type { Annonce } from '../types'
import type { Ctx } from './contexte'
import { euros, PastilleScore } from './kit'

type Filtre = 'actives' | 'ecartees' | 'toutes'
type Tri = 'score' | 'recent' | 'prix'

export function Annonces({ ctx, onOuvrir, onNouvelle }: { ctx: Ctx; onOuvrir: (a: Annonce) => void; onNouvelle: () => void }) {
  const { annonces, avis, membres, foyer } = ctx.donnees
  const [filtre, setFiltre] = useState<Filtre>('actives')
  const [tri, setTri] = useState<Tri>('score')

  const lignes = useMemo(() => {
    const avecScore = annonces.map((a) => ({
      a,
      s: score(a, avis.filter((v) => v.annonce_id === a.id), membres, foyer.reglages),
      elimine: estElimine(a, foyer.reglages),
    }))
    const filtrees = avecScore.filter(({ a }) =>
      filtre === 'toutes' ? true : filtre === 'actives' ? STATUTS_ACTIFS.includes(a.statut) : !STATUTS_ACTIFS.includes(a.statut),
    )
    return filtrees.sort((x, y) => {
      if (tri === 'recent') return y.a.created_at.localeCompare(x.a.created_at)
      if (tri === 'prix') return (loyerCC(x.a) ?? 1e9) - (loyerCC(y.a) ?? 1e9)
      // Les éliminées passent après, puis le meilleur score d'abord.
      if (x.elimine !== y.elimine) return x.elimine ? 1 : -1
      return (y.s.total ?? -1) - (x.s.total ?? -1)
    })
  }, [annonces, avis, membres, foyer.reglages, filtre, tri])

  const prochaines = annonces
    .filter((a) => a.statut === 'visite_prevue' && a.visite_le && a.visite_le >= new Date().toISOString().slice(0, 10))
    .sort((x, y) => x.visite_le!.localeCompare(y.visite_le!))

  return (
    <div>
      <Button className="w-full" onClick={onNouvelle}>+ Ajouter une annonce</Button>

      {prochaines.length > 0 && (
        <div className="mt-4 rounded-2xl border border-accent/40 bg-accent-soft p-4">
          <div className="text-sm font-semibold text-accent">Prochaines visites</div>
          <ul className="mt-1 space-y-1 text-sm">
            {prochaines.map((a) => (
              <li key={a.id}>
                <button className="text-left underline-offset-2 hover:underline" onClick={() => onOuvrir(a)}>
                  {new Date(a.visite_le!).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  {' — '}{a.titre || 'Sans titre'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        {(['actives', 'ecartees', 'toutes'] as Filtre[]).map((f) => (
          <button
            key={f}
            onClick={() => setFiltre(f)}
            className={`rounded-full border px-3 py-1.5 ${filtre === f ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}
          >
            {{ actives: 'En cours', ecartees: 'Écartées', toutes: 'Toutes' }[f]}
          </button>
        ))}
        <select
          value={tri}
          onChange={(e) => setTri(e.target.value as Tri)}
          className="ml-auto rounded-lg border border-line bg-surface px-2 py-1.5 text-muted"
          aria-label="Trier"
        >
          <option value="score">Meilleur score</option>
          <option value="recent">Plus récentes</option>
          <option value="prix">Moins chères</option>
        </select>
      </div>

      {lignes.length === 0 && (
        <p className="mt-10 text-center text-sm leading-relaxed text-muted">
          {annonces.length === 0
            ? 'Aucune annonce pour l’instant. Copiez le texte d’une annonce (Leboncoin, SeLoger, PAP…) et collez-le : la fiche se remplit toute seule.'
            : 'Rien dans cette liste.'}
        </p>
      )}

      <ul className="mt-3 space-y-3">
        {lignes.map(({ a, s, elimine }) => {
          const statut = STATUTS.find((x) => x.id === a.statut)
          const bloquants = alertes(a, foyer.reglages).filter((x) => x.niveau === 'bloquant')
          const trajets = trajetsMembres(a, membres)
          return (
            <li key={a.id}>
              <button
                onClick={() => onOuvrir(a)}
                className={`w-full rounded-2xl border border-line bg-surface p-4 text-left active:opacity-70 ${elimine ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{a.titre || 'Sans titre'}</div>
                    <div className="mt-0.5 text-sm text-muted">
                      {euros(loyerCC(a))} CC
                      {a.surface ? ` · ${a.surface} m²` : ''}
                      {a.balcon ? ' · balcon' : ''}
                      {a.parking && a.parking !== 'aucun' ? ' · parking' : ''}
                    </div>
                  </div>
                  <PastilleScore score={s.total} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>{statut?.icon} {statut?.label}</span>
                  {trajets.map(({ membre, trajet }) => (
                    <span key={membre.user_id}>🚗 {membre.prenom} {trajet.voiture} min</span>
                  ))}
                </div>
                {bloquants.length > 0 && (
                  <div className="mt-2 text-xs text-wrong">⛔ {bloquants.map((b) => b.texte).join(' · ')}</div>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
