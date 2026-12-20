import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { creerAchats, majAchat, supprimerAchat } from '../db'
import { bilanAchats, dimensionsValides, estFait, manquants, OU_ACHETER, PIECES, PRIORITES, STATUTS_ACHAT, texteDimensions } from '../meubler'
import { largeurNotee, modeleDepuisNom, passageEntree, passeLaPorte } from '../plan'
import { STATUTS_ACTIFS } from '../regles'
import type { Achat, Priorite } from '../types'
import type { Ctx } from './contexte'
import { Champ, ChampNombre, Choix, euros, Titre } from './kit'

type Filtre = 'tout' | 'jour1' | 'reste'

/** Ce qu'il faut acheter pour meubler un logement vide, et combien ça coûte. */
export function Meubler({ ctx, onEssai }: { ctx: Ctx; onEssai?: () => void }) {
  const { achats, foyer } = ctx.donnees
  const [filtre, setFiltre] = useState<Filtre>('tout')
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const b = bilanAchats(achats)
  // Ce que le plan saura dessiner : un modèle du catalogue, ou des dimensions notées.
  const aPoser = achats.filter((a) => modeleDepuisNom(a.nom) || dimensionsValides(a.dimensions)).length
  const absents = manquants(achats)
  // Les annonces en cours dont on connaît le passage d'entrée (porte du plan, ou mesurée en visite).
  const entrees = ctx.donnees.annonces
    .filter((x) => STATUTS_ACTIFS.includes(x.statut))
    .flatMap((x) => {
      const notee = x.checklist?.m_acces
      const e = passageEntree(x.plan ?? {}, largeurNotee(typeof notee === 'string' ? notee : null))
      return e ? [{ titre: x.titre || 'Sans titre', libre: e.libre }] : []
    })
  const bloquees = (a: Achat) => {
    const d = dimensionsValides(a.dimensions)
    return d ? entrees.filter((x) => !passeLaPorte(d, x.libre)) : []
  }

  async function agir(f: () => Promise<void>) {
    setErreur(null)
    try {
      await f()
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  async function ajouterBase() {
    setBusy(true)
    await agir(() =>
      creerAchats(
        foyer.id,
        ctx.user.id,
        absents.map((m) => ({ nom: m.nom, piece: m.piece, priorite: m.priorite, prix_estime: m.prix, notes: m.notes ?? null })),
      ),
    )
    setBusy(false)
  }

  const visibles = achats.filter((a) =>
    filtre === 'tout' ? true : filtre === 'jour1' ? a.priorite === 'jour1' && !estFait(a) : !estFait(a),
  )
  const pieces = [...new Set([...PIECES, ...achats.map((a) => a.piece ?? 'Autre')])]

  return (
    <div>
      <Card className="!p-4">
        {achats.length === 0 ? (
          <>
            <p className="text-sm leading-relaxed">
              Le logement sera vide : voici de quoi ne rien oublier et voir venir le budget. La liste de base compte{' '}
              {absents.length} objets classés par pièce, pour environ{' '}
              <strong>{euros(absents.reduce((s, m) => s + m.prix, 0))}</strong> en neuf.
            </p>
            <Button className="mt-3 w-full" disabled={busy} onClick={() => void ajouterBase()}>
              {busy ? 'Création…' : 'Créer notre liste'}
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">Reste à acheter (estimé)</span>
              <span className="text-xl font-semibold tabular-nums">{euros(b.reste)}</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between text-sm">
              <span className="text-muted">Déjà dépensé</span>
              <span className="tabular-nums">{euros(b.depense)}</span>
            </div>
            {b.aNous > 0 && (
              <div className="mt-1 flex items-baseline justify-between text-sm">
                <span className="text-muted">
                  On l’a déjà : {b.aNous} objet{b.aNous > 1 ? 's' : ''}
                </span>
                <span className="text-muted tabular-nums">{b.economise > 0 ? `≈ ${euros(b.economise)} économisés` : '0 €'}</span>
              </div>
            )}
            <div className="mt-3">
              <ProgressBar value={b.total ? b.faits / b.total : 0} />
            </div>
            <p className="mt-2 text-xs text-muted">
              {b.faits}/{b.total} objets réglés
              {b.jour1Restants > 0 && ` · ${b.jour1Restants} indispensable${b.jour1Restants > 1 ? 's' : ''} pour le premier soir`}
            </p>
          </>
        )}
      </Card>
      {erreur && <p className="mt-2 text-sm text-wrong">{erreur}</p>}
      {onEssai && achats.length > 0 && (
        <button
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left active:opacity-70"
          onClick={onEssai}
        >
          <span className="text-2xl" aria-hidden>
            📐
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Essayer nos meubles en 3D</span>
            <span className="block text-xs text-muted">
              {aPoser > 0
                ? `Dans un T2 d’exemple, sans attendre d’annonce : ${aPoser} objet${aPoser > 1 ? 's' : ''} de la liste à poser`
                : 'Dans un T2 d’exemple, sans attendre d’annonce'}
            </span>
          </span>
          <span className="text-muted" aria-hidden>
            ›
          </span>
        </button>
      )}

      {achats.length > 0 && (
        <>
          <div className="mt-4 flex gap-2 text-sm">
            {(
              [
                ['tout', 'Tout'],
                ['jour1', 'Jour 1'],
                ['reste', 'À acheter'],
              ] as [Filtre, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFiltre(id)}
                className={`rounded-full border px-3 py-1.5 ${filtre === id ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {pieces.map((piece) => {
            const liste = visibles.filter((a) => (a.piece ?? 'Autre') === piece)
            if (!liste.length) return null
            const resteP = liste.filter((a) => !estFait(a)).reduce((s, a) => s + (a.prix_reel ?? a.prix_estime ?? 0), 0)
            return (
              <div key={piece}>
                <Titre droite={resteP > 0 ? <span className="text-xs text-muted tabular-nums">{euros(resteP)}</span> : undefined}>
                  {piece}
                </Titre>
                <Card className="!px-4 !py-1">
                  {liste.map((a) => (
                    <LigneAchat
                      key={a.id + a.updated_at}
                      achat={a}
                      bloquees={bloquees(a)}
                      ouvert={ouvert === a.id}
                      onOuvrir={() => setOuvert(ouvert === a.id ? null : a.id)}
                      agir={agir}
                    />
                  ))}
                </Card>
              </div>
            )
          })}

          <NouvelAchat ctx={ctx} agir={agir} />

          {absents.length > 0 && (
            <button className="mt-3 text-sm text-accent" disabled={busy} onClick={() => void ajouterBase()}>
              + Remettre les {absents.length} objets de la liste de base qui manquent
            </button>
          )}
        </>
      )}

      <Titre>Où acheter</Titre>
      <Card className="space-y-3 !p-4">
        {OU_ACHETER.map((c) => (
          <div key={c.titre}>
            <div className="text-sm font-semibold">{c.titre}</div>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">{c.texte}</p>
          </div>
        ))}
      </Card>
    </div>
  )
}

function LigneAchat({
  achat: a,
  bloquees,
  ouvert,
  onOuvrir,
  agir,
}: {
  achat: Achat
  /** Les annonces dont la porte (ou l'escalier) est trop étroite pour lui. */
  bloquees: { titre: string; libre: number }[]
  ouvert: boolean
  onOuvrir: () => void
  agir: (f: () => Promise<void>) => Promise<void>
}) {
  const fait = estFait(a)
  const prix = a.prix_reel ?? a.prix_estime
  const [brouillon, setBrouillon] = useState(a)
  const maj = (p: Partial<Achat>) => setBrouillon((x) => ({ ...x, ...p }))
  const [dims, setDims] = useState<{ l?: number | null; p?: number | null; h?: number | null }>(a.dimensions ?? {})
  const taille = texteDimensions(a.dimensions)
  /** Case cochée : acheté, ou on l'avait déjà ? Le prix ne compte que pour un achat. */
  const [reglage, setReglage] = useState(false)
  const [paye, setPaye] = useState<number | null>(a.prix_reel)
  const regler = (statut: 'achete' | 'deja') =>
    void agir(() => majAchat(a.id, statut === 'achete' ? { statut, prix_reel: paye ?? a.prix_reel } : { statut })).then(() => setReglage(false))

  return (
    <div className="border-b border-line py-1.5 last:border-0">
      <div className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          aria-label={`${a.nom} : réglé (acheté, ou on l’a déjà)`}
          aria-expanded={fait ? undefined : reglage}
          checked={fait || reglage}
          onChange={(e) => {
            if (fait) void agir(() => majAchat(a.id, { statut: 'a_acheter' }))
            else setReglage(e.target.checked)
          }}
          className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
        />
        <button className="min-w-0 flex-1 text-left" onClick={onOuvrir}>
          <span className={`text-sm ${fait ? 'text-muted line-through' : ''}`}>{a.nom}</span>
          <span className="mt-0.5 block text-xs text-muted">
            {a.statut === 'deja'
              ? 'On l’a déjà'
              : a.statut === 'achete'
                ? 'Acheté'
                : a.statut === 'trouve'
                  ? 'Repéré'
                  : PRIORITES.find((p) => p.id === a.priorite)?.label}
            {a.prix_reel != null && a.statut !== 'deja' ? ' · prix réel' : ''}
            {taille ? ` · ${taille}` : ''}
            {bloquees.length > 0 && <span className="text-wrong"> · ne passe pas partout</span>}
          </span>
        </button>
        <span className={`text-sm tabular-nums ${fait ? 'text-muted' : ''}`}>{a.statut === 'deja' ? '—' : euros(prix)}</span>
      </div>
      {reglage && !fait && (
        <div className="mb-2 ml-8 rounded-xl bg-accent-soft/60 p-3" role="group" aria-label={`Réglé comment : ${a.nom}`}>
          <div className="grid grid-cols-2 gap-2">
            <Button className="!min-h-11 !px-2 !text-sm" onClick={() => regler('achete')}>
              🛒 On l’a acheté
            </Button>
            <Button variant="ghost" className="!min-h-11 !px-2 !text-sm" onClick={() => regler('deja')}>
              🏠 On l’avait déjà
            </Button>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <ChampNombre label="Prix payé, si acheté" suffixe="€" valeur={paye} onChange={setPaye} />
            </div>
            <button className="h-11 shrink-0 px-2 text-sm text-muted" onClick={() => setReglage(false)}>
              Annuler
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            « On l’avait déjà » ne compte pas dans le dépensé{prix ? ` (${euros(prix)} de moins à sortir)` : ''}.
          </p>
        </div>
      )}
      {ouvert && (
        <div className="space-y-3 pt-2 pb-3">
          {a.notes && <p className="text-xs leading-relaxed text-muted">{a.notes}</p>}
          {bloquees.length > 0 && (
            <p className="text-xs leading-relaxed text-wrong">
              ⚠️ Ne passerait pas l’entrée de{' '}
              {bloquees.map((x) => `« ${x.titre} » (${x.libre} cm)`).join(', ')}, même de biais : modèle démontable, ou
              mesurer à nouveau l’escalier.
            </p>
          )}
          <Choix label="Où on en est" options={STATUTS_ACHAT} valeur={brouillon.statut} onChange={(v) => v && maj({ statut: v })} />
          <Choix label="Priorité" options={PRIORITES} valeur={brouillon.priorite} onChange={(v) => v && maj({ priorite: v })} />
          <div className="grid grid-cols-2 gap-3">
            <ChampNombre label="Prix estimé" suffixe="€" valeur={brouillon.prix_estime} onChange={(v) => maj({ prix_estime: v })} />
            <ChampNombre label="Prix payé / repéré" suffixe="€" valeur={brouillon.prix_reel} onChange={(v) => maj({ prix_reel: v })} />
          </div>
          <div>
            <div className="grid grid-cols-3 gap-2">
              <ChampNombre label="Largeur" suffixe="cm" valeur={dims.l} onChange={(l) => setDims((d) => ({ ...d, l }))} />
              <ChampNombre label="Profondeur" suffixe="cm" valeur={dims.p} onChange={(p) => setDims((d) => ({ ...d, p }))} />
              <ChampNombre label="Hauteur" suffixe="cm" valeur={dims.h} onChange={(h) => setDims((d) => ({ ...d, h }))} />
            </div>
            <p className="mt-1 text-xs text-muted">
              Notées une fois (le meuble qu’on a déjà, celui qu’on a repéré), elles servent sur le plan de chaque annonce : il
              y est posé à sa taille, et l’application prévient s’il ne passe pas la porte.
            </p>
          </div>
          <Champ label="Lien (annonce, produit)" type="url" value={brouillon.lien ?? ''} onChange={(e) => maj({ lien: e.target.value || null })} />
          {a.lien && (
            <a href={a.lien} target="_blank" rel="noreferrer" className="block text-sm text-accent underline">
              Ouvrir le lien ↗
            </a>
          )}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="flex-1 !min-h-11"
              onClick={() =>
                void agir(() =>
                  majAchat(a.id, {
                    statut: brouillon.statut,
                    priorite: brouillon.priorite,
                    prix_estime: brouillon.prix_estime,
                    prix_reel: brouillon.prix_reel,
                    lien: brouillon.lien,
                    dimensions: dimensionsValides(dims),
                  }),
                ).then(onOuvrir)
              }
            >
              Enregistrer
            </Button>
            <Button
              variant="quiet"
              className="!min-h-11 !text-wrong"
              onClick={() => confirm(`Retirer « ${a.nom} » de la liste ?`) && void agir(() => supprimerAchat(a.id))}
            >
              Retirer
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function NouvelAchat({ ctx, agir }: { ctx: Ctx; agir: (f: () => Promise<void>) => Promise<void> }) {
  const [nom, setNom] = useState('')
  const [piece, setPiece] = useState<string>('Salon')
  const [priorite, setPriorite] = useState<Priorite>('vite')
  const [prix, setPrix] = useState<number | null>(null)

  return (
    <>
      <Titre>Ajouter un objet</Titre>
      <Card className="space-y-3 !p-4">
        <Champ label="Quoi" value={nom} placeholder="Plante, lampadaire, store…" onChange={(e) => setNom(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm text-muted">Pièce</span>
            <select
              value={piece}
              onChange={(e) => setPiece(e.target.value)}
              className="mt-1 block min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
            >
              {PIECES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <ChampNombre label="Prix estimé" suffixe="€" valeur={prix} onChange={setPrix} />
        </div>
        <Choix label="Priorité" options={PRIORITES} valeur={priorite} onChange={(v) => v && setPriorite(v)} />
        <Button
          variant="ghost"
          className="w-full !min-h-11"
          disabled={!nom.trim()}
          onClick={() =>
            void agir(() =>
              creerAchats(ctx.donnees.foyer.id, ctx.user.id, [{ nom: nom.trim(), piece, priorite, prix_estime: prix }]),
            ).then(() => {
              setNom('')
              setPrix(null)
            })
          }
        >
          Ajouter
        </Button>
      </Card>
    </>
  )
}
