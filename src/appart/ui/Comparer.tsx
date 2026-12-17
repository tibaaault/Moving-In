import { useState } from 'react'
import { coutEntree, coutMensuel, coutTrajets, estElimine, loyerTotal, score, trajetsMembres } from '../calcul'
import { cuisineAEquiper } from '../meubler'
import { CRITERES, CUISINES, PARKINGS, STATUTS, STATUTS_ACTIFS } from '../regles'
import type { Annonce } from '../types'
import type { Ctx } from './contexte'
import { euros, PastilleScore } from './kit'
import { Vignette } from './Photos'
import { ApercuPlan } from './ApercuPlan'
import { liste, pointsAVerifier, surface as surfacePlan } from '../plan'

interface LigneTableau {
  label: string
  valeur: (a: Annonce) => string
  /** Pour surligner la meilleure valeur : plus petit ou plus grand gagne. */
  nombre?: (a: Annonce) => number | null
  meilleur?: 'min' | 'max'
}

export function Comparer({ ctx, onOuvrir }: { ctx: Ctx; onOuvrir: (a: Annonce) => void }) {
  const { annonces, avis, membres, foyer } = ctx.donnees
  const [inclureEliminees, setInclure] = useState(false)

  const candidates = annonces
    .filter((a) => STATUTS_ACTIFS.includes(a.statut))
    .filter((a) => inclureEliminees || !estElimine(a, foyer.reglages))
    .map((a) => ({ a, s: score(a, avis.filter((v) => v.annonce_id === a.id), membres, foyer.reglages) }))
    .sort((x, y) => (y.s.total ?? -1) - (x.s.total ?? -1))

  const scores = new Map(candidates.map(({ a, s }) => [a.id, s]))
  // Avec l'équipement de la cuisine quand elle est nue.
  const entree = (a: Annonce) => coutEntree(a, foyer.reglages.demenagement ?? 300, cuisineAEquiper(a, ctx.donnees.achats)).total

  function moyenneAvis(a: Annonce, userId: string): number | null {
    const v = avis.find((x) => x.annonce_id === a.id && x.user_id === userId)
    const notes = v ? CRITERES.map((c) => v.notes[c.id]).filter(Boolean) : []
    return notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null
  }

  // Ce qui sort chaque mois, carburant pour aller travailler compris.
  const avecTrajets = (a: Annonce) => {
    const m = coutMensuel(a)
    const t = coutTrajets(a, membres)
    return m == null || !t ? null : m + t.total
  }

  const lignes: LigneTableau[] = [
    { label: 'Loyer CC', valeur: (a) => `${euros(loyerTotal(a))}${a.parking_prix ? ' avec parking' : ''}`, nombre: loyerTotal, meilleur: 'min' },
    { label: 'Coût réel / mois', valeur: (a) => euros(coutMensuel(a)), nombre: coutMensuel, meilleur: 'min' },
    {
      label: '+ carburant',
      valeur: (a) => euros(avecTrajets(a)),
      nombre: avecTrajets,
      meilleur: 'min',
    },
    { label: 'Surface', valeur: (a) => (a.surface ? `${a.surface} m²` : '—'), nombre: (a) => a.surface, meilleur: 'max' },
    {
      label: '€/m² HC',
      valeur: (a) => (a.surface && a.loyer_hc ? (a.loyer_hc / a.surface).toFixed(1).replace('.', ',') : '—'),
      nombre: (a) => (a.surface && a.loyer_hc ? a.loyer_hc / a.surface : null),
      meilleur: 'min',
    },
    { label: 'Pièces', valeur: (a) => a.pieces?.toString() ?? '—' },
    { label: 'Balcon', valeur: (a) => (a.balcon == null ? '—' : a.balcon ? '✓' : '✗') },
    { label: 'Parking', valeur: (a) => `${PARKINGS.find((p) => p.id === a.parking)?.label ?? '—'}${a.parking_prix ? ` (+${euros(a.parking_prix)})` : ''}` },
    { label: 'Se garer rue', valeur: (a) => a.stationnement ?? '—' },
    { label: 'DPE', valeur: (a) => a.dpe ?? '—' },
    { label: 'Étage', valeur: (a) => (a.etage ? `${a.etage}${a.ascenseur === true ? ' (asc.)' : a.ascenseur === false ? ' sans asc.' : ''}` : '—') },
    { label: 'Cuisine', valeur: (a) => CUISINES.find((c) => c.id === a.cuisine)?.court ?? '—' },
    ...membres.filter((m) => m.travail).map<LigneTableau>((m) => ({
      label: `🚗 ${m.prenom}`,
      valeur: (a) => {
        const t = trajetsMembres(a, [m])[0]
        return t ? `${t.trajet.voiture} min` : '—'
      },
      nombre: (a) => trajetsMembres(a, [m])[0]?.trajet.voiture ?? null,
      meilleur: 'min',
    })),
    ...membres.map<LigneTableau>((m) => ({
      label: `★ ${m.prenom}`,
      valeur: (a) => {
        const n = moyenneAvis(a, m.user_id)
        return n == null ? '—' : n.toFixed(1).replace('.', ',')
      },
      nombre: (a) => moyenneAvis(a, m.user_id),
      meilleur: 'max',
    })),
    {
      label: 'Pour entrer',
      valeur: (a) => euros(entree(a)),
      nombre: entree,
      meilleur: 'min',
    },
    { label: 'Statut', valeur: (a) => STATUTS.find((s) => s.id === a.statut)?.label ?? '' },
  ]

  if (!candidates.length)
    return (
      <p className="mt-10 text-center text-sm leading-relaxed text-muted">
        Ajoutez des annonces pour les comparer côte à côte. Les annonces écartées ou éliminatoires
        (meublé, sans parking, sans chambre, hors budget) n’apparaissent pas ici.
      </p>
    )

  return (
    <div>
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={inclureEliminees} onChange={(e) => setInclure(e.target.checked)} />
        Inclure les annonces avec un critère éliminatoire
      </label>
      <div className="-mx-5 mt-3 overflow-x-auto px-5">
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-[1] bg-paper">
                <span className="sr-only">Critère</span>
              </th>
              {candidates.map(({ a, s }) => (
                <th key={a.id} className="min-w-32 border-b border-line px-2 pb-2 text-left align-bottom font-normal">
                  <button onClick={() => onOuvrir(a)} className="text-left">
                    <Vignette chemin={a.photos?.[0]} className="mb-2 h-20 w-full" />
                    <PastilleScore score={s.total} />
                    <div className="mt-1 line-clamp-2 font-semibold">{a.titre || 'Sans titre'}</div>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => {
              const valeurs = candidates.map(({ a }) => l.nombre?.(a) ?? null).filter((v): v is number => v != null)
              const cible = l.meilleur && valeurs.length > 1 ? (l.meilleur === 'min' ? Math.min(...valeurs) : Math.max(...valeurs)) : null
              return (
                <tr key={l.label}>
                  <th className="sticky left-0 z-[1] border-b border-line bg-paper py-2 pr-3 text-left font-normal whitespace-nowrap text-muted">
                    {l.label}
                  </th>
                  {candidates.map(({ a }) => {
                    const top = cible != null && l.nombre?.(a) === cible
                    return (
                      <td key={a.id} className={`border-b border-line px-2 py-2 tabular-nums ${top ? 'font-semibold text-accent' : ''}`}>
                        {l.valeur(a)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
            {candidates.some(({ a }) => liste(a.plan?.pieces).length > 0) && (
              <tr>
                <th className="sticky left-0 z-[1] border-b border-line bg-paper py-2 pr-3 text-left align-top font-normal text-muted">Notre plan</th>
                {candidates.map(({ a }) => (
                  <td key={a.id} className="border-b border-line px-2 py-2 align-top">
                    {liste(a.plan?.pieces).length ? (
                      <button onClick={() => onOuvrir(a)} className="block w-full" aria-label={`Plan : ${a.titre || 'sans titre'}`}>
                        <ApercuPlan plan={a.plan!} className="h-24" />
                        <span className="mt-1 block text-xs text-muted">
                          {surfacePlan(a.plan!)} m² · {liste(a.plan?.meubles).length} meubles
                        </span>
                        {liste(a.plan?.meubles).length > 0 &&
                          (() => {
                            const n = pointsAVerifier(a)
                            return n ? (
                              <span className="block text-xs text-wrong">⚠️ {n} point{n > 1 ? 's' : ''} à vérifier</span>
                            ) : (
                              <span className="block text-xs text-accent">✓ Tout tient</span>
                            )
                          })()}
                      </button>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                ))}
              </tr>
            )}
            <tr>
              <th className="sticky left-0 bg-paper py-2 pr-3 text-left font-normal text-muted">Score détaillé</th>
              {candidates.map(({ a }) => {
                const s = scores.get(a.id)!
                return (
                  <td key={a.id} className="px-2 py-2 text-xs text-muted">
                    prix {s.prix ?? '—'} · trajet {s.trajet ?? '—'}
                    <br />avis {s.avis ?? '—'} · atouts {s.atouts}
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">En vert : la meilleure valeur de la ligne.</p>
    </div>
  )
}
