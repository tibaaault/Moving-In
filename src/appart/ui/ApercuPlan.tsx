// Le plan en petit, sans interaction : pour la fiche de l'annonce.

import { useMemo } from 'react'
import { boite, bornes, COULEURS_CATEGORIE, liste, modele, murs, TYPES_PIECE, type Plan } from '../plan'

export function ApercuPlan({ plan, className = 'h-44' }: { plan: Plan; className?: string }) {
  const lesMurs = useMemo(() => murs(plan), [plan])
  const b = bornes(plan)
  if (!b) return null
  const marge = 30
  const meubles = liste(plan.meubles)
    .slice()
    .sort((x, y) => Number(!modele(x.type).plat) - Number(!modele(y.type).plat))
  return (
    <svg
      viewBox={`${b.x1 - marge} ${b.y1 - marge} ${b.x2 - b.x1 + 2 * marge} ${b.y2 - b.y1 + 2 * marge}`}
      className={`w-full rounded-xl bg-[#fbfaf8] ${className}`}
      role="img"
      aria-label="Aperçu de notre plan"
    >
      {liste(plan.pieces).map((p) => (
        <rect key={p.id} x={p.x} y={p.y} width={p.l} height={p.p} fill={TYPES_PIECE[p.type]?.sol ?? '#eee'} />
      ))}
      {meubles.map((m) => {
        const x = boite(m)
        return (
          <rect
            key={m.id}
            x={x.x1}
            y={x.y1}
            width={x.x2 - x.x1}
            height={x.y2 - x.y1}
            rx={2}
            fill={m.couleur ?? COULEURS_CATEGORIE[modele(m.type).categorie]}
            fillOpacity={modele(m.type).plat ? 0.45 : 0.95}
            stroke="#6b665e"
            strokeWidth={1.5}
          />
        )
      })}
      {lesMurs
        .filter((w) => w.z1 === 0)
        .map((w, i) => {
          const [x1, y1, x2, y2] = w.o === 'h' ? [w.a, w.c, w.b, w.c] : [w.c, w.a, w.c, w.b]
          return w.z2 < 150 ? (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#7fb3cc" strokeWidth={8} />
          ) : (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3f3b36" strokeWidth={10} strokeLinecap="square" />
          )
        })}
    </svg>
  )
}
