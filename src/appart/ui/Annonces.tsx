import { lazy, Suspense, useMemo, useState } from 'react'
import { Button } from '../../ui/components'
import { alertes, aRelancer, disponibilite, estElimine, loyerCC, loyerTotal, score, trajetsMembres } from '../calcul'
import { STATUTS, STATUTS_ACTIFS } from '../regles'
import { signauxMefiance } from '../mefiance'
import type { Annonce } from '../types'
import type { Ctx } from './contexte'
import { euros, PastilleScore } from './kit'
import { Vignette } from './Photos'
import { OuOnEnEst } from './Etapes'
import { journees } from '../visites'
import { aujourdhui } from '../etapes'
import type { Section } from '../etapes'

const Carte = lazy(() => import('./Carte'))

type Filtre = 'actives' | 'ecartees' | 'toutes'
type Tri = 'score' | 'recent' | 'prix'

export function Annonces({
  ctx,
  onOuvrir,
  onNouvelle,
  onAller,
  onNous,
}: {
  ctx: Ctx
  onOuvrir: (a: Annonce) => void
  onNouvelle: () => void
  onAller: (s: Section) => void
  onNous: () => void
}) {
  const { annonces, avis, membres, foyer } = ctx.donnees
  const [filtre, setFiltre] = useState<Filtre>('actives')
  const [tri, setTri] = useState<Tri>('score')
  const [vue, setVue] = useState<'liste' | 'carte'>('liste')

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
      if (tri === 'prix') return (loyerTotal(x.a) ?? 1e9) - (loyerTotal(y.a) ?? 1e9)
      // Les éliminées passent après, puis le meilleur score d'abord.
      if (x.elimine !== y.elimine) return x.elimine ? 1 : -1
      return (y.s.total ?? -1) - (x.s.total ?? -1)
    })
  }, [annonces, avis, membres, foyer.reglages, filtre, tri])

  const nouvelles = annonces.filter((a) => ctx.estNouvelle(a)).length
  const relances = annonces.filter((a) => aRelancer(a)).length

  const visites = journees(annonces, aujourdhui())

  return (
    <div>
      <Button className="w-full" onClick={onNouvelle}>+ Ajouter une annonce</Button>

      {(nouvelles > 0 || relances > 0) && (
        <p className="mt-4 text-sm text-muted">
          {[
            nouvelles > 0 && `${nouvelles} nouvelle${nouvelles > 1 ? 's' : ''} annonce${nouvelles > 1 ? 's' : ''} de ${membres.find((m) => m.user_id !== ctx.user.id)?.prenom ?? 'l’autre'}`,
            relances > 0 && `${relances} à relancer`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}

      {visites.length > 0 && (
        <div className="mt-4 rounded-2xl border border-accent/40 bg-accent-soft p-4">
          <div className="text-sm font-semibold text-accent">Prochaines visites</div>
          {visites.map((j) => (
            <div key={j.jour} className="mt-2">
              <div className="flex items-baseline justify-between gap-2 text-xs font-medium uppercase tracking-wide text-muted">
                <span>{new Date(`${j.jour}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
                {j.lien && (
                  <a href={j.lien} target="_blank" rel="noreferrer" className="normal-case tracking-normal text-accent underline underline-offset-2">
                    Itinéraire de la journée ↗
                  </a>
                )}
              </div>
              <ul className="mt-0.5 space-y-0.5 text-sm">
                {j.visites.map((a) => {
                  const avant = j.enchainements.find((e) => e.vers.id === a.id)
                  return (
                    <li key={a.id}>
                      {avant && avant.marge < 10 && (
                        <div className={`text-xs ${avant.marge < 0 ? 'text-wrong' : 'text-muted'}`}>
                          {avant.marge < 0 ? '⚠️ Trop serré' : '⏱ Juste'} : ≈ {avant.route} min de route après une visite de 30 min
                        </div>
                      )}
                      <button className="text-left underline-offset-2 hover:underline" onClick={() => onOuvrir(a)}>
                        <span className="tabular-nums">{a.visite_le!.slice(11, 16).replace(':', ' h ')}</span>
                        {' — '}
                        {a.titre || 'Sans titre'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <OuOnEnEst ctx={ctx} onAller={onAller} onOuvrir={onOuvrir} onNous={onNous} />

      {annonces.length === 0 && (
        <section className="mt-4 rounded-2xl border border-dashed border-line p-4 text-sm" aria-label="Pour commencer">
          <h2 className="font-semibold">Pour commencer</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted">
            <li>Ouvrez une recherche déjà filtrée (non meublé, budget, vos communes) et enregistrez-la en alerte.</li>
            <li>Copiez le texte d’une annonce qui vous plaît, avec son lien.</li>
            <li>
              « + Ajouter une annonce », puis « Coller » : la fiche se remplit seule. Sur Android, avec l’application
              installée, le bouton « Partager » de Leboncoin fait tout.
            </li>
          </ol>
          <button
            className="mt-3 w-full rounded-xl border border-accent px-3 py-2.5 font-medium text-accent active:opacity-70"
            onClick={() => onAller('chercher')}
          >
            Nos recherches déjà filtrées ›
          </button>
        </section>
      )}

      <div className={`mt-4 flex flex-wrap items-center gap-2 text-sm ${annonces.length === 0 ? 'hidden' : ''}`}>
        {(['actives', 'ecartees', 'toutes'] as Filtre[]).map((f) => (
          <button
            key={f}
            onClick={() => setFiltre(f)}
            className={`rounded-full border px-3 py-1.5 ${filtre === f ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}
          >
            {{ actives: 'En cours', ecartees: 'Écartées', toutes: 'Toutes' }[f]}
          </button>
        ))}
        <div className="ml-auto flex overflow-hidden rounded-lg border border-line">
          {(['liste', 'carte'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVue(v)}
              className={`px-3 py-1.5 ${vue === v ? 'bg-accent-soft font-medium text-accent' : 'text-muted'}`}
            >
              {v === 'liste' ? 'Liste' : 'Carte'}
            </button>
          ))}
        </div>
        <select
          value={tri}
          onChange={(e) => setTri(e.target.value as Tri)}
          className={`rounded-lg border border-line bg-surface px-2 py-1.5 text-muted ${vue === 'carte' ? 'hidden' : ''}`}
          aria-label="Trier"
        >
          <option value="score">Meilleur score</option>
          <option value="recent">Plus récentes</option>
          <option value="prix">Moins chères</option>
        </select>
      </div>

      {vue === 'carte' && annonces.length > 0 && (
        <div className="mt-3">
          <Suspense fallback={<div className="h-[62dvh] rounded-2xl border border-line" />}>
            <Carte
              annonces={lignes.map((l) => l.a)}
              avis={avis}
              membres={membres}
              reglages={foyer.reglages}
              onOuvrir={onOuvrir}
            />
          </Suspense>
          <p className="mt-2 text-xs text-muted">
            Chiffre = score. Cercles bleus : vos secteurs ; pointillés : secteurs suggérés.
            {annonces.some((a) => a.lat == null) && ' Les annonces sans adresse localisée n’apparaissent pas.'}
          </p>
        </div>
      )}

      {vue === 'liste' && lignes.length === 0 && annonces.length > 0 && (
        <p className="mt-10 text-center text-sm leading-relaxed text-muted">Rien dans cette liste.</p>
      )}

      <ul className={`mt-3 space-y-3 ${vue === 'carte' ? 'hidden' : ''}`}>
        {lignes.map(({ a, s, elimine }) => {
          const statut = STATUTS.find((x) => x.id === a.statut)
          const bloquants = alertes(a, foyer.reglages).filter((x) => x.niveau === 'bloquant')
          const arnaques = signauxMefiance(a).filter((x) => x.arnaque)
          const trajets = trajetsMembres(a, membres)
          return (
            <li key={a.id}>
              <button
                onClick={() => onOuvrir(a)}
                className={`w-full rounded-2xl border border-line p-4 text-left active:opacity-70 ${elimine ? 'border-dashed bg-paper' : 'bg-surface'}`}
              >
                <div className="flex items-start gap-3">
                  <Vignette chemin={a.photos?.[0]} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {ctx.estNouvelle(a) && (
                        <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-paper">Nouveau</span>
                      )}
                      <span className="truncate font-semibold">{a.titre || 'Sans titre'}</span>
                    </div>
                    <div className="mt-0.5 text-sm text-muted">
                      {euros(loyerCC(a))} CC
                      {a.surface ? ` · ${a.surface} m²` : ''}
                      {a.balcon ? ' · balcon' : ''}
                      {a.parking && a.parking !== 'aucun' ? ` · ${a.parking === 'a_cote' ? 'box à côté' : 'parking'}${a.parking_prix ? ` +${euros(a.parking_prix)}` : ''}` : ''}
                    </div>
                  </div>
                  <PastilleScore score={s.total} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>{statut?.icon} {statut?.label}</span>
                  {aRelancer(a) && <span className="font-medium text-accent">⏰ À relancer</span>}
                  {a.disponible_le && (
                    <span className={disponibilite(a, foyer.reglages)?.niveau === 'ok' ? 'text-accent' : ''}>
                      📆 libre le {new Date(`${a.disponible_le.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                    </span>
                  )}
                  {a.created_by && a.created_by !== ctx.user.id && (
                    <span>par {membres.find((m) => m.user_id === a.created_by)?.prenom ?? 'l’autre'}</span>
                  )}
                  {trajets.map(({ membre, trajet }) => (
                    <span key={membre.user_id}>🚗 {membre.prenom} {trajet.voiture} min</span>
                  ))}
                </div>
                {arnaques.length > 0 && (
                  <div className="mt-2 text-xs font-semibold text-wrong">🚩 Arnaque probable : {arnaques.map((x) => x.court).join(', ')}</div>
                )}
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
