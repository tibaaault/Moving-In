// La boussole du téléphone, pour noter vers où donnent les fenêtres pendant la visite.

import { useEffect, useRef, useState } from 'react'
import { nomCap } from '../soleil'

type EvenementBoussole = DeviceOrientationEvent & { webkitCompassHeading?: number }

/** Le cap (en degrés depuis le nord) vers lequel pointe le haut du téléphone tenu à plat. */
function capDe(e: EvenementBoussole): number | null {
  // iPhone : le cap est donné directement.
  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) return e.webkitCompassHeading
  // Android : alpha, compté dans l'autre sens, par rapport au nord quand l'événement est « absolu ».
  if (e.absolute && e.alpha != null) return (360 - e.alpha) % 360
  return null
}

/**
 * Un bouton qui lit la boussole : on pose le téléphone à plat, le haut tourné
 * vers la fenêtre, et on valide la direction affichée.
 */
export function BoutonBoussole({ onCap }: { onCap: (deg: number) => void }) {
  const [etat, setEtat] = useState<'repos' | 'ecoute' | 'indisponible'>('repos')
  const [cap, setCap] = useState<number | null>(null)
  const recu = useRef(false)

  useEffect(() => {
    if (etat !== 'ecoute') return
    recu.current = false
    const ecouter = (e: Event) => {
      const c = capDe(e as EvenementBoussole)
      if (c == null) return
      recu.current = true
      // L'écran tourné (paysage) décale le haut du téléphone.
      const angle = typeof screen !== 'undefined' ? (screen.orientation?.angle ?? 0) : 0
      setCap((((c + angle) % 360) + 360) % 360)
    }
    window.addEventListener('deviceorientationabsolute', ecouter)
    window.addEventListener('deviceorientation', ecouter)
    // Sans réponse du capteur en 3 secondes : pas de boussole (ordinateur, navigateur qui la refuse).
    const delai = window.setTimeout(() => {
      if (!recu.current) setEtat('indisponible')
    }, 3000)
    return () => {
      window.removeEventListener('deviceorientationabsolute', ecouter)
      window.removeEventListener('deviceorientation', ecouter)
      window.clearTimeout(delai)
    }
  }, [etat])

  async function demarrer() {
    setCap(null)
    // Sur iPhone, l'accès au capteur se demande à chaque fois, après un geste.
    const D = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent
    // Chrome la propose aussi : quelle que soit la réponse, on écoute, et sans mesure en 3 secondes on le dit.
    if (typeof D?.requestPermission === 'function') await D.requestPermission().catch(() => 'denied')
    setEtat('ecoute')
  }

  if (etat === 'ecoute')
    return (
      <div className="rounded-xl border border-accent bg-accent-soft/40 p-3 text-sm">
        <p className="text-xs text-muted">
          Téléphone à plat, le haut tourné vers la fenêtre, loin des radiateurs et du frigo (le métal fausse l’aiguille).
        </p>
        <p className="mt-2 text-center text-lg font-semibold">
          {cap == null ? (
            '…'
          ) : (
            <>
              {nomCap(cap).label.charAt(0).toUpperCase() + nomCap(cap).label.slice(1)} · <span className="tabular-nums">{Math.round(cap)}°</span>
            </>
          )}
        </p>
        <div className="mt-2 flex gap-2">
          <button
            className="flex-1 rounded-lg bg-accent px-3 py-2 font-medium text-white disabled:opacity-50"
            disabled={cap == null}
            onClick={() => {
              if (cap == null) return
              onCap(Math.round(cap))
              setEtat('repos')
            }}
          >
            Noter cette direction
          </button>
          <button className="rounded-lg border border-line px-3 py-2" onClick={() => setEtat('repos')}>
            Annuler
          </button>
        </div>
      </div>
    )

  return (
    <div>
      <button className="text-sm font-medium text-accent" onClick={() => void demarrer()}>
        🧭 Avec la boussole du téléphone
      </button>
      {etat === 'indisponible' && (
        <p className="mt-1 text-xs text-muted">
          Pas de boussole ici (ordinateur, ou accès refusé) : notez la direction à la main, ou utilisez l’application Boussole.
        </p>
      )}
    </div>
  )
}
