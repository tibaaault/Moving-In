import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { couleurPiece, texteSur } from '../cartons'
import { majReglages } from '../db'
import { entreeVisee } from '../etapes'
import { CARTONS_PAR_PERSONNE, CHARGEMENT, KIT, m3, pagePanneaux, panneaux, volumeDemenagement, VOLUME_CARTON, VRAC } from '../jourj'
import type { Ctx } from './contexte'
import { Case, Titre } from './kit'

export function JourJ({ ctx }: { ctx: Ctx }) {
  const { cartons, achats, membres, annonces, foyer } = ctx.donnees
  const [local, setLocal] = useState<Record<string, boolean>>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const coches = { ...(foyer.reglages.taches ?? {}), ...local }
  const v = volumeDemenagement(cartons, achats, Math.max(2, membres.length))
  const retenue = entreeVisee(annonces, foyer.reglages).annonce
  const plan = retenue?.plan?.pieces && Object.keys(retenue.plan.pieces).length ? retenue.plan : null
  const urgents = cartons.filter((c) => c.urgent && c.statut === 'pret').sort((a, b) => a.numero - b.numero)
  const kitFait = KIT.filter((k) => coches[k.id]).length

  async function cocher(id: string, val: boolean) {
    setLocal((x) => ({ ...x, [id]: val }))
    try {
      await majReglages(foyer.id, (r) => ({ ...r, taches: { ...r.taches, [id]: val } }))
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  function imprimer() {
    const w = window.open('', '_blank')
    if (!w) return setErreur('Le navigateur a bloqué la fenêtre d’impression : autorisez les fenêtres pour ce site.')
    w.document.write(pagePanneaux(panneaux(cartons, plan), plan))
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  return (
    <div className="space-y-3">
      {erreur && <p className="text-sm text-wrong">{erreur}</p>}
      <Titre>Quel camion ?</Titre>
      <Card className="!p-4">
        <div className="flex items-baseline justify-between gap-3">
          <div className="text-2xl font-bold tabular-nums">≈ {m3(v.total)}</div>
          <div className="text-right text-sm font-medium text-accent">{v.voyages > 1 ? `${v.voyages} voyages` : 'en un voyage'}</div>
        </div>
        <div className="mt-1 font-semibold">{v.camion.nom}</div>
        <p className="mt-0.5 text-sm text-muted">{v.camion.note}</p>
        <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt>
              {v.cartons} cartons{v.cartonsEstimes ? (v.numerotes ? ` (dont ${v.numerotes} numérotés)` : ' (estimés)') : ''} × {VOLUME_CARTON.toLocaleString('fr-FR')}{'\u00a0'}m³
            </dt>
            <dd className="whitespace-nowrap tabular-nums">{m3(v.volumeCartons)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>
              {v.meubles.length ? `${v.meubles.length} meuble${v.meubles.length > 1 ? 's' : ''} et appareils` : 'Meubles'}
            </dt>
            <dd className="whitespace-nowrap tabular-nums">{m3(v.volumeMeubles)}</dd>
          </div>
          <div className="flex justify-between gap-3 text-muted">
            <dt>Vrac : sacs, plantes, vélo (+{Math.round(VRAC * 100)}{'\u00a0'}%)</dt>
            <dd className="whitespace-nowrap tabular-nums">{m3(v.vrac)}</dd>
          </div>
        </dl>
        {v.meubles.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="min-h-10 cursor-pointer py-2 text-accent">Le détail des meubles</summary>
            <ul className="space-y-0.5 text-muted">
              {v.meubles.map((m, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>
                    {m.nom}
                    {m.dimensions ? ' (mesuré)' : ''}
                  </span>
                  <span className="tabular-nums">{m3(m.v)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {v.cartonsEstimes ? `Tant que moins de ${v.cartons} cartons sont numérotés, on en compte ${CARTONS_PAR_PERSONNE} chacun. ` : ''}
          {v.meubles.length ? '' : 'Aucun meuble marqué « On l’a déjà » ou « Acheté » dans « Meubler ». '}
          Un camion ne se remplit jamais à fond : on garde 20 % de marge. Dans le Vieux-Lille, les rues sont étroites : un 12 m³ s’y faufile mieux qu’un 20 m³.
        </p>
        {v.parLieu.length > 1 && (
          <p className="mt-2 text-sm">
            À charger :{' '}
            {v.parLieu.map((l, i) => (
              <span key={i}>
                {i > 0 && ' · '}
                {l.chez ? `chez ${l.chez}` : 'sans lieu'} <b className="tabular-nums">{l.n}</b>
              </span>
            ))}
          </p>
        )}
      </Card>

      <Titre>Panneaux de porte</Titre>
      <Card className="!p-4">
        <p className="text-sm leading-relaxed">
          Une page de couleur par pièce, à scotcher sur sa porte avant que les cartons arrivent : les amis qui portent n’ont qu’à suivre la couleur.
          {plan ? ' Avec, en première page, notre plan en couleurs à mettre dans l’entrée.' : ' Quand une annonce sera acceptée et son plan dessiné, il s’ajoutera en première page.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden>
          {panneaux(cartons, plan).map((p) => (
            <span key={p.piece} className="rounded-md px-2 py-0.5 text-xs font-semibold" style={{ background: couleurPiece(p.piece), color: texteSur(couleurPiece(p.piece)) }}>
              {p.piece}
              {p.numeros.length ? ` · ${p.numeros.length}` : ''}
            </span>
          ))}
        </div>
        <Button variant="ghost" className="mt-3 w-full" onClick={imprimer}>
          🖨️ Imprimer les panneaux
        </Button>
      </Card>

      <Titre droite={<span className="text-xs text-muted">{kitFait}/{KIT.length}</span>}>Le kit du premier soir</Titre>
      <Card className="!px-4 !py-2">
        <p className="py-2 text-sm text-muted">
          Un sac à part, qui monte en dernier dans le camion pour en sortir en premier.
          {urgents.length > 0 && (
            <>
              {' '}
              Avec les cartons à ouvrir en premier : <b className="text-ink">{urgents.map((c) => c.numero).join(', ')}</b>.
            </>
          )}
        </p>
        {KIT.map((k) => (
          <Case key={k.id} coche={coches[k.id] === true} onChange={(val) => void cocher(k.id, val)}>
            {k.label}
          </Case>
        ))}
      </Card>

      <Titre>Dans le camion</Titre>
      <Card className="!p-4">
        <ol className="space-y-2.5 text-sm">
          {CHARGEMENT.map((c, i) => (
            <li key={c.titre} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">{i + 1}</span>
              <span>
                <b>{c.titre}.</b> {c.texte}
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  )
}
