import { useMemo, useState } from 'react'
import { fenetre } from '../calcul'
import { agendaEtapes, bilan, dateCourte, dateMoyenne, type Etape, type Section } from '../etapes'
import type { Annonce } from '../types'
import type { Ctx } from './contexte'

const MAX = 3

/** Un fichier .ics à ouvrir : le téléphone propose de l'ajouter à l'agenda. */
function telecharger(ics: string | null, nom: string) {
  if (!ics) return
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function dans(jours: number): string {
  if (jours === 0) return 'aujourd’hui'
  if (jours === 1) return 'demain'
  if (jours < 14) return `dans ${jours} jours`
  if (jours < 60) return `dans ${Math.round(jours / 7)} semaines`
  return `dans ${Math.round(jours / 30.4)} mois`
}

/** Carte du haut de l'écran Annonces : la date visée et les prochaines choses à faire. */
export function OuOnEnEst({
  ctx,
  onAller,
  onOuvrir,
  onNous,
}: {
  ctx: Ctx
  onAller: (s: Section) => void
  onOuvrir: (a: Annonce) => void
  onNous: () => void
}) {
  const { annonces, membres, foyer } = ctx.donnees
  const moi = ctx.user.id
  const b = useMemo(() => bilan(annonces, membres, foyer.reglages, undefined, moi), [annonces, membres, foyer.reglages, moi])
  const { du, au } = fenetre(foyer.reglages)
  const [tout, setTout] = useState(false)
  if (b.phase === 'installes' && b.etapes.length === 0) return null

  const visibles = tout ? b.etapes : b.etapes.slice(0, MAX)
  const reste = b.etapes.length - visibles.length
  const retenue = b.entree.annonce

  function aller(e: Etape) {
    const a = e.annonceId && annonces.find((x) => x.id === e.annonceId)
    if (a) onOuvrir(a)
    else if (e.nous) onNous()
    else if (e.section) onAller(e.section)
  }

  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-4" aria-label="Où on en est">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">Où on en est</div>
      <div className="mt-1">
        {b.phase === 'recherche' && b.fenetreDepassee && (
          <p className="text-sm">
            Notre fenêtre d’emménagement est passée (le {dateMoyenne(au)}).{' '}
            <span className="text-muted">À mettre à jour dans « Nous ».</span>
          </p>
        )}
        {b.phase === 'recherche' && b.dansFenetre && (
          <p className="text-sm">
            <span className="font-semibold">C’est le moment :</span> nous sommes dans notre fenêtre, jusqu’au {dateMoyenne(au)}.
          </p>
        )}
        {b.phase === 'recherche' && !b.dansFenetre && !b.fenetreDepassee && (
          <p className="text-sm">
            Emménagement visé entre le {dateMoyenne(du)} et le {dateMoyenne(au)} :{' '}
            <span className="font-semibold">{dans(b.jours)}</span>.
          </p>
        )}
        {b.phase !== 'recherche' && retenue && (
          <p className="text-sm">
            {b.phase === 'signature' ? (
              b.entree.source === 'fenetre' ? (
                <>Date d’entrée à préciser (date de disponibilité de l’annonce). Repère : {dateMoyenne(b.entree.date)}.</>
              ) : (
                <>
                  Entrée le {dateMoyenne(b.entree.date)}, <span className="font-semibold">{dans(b.jours)}</span>
                </>
              )
            ) : (
              <>Chez nous depuis le {dateMoyenne(b.entree.date)} 🎉</>
            )}
            {' · '}
            <button className="underline underline-offset-2" onClick={() => onOuvrir(retenue)}>
              {retenue.titre || 'notre annonce'}
            </button>
          </p>
        )}
      </div>

      {visibles.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {visibles.map((e) => (
            <li key={e.id}>
              <button
                className="flex w-full items-start gap-3 py-2.5 text-left active:opacity-70 disabled:active:opacity-100"
                onClick={() => aller(e)}
                disabled={!e.section && !e.annonceId && !e.nous}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{e.texte}</span>
                  {e.detail && <span className="mt-0.5 block text-xs text-muted">{e.detail}</span>}
                </span>
                {e.echeance && (
                  <span className={`shrink-0 text-xs ${e.retard ? 'font-semibold text-wrong' : 'text-muted'}`}>
                    {e.retard ? `en retard · ${dateCourte(e.echeance)}` : `avant le ${dateCourte(e.echeance)}`}
                  </span>
                )}
                {(e.section || e.annonceId || e.nous) && !e.echeance && <span className="shrink-0 text-muted" aria-hidden>›</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {b.etapes.length > MAX && (
        <button className="mt-1 text-sm text-accent" onClick={() => setTout(!tout)} aria-expanded={tout}>
          {tout ? 'Réduire' : `+ ${reste} autre${reste > 1 ? 's' : ''} à faire`}
        </button>
      )}
      {b.phase !== 'recherche' && b.etapes.some((e) => e.echeance && !e.retard) && (
        <button className="mt-1 block text-sm text-accent" onClick={() => telecharger(agendaEtapes(b.etapes), 'demenagement.ics')}>
          📅 Mettre ces dates dans mon agenda
        </button>
      )}
      {b.conseil && <p className="mt-3 text-xs leading-relaxed text-muted">💡 {b.conseil}</p>}
    </section>
  )
}
