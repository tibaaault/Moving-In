// Petits éléments d'interface propres à l'outil appart. Les boutons, cartes
// et écrans viennent de Lang (src/ui/components.tsx) : même allure partout.

import type { InputHTMLAttributes, ReactNode } from 'react'
import type { Alerte } from '../calcul'

/**
 * Copie un texte. Repli pour les navigateurs qui refusent l'accès au
 * presse-papiers (anciens Safari, pages non sécurisées).
 */
export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte)
    return true
  } catch {
    const zone = document.createElement('textarea')
    zone.value = texte
    zone.setAttribute('readonly', '')
    zone.style.position = 'fixed'
    zone.style.opacity = '0'
    document.body.appendChild(zone)
    zone.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    zone.remove()
    return ok
  }
}

export function euros(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${Math.round(n).toLocaleString('fr-FR')} €`
}

export function Champ({
  label,
  aide,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; aide?: string }) {
  return (
    <label className="block">
      <span className="text-sm text-muted">{label}</span>
      <input
        className="mt-1 block min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus:border-accent"
        {...props}
      />
      {aide && <span className="mt-1 block text-xs text-muted">{aide}</span>}
    </label>
  )
}

/** Champ numérique : vide = inconnu (null), pas zéro. */
export function ChampNombre({
  label,
  valeur,
  onChange,
  aide,
  suffixe,
}: {
  label: string
  valeur: number | null | undefined
  onChange: (v: number | null) => void
  aide?: string
  suffixe?: string
}) {
  return (
    <Champ
      label={suffixe ? `${label} (${suffixe})` : label}
      aide={aide}
      inputMode="decimal"
      value={valeur ?? ''}
      onChange={(e) => {
        const s = e.target.value.replace(',', '.').replace(/\s/g, '')
        if (s === '') return onChange(null)
        const n = Number(s)
        if (Number.isFinite(n)) onChange(n)
      }}
    />
  )
}

export function Zone({
  label,
  valeur,
  onChange,
  lignes = 4,
  placeholder,
}: {
  label: string
  valeur: string
  onChange: (v: string) => void
  lignes?: number
  placeholder?: string
}) {
  return (
    <label className="block">
      <span className="text-sm text-muted">{label}</span>
      <textarea
        rows={lignes}
        placeholder={placeholder}
        className="mt-1 block w-full rounded-xl border border-line bg-surface p-3 text-base text-ink outline-none focus:border-accent"
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

/** Choix parmi quelques options, en pastilles. Retoucher l'option choisie la retire. */
export function Choix<T extends string | boolean>({
  label,
  options,
  valeur,
  onChange,
}: {
  label: string
  options: { id: T; label: string }[]
  valeur: T | null | undefined
  onChange: (v: T | null) => void
}) {
  return (
    <div>
      <span className="text-sm text-muted">{label}</span>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => {
          const actif = o.id === valeur
          return (
            <button
              type="button"
              key={String(o.id)}
              onClick={() => onChange(actif ? null : o.id)}
              className={`min-h-10 rounded-full border px-3 text-sm ${
                actif ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-ink'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Etoiles({
  valeur,
  onChange,
}: {
  valeur: number | undefined
  onChange: (v: number) => void
}) {
  return (
    <div className="flex gap-1" role="radiogroup">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valeur === n}
          aria-label={`${n} sur 5`}
          onClick={() => onChange(n)}
          className={`h-9 w-9 rounded-lg text-xl leading-none ${
            valeur && n <= valeur ? 'text-amber-500' : 'text-line'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  )
}

export function Case({
  coche,
  onChange,
  children,
  aide,
}: {
  coche: boolean
  onChange: (v: boolean) => void
  children: ReactNode
  aide?: ReactNode
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
      <input
        type="checkbox"
        checked={coche}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
      />
      <span className="text-sm leading-snug">
        <span className={coche ? 'text-muted line-through' : ''}>{children}</span>
        {aide && <span className="mt-0.5 block text-xs text-muted">{aide}</span>}
      </span>
    </label>
  )
}

export function Titre({ children, droite }: { children: ReactNode; droite?: ReactNode }) {
  return (
    <div className="mt-6 mb-2 flex items-baseline justify-between">
      <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">{children}</h2>
      {droite}
    </div>
  )
}

export function PastilleScore({ score }: { score: number | null }) {
  if (score == null)
    return <span className="rounded-lg bg-line px-2 py-1 text-sm text-muted tabular-nums">—</span>
  const couleur =
    score >= 70 ? 'bg-accent-soft text-accent' : score >= 45 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-wrong-soft text-wrong'
  return (
    <span className={`rounded-lg px-2 py-1 text-sm font-semibold tabular-nums ${couleur}`}>
      {score}
    </span>
  )
}

export function ListeAlertes({ alertes }: { alertes: Alerte[] }) {
  if (!alertes.length) return null
  return (
    <ul className="space-y-1">
      {alertes.map((a) => (
        <li
          key={a.texte}
          className={`text-sm ${
            a.niveau === 'bloquant'
              ? 'text-wrong'
              : a.niveau === 'attention'
                ? 'text-amber-700 dark:text-amber-400'
                : a.niveau === 'ok'
                  ? 'text-accent'
                  : 'text-muted'
          }`}
        >
          {{ bloquant: '⛔', attention: '⚠️', info: 'ℹ️', ok: '✅' }[a.niveau]} {a.texte}
        </li>
      ))}
    </ul>
  )
}

export type Onglet = 'annonces' | 'comparer' | 'budget' | 'preparer' | 'foyer'

const ONGLETS: { id: Onglet; icon: string; label: string }[] = [
  { id: 'annonces', icon: '🏠', label: 'Annonces' },
  { id: 'comparer', icon: '⚖️', label: 'Comparer' },
  { id: 'budget', icon: '💶', label: 'Budget' },
  { id: 'preparer', icon: '📋', label: 'Préparer' },
  { id: 'foyer', icon: '👫', label: 'Nous' },
]

export function Navigation({ actif, onGo }: { actif: Onglet; onGo: (o: Onglet) => void }) {
  return (
    <nav
      aria-label="Navigation"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            onClick={() => onGo(o.id)}
            aria-current={o.id === actif ? 'page' : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs active:opacity-70 ${
              o.id === actif ? 'font-semibold text-accent' : 'text-muted'
            }`}
          >
            <span aria-hidden className="text-xl leading-none">{o.icon}</span>
            {o.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
