import { useEffect, useMemo, useState } from 'react'
import { Card } from '../../ui/components'
import { bruits, chercherQuartier, minutesAPied, quartierGarde, type Proche, type Quartier } from '../quartier'
import type { Annonce } from '../types'
import { Titre } from './kit'

function distance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`
}

function Ligne({ icone, label, p }: { icone: string; label: string; p?: Proche }) {
  if (!p) return null
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="min-w-0">
        <span aria-hidden>{icone}</span> <span className="text-muted">{label}</span>{' '}
        <span>{p.nom}</span>
      </span>
      <span className="shrink-0 text-muted tabular-nums">
        {distance(p.m)} · {minutesAPied(p.m)} min
      </span>
    </div>
  )
}

function Bruits({ q }: { q: Quartier }) {
  const liste = bruits(q)
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="text-sm font-medium">Bruit</div>
      {liste.length === 0 ? (
        <p className="mt-1 text-sm text-muted">
          <span aria-hidden>🤫</span> Ni autoroute, ni voie ferrée, ni grande rue, ni bar tout près.
        </p>
      ) : (
        <ul className="mt-1 space-y-1.5">
          {liste.map((b) => (
            <li key={b.texte} className="text-sm">
              <span aria-hidden>{b.icone}</span> {b.texte}
              <div className="text-xs text-muted">{b.conseil}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Transports et commerces autour du logement, d'après OpenStreetMap. */
export function Autour({ annonce: a }: { annonce: Annonce }) {
  const cle = `${a.lat},${a.lon}`
  const garde = useMemo(() => (a.lat != null && a.lon != null ? quartierGarde(a.lat, a.lon) : null), [a.lat, a.lon])
  const [res, setRes] = useState<{ cle: string; q?: Quartier; erreur?: boolean } | null>(null)

  useEffect(() => {
    if (a.lat == null || a.lon == null || garde || !navigator.onLine) return
    let actif = true
    chercherQuartier(a.lat, a.lon).then(
      (q) => actif && setRes({ cle, q }),
      () => actif && setRes({ cle, erreur: true }),
    )
    return () => {
      actif = false
    }
  }, [a.lat, a.lon, garde, cle])

  const q = garde ?? (res?.cle === cle ? res.q : undefined) ?? null
  const etat = q ? null : res?.cle === cle && res.erreur ? 'erreur' : navigator.onLine ? 'attente' : null

  if (a.lat == null || a.lon == null) return null

  const rien = q && !q.metro && !q.tram && !q.train && !q.velo && !q.supermarche && !q.boulangerie && !q.pharmacie && !q.parc && !q.bus

  return (
    <>
      <Titre>Autour</Titre>
      <Card className="!p-4">
        {etat === 'attente' && !q && <p className="text-sm text-muted">Recherche des transports, commerces et sources de bruit…</p>}
        {etat === 'erreur' && !q && (
          <p className="text-sm text-muted">Le service OpenStreetMap ne répond pas pour l’instant : réessayez plus tard.</p>
        )}
        {rien && <p className="text-sm text-muted">Rien trouvé à proximité : secteur résidentiel ou adresse approximative.</p>}
        {q && (
          <>
            <Ligne icone="🚇" label="Métro" p={q.metro} />
            <Ligne icone="🚊" label="Tram" p={q.tram} />
            <Ligne icone="🚆" label="Gare" p={q.train} />
            <Ligne icone="🚲" label="Vélos" p={q.velo} />
            {q.bus > 0 && (
              <div className="py-1 text-sm">
                <span aria-hidden>🚌</span> <span className="text-muted">Bus</span> {q.bus} arrêt{q.bus > 1 ? 's' : ''} à moins de 500 m
              </div>
            )}
            <Ligne icone="🛒" label="Courses" p={q.supermarche} />
            <Ligne icone="🥖" label="Boulangerie" p={q.boulangerie} />
            <Ligne icone="💊" label="Pharmacie" p={q.pharmacie} />
            <Ligne icone="🌳" label="Parc" p={q.parc} />
            <Bruits q={q} />
            <p className="mt-2 text-xs text-muted">
              D’après OpenStreetMap, à pied et à vol d’oiseau
              {a.adresse ? '' : ' ; sans rue précise, la distance est comptée depuis le centre de la commune'}.
            </p>
          </>
        )}
      </Card>
    </>
  )
}
