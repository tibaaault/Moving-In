import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { bilanCartons, chercherCartons, couleurPiece, pageEtiquettes, PIECES_CARTON, scotchPiece, STATUTS_CARTON, statutSuivant, texteSur } from '../cartons'
import { creerCarton, majCarton, supprimerCarton } from '../db'
import type { Carton } from '../types'
import type { Ctx } from './contexte'
import { Titre } from './kit'

const pastille = (actif: boolean) =>
  `min-h-10 rounded-full border px-3 text-sm ${actif ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-ink'}`

function Numero({ c, grand = false }: { c: Pick<Carton, 'numero' | 'piece'>; grand?: boolean }) {
  const fond = couleurPiece(c.piece)
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tabular-nums ${grand ? 'h-14 min-w-14 px-2 text-2xl' : 'h-9 min-w-9 px-1.5 text-sm'}`}
      style={{ background: fond, color: texteSur(fond) }}
    >
      {c.numero}
    </span>
  )
}

/** Choisir la pièce, chacune avec sa couleur. */
function ChoixPiece({ valeur, onChange }: { valeur: string; onChange: (p: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Pièce où il va">
      {PIECES_CARTON.map((p) => (
        <button key={p.nom} type="button" className={pastille(valeur === p.nom)} aria-pressed={valeur === p.nom} onClick={() => onChange(p.nom)}>
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: p.couleur }} aria-hidden />
          {p.nom}
        </button>
      ))}
    </div>
  )
}

interface Brouillon {
  piece: string
  contenu: string
  fragile: boolean
  urgent: boolean
  chez: string | null
}

function FormCarton({
  depart,
  prenoms,
  bouton,
  onValider,
  occupe,
}: {
  depart: Brouillon
  prenoms: string[]
  bouton: string
  onValider: (b: Brouillon) => Promise<boolean>
  occupe: boolean
}) {
  const [b, setB] = useState(depart)
  const maj = (p: Partial<Brouillon>) => setB((x) => ({ ...x, ...p }))
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void onValider(b).then((ok) => ok && setB((x) => ({ ...x, contenu: '', fragile: false, urgent: false })))
      }}
    >
      <ChoixPiece valeur={b.piece} onChange={(piece) => maj({ piece })} />
      <label className="block">
        <span className="text-sm text-muted">Dedans</span>
        <textarea
          rows={3}
          maxLength={500}
          value={b.contenu}
          onChange={(e) => maj({ contenu: e.target.value })}
          placeholder="Bouilloire, cafetière, 4 tasses, éponges…"
          className="mt-1 block w-full rounded-xl border border-line bg-surface p-3 text-base text-ink outline-none focus:border-accent"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={pastille(b.fragile)} aria-pressed={b.fragile} onClick={() => maj({ fragile: !b.fragile })}>
          Fragile
        </button>
        <button type="button" className={pastille(b.urgent)} aria-pressed={b.urgent} onClick={() => maj({ urgent: !b.urgent })}>
          À ouvrir en premier
        </button>
      </div>
      {prenoms.length > 1 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Fait chez">
          <span className="text-sm text-muted">Fait chez</span>
          {prenoms.map((p) => (
            <button key={p} type="button" className={pastille(b.chez === p)} aria-pressed={b.chez === p} onClick={() => maj({ chez: b.chez === p ? null : p })}>
              {p}
            </button>
          ))}
        </div>
      )}
      <Button className="w-full" type="submit" disabled={occupe}>
        {bouton}
      </Button>
    </form>
  )
}

export function Cartons({ ctx }: { ctx: Ctx }) {
  const { cartons, membres } = ctx.donnees
  const prenoms = membres.map((m) => m.prenom).filter(Boolean)
  const [recherche, setRecherche] = useState('')
  const [ajout, setAjout] = useState(false)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [dernier, setDernier] = useState<Carton | null>(null)
  const [cacherDeballes, setCacherDeballes] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function agir(f: () => Promise<unknown>): Promise<boolean> {
    setOccupe(true)
    setErreur(null)
    try {
      await f()
      await ctx.recharger()
      return true
    } catch (e) {
      setErreur((e as Error).message)
      return false
    } finally {
      setOccupe(false)
    }
  }

  const bilan = bilanCartons(cartons)
  const trouves = chercherCartons(cartons, recherche).filter((c) => !cacherDeballes || c.statut !== 'deballe')
  const parPiece = bilanCartons(trouves).parPiece
  const prochain = Math.max(0, ...cartons.map((c) => c.numero)) + 1
  const dernierePiece = [...cartons].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.piece ?? 'Cuisine'

  function imprimer() {
    const w = window.open('', '_blank')
    if (!w) return setErreur('Le navigateur a bloqué la fenêtre d’impression : autorisez les fenêtres pour ce site.')
    w.document.write(pageEtiquettes(cartons.filter((c) => c.statut === 'pret')))
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  return (
    <div className="space-y-3">
      <Titre droite={bilan.total ? <span className="text-xs text-muted">{bilan.total} carton{bilan.total > 1 ? 's' : ''}</span> : undefined}>
        Nos cartons
      </Titre>
      {erreur && <p className="text-sm text-wrong">{erreur}</p>}

      {!bilan.total && (
        <Card className="space-y-2 !p-4 text-sm">
          <p>
            Écrivez un numéro au feutre sur chaque carton et notez ici ce qu’il y a dedans : le premier soir, « où est la
            bouilloire ? » se retrouve en deux secondes. Une couleur de scotch par pièce, et les déménageurs (ou les copains)
            savent où le poser sans demander.
          </p>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted">
            {PIECES_CARTON.map((p) => (
              <li key={p.nom}>
                <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: p.couleur }} aria-hidden />
                {p.nom} : scotch {p.scotch}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {bilan.total > 0 && (
        <Card className="space-y-2 !p-4">
          <p className="text-sm">
            {bilan.fragiles > 0 && `${bilan.fragiles} fragile${bilan.fragiles > 1 ? 's' : ''} · `}
            {bilan.urgents > 0 && `${bilan.urgents} à ouvrir en premier · `}
            {bilan.parPiece.map((p) => `${p.n} ${p.piece.toLowerCase()}`).join(', ')}
          </p>
          {bilan.arrives > 0 && (
            <>
              <ProgressBar value={bilan.deballes / bilan.total} />
              <p className="text-xs text-muted">
                {bilan.arrives}/{bilan.total} arrivés · {bilan.deballes} déballés
              </p>
            </>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
            {cartons.some((c) => c.statut === 'pret') && (
              <button className="text-sm text-accent" onClick={imprimer}>
                🖨️ Imprimer les étiquettes
              </button>
            )}
            {bilan.deballes > 0 && (
              <button className="text-sm text-accent" onClick={() => setCacherDeballes(!cacherDeballes)} aria-pressed={cacherDeballes}>
                {cacherDeballes ? 'Montrer les déballés' : 'Cacher les déballés'}
              </button>
            )}
          </div>
        </Card>
      )}

      {ajout ? (
        <Card className="space-y-3 !p-4">
          <div className="flex items-center">
            <h3 className="flex-1 font-semibold">Carton n° {prochain}</h3>
            <button className="px-2 text-sm text-muted" onClick={() => setAjout(false)}>
              Fermer
            </button>
          </div>
          {dernier && (
            <div className="flex items-center gap-3 rounded-xl bg-accent-soft p-3 text-sm" role="status">
              <Numero c={dernier} grand />
              <span>
                Écrivez <b>{dernier.numero}</b> au feutre sur deux côtés, et un bout de scotch {scotchPiece(dernier.piece)} ({dernier.piece}).
              </span>
            </div>
          )}
          <FormCarton
            depart={{ piece: dernierePiece, contenu: '', fragile: false, urgent: false, chez: ctx.moi.prenom || null }}
            prenoms={prenoms}
            bouton={`Ajouter le carton n° ${prochain}`}
            occupe={occupe}
            onValider={async (b) => {
              let cree: Carton | null = null
              const ok = await agir(async () => {
                cree = await creerCarton(ctx.donnees.foyer.id, ctx.user.id, { ...b, contenu: b.contenu.trim() })
              })
              if (ok) setDernier(cree)
              return ok
            }}
          />
        </Card>
      ) : (
        <Button className="w-full" onClick={() => setAjout(true)}>
          + Un carton
        </Button>
      )}

      {bilan.total > 0 && (
        <label className="block">
          <span className="sr-only">Chercher dans les cartons</span>
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Où est… ? (bouilloire, draps, 12)"
            className="block min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus:border-accent"
          />
        </label>
      )}
      {recherche.trim() && !trouves.length && <p className="text-sm text-muted">Dans aucun carton noté.</p>}

      {parPiece.map(({ piece, n }) => (
        <div key={piece}>
          <div className="mb-1 flex items-center gap-2 text-sm font-medium">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: couleurPiece(piece) }} aria-hidden />
            {piece}
            <span className="text-xs font-normal text-muted">{n}</span>
          </div>
          <Card className="!px-4 !py-1">
            {trouves
              .filter((c) => c.piece === piece)
              .map((c) => (
                <div key={c.id} className="border-b border-line py-2 last:border-0">
                  <div className="flex items-center gap-3">
                    <Numero c={c} />
                    <button
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setOuvert(ouvert === c.id ? null : c.id)}
                      aria-expanded={ouvert === c.id}
                    >
                      <span className={`block text-sm ${c.statut === 'deballe' ? 'text-muted line-through' : ''}`}>{c.contenu || 'Contenu non noté'}</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {[c.fragile && 'Fragile', c.urgent && 'À ouvrir en premier', c.chez && `fait chez ${c.chez}`].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                    <button
                      className={`min-h-10 shrink-0 rounded-full border px-3 text-xs ${c.statut === 'pret' ? 'border-line text-muted' : 'border-accent bg-accent-soft text-accent'}`}
                      aria-label={`Carton ${c.numero} : ${STATUTS_CARTON.find((s) => s.id === c.statut)?.label.toLowerCase()}. Passer à « ${STATUTS_CARTON.find((s) => s.id === statutSuivant(c.statut))?.label.toLowerCase()} »`}
                      disabled={occupe}
                      onClick={() => void agir(() => majCarton(c.id, { statut: statutSuivant(c.statut) }))}
                    >
                      {STATUTS_CARTON.find((s) => s.id === c.statut)?.label}
                    </button>
                  </div>
                  {ouvert === c.id && (
                    <div className="mt-3 space-y-3 pb-1">
                      <FormCarton
                        depart={{ piece: c.piece, contenu: c.contenu, fragile: c.fragile, urgent: c.urgent, chez: c.chez }}
                        prenoms={prenoms}
                        bouton="Enregistrer"
                        occupe={occupe}
                        onValider={async (b) => {
                          const ok = await agir(() => majCarton(c.id, { ...b, contenu: b.contenu.trim() }))
                          if (ok) setOuvert(null)
                          return false
                        }}
                      />
                      <button
                        className="text-sm text-wrong"
                        onClick={() => {
                          if (confirm(`Supprimer le carton n° ${c.numero} ?`)) void agir(() => supprimerCarton(c.id))
                        }}
                      >
                        Supprimer ce carton
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </Card>
        </div>
      ))}
    </div>
  )
}
