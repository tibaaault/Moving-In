import { useEffect, useRef, useState } from 'react'
import { Button, Card } from '../../ui/components'
import { texteSur } from '../cartons'
import { analyserDeco, creerAchats, depensesDeco, enJpeg, etatDeco, supprimerInspiration, type EtatDeco, type SourceDeco } from '../db'
import { budgetIdees, ideeEnAchat, ideesAAjouter, type Idee } from '../deco'
import { CATALOGUE, modele, type TypeMeuble } from '../plan'
import type { Inspiration } from '../types'
import type { Ctx } from './contexte'
import { Champ, euros, Titre } from './kit'

const MAX_PHOTOS = 8

function dollars(n: number): string {
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
}

function Pastille({ hex, nom, petite = false }: { hex: string; nom: string; petite?: boolean }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border border-line ${petite ? 'h-4 w-4' : 'h-9 w-9'}`}
      style={{ background: hex }}
      role="img"
      aria-label={nom}
      title={nom}
    />
  )
}

/** Les vignettes des épingles, numérotées comme dans les idées. */
function Epingles({ i, seulement }: { i: Inspiration; seulement?: number[] }) {
  const liste = i.epingles.map((e, n) => ({ ...e, n: n + 1 })).filter((e) => !seulement || seulement.includes(e.n))
  if (!liste.length) return null
  const petite = !!seulement
  return (
    <div className={`flex gap-1.5 ${petite ? '' : '-mx-4 overflow-x-auto px-4 pb-1'}`}>
      {liste.map((e) => {
        const image = (
          <span className="relative block shrink-0">
            <img
              src={e.vignette}
              alt={e.titre ? `Épingle ${e.n} : ${e.titre}` : `Épingle ${e.n}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              className={`rounded-lg border border-line bg-paper object-cover ${petite ? 'h-10 w-8' : 'h-24 w-[4.5rem]'}`}
            />
            {!petite && (
              <span className="absolute top-1 left-1 rounded-full bg-ink/70 px-1.5 text-[10px] leading-4 font-medium text-paper" aria-hidden>
                {e.n}
              </span>
            )}
          </span>
        )
        return e.lien ? (
          <a key={e.n} href={e.lien} target="_blank" rel="noreferrer noopener" className="shrink-0">
            {image}
          </a>
        ) : (
          <span key={e.n}>{image}</span>
        )
      })}
    </div>
  )
}

function LigneIdee({ i, insp, dansLaListe, onAjouter, occupe }: { i: Idee; insp: Inspiration; dansLaListe: boolean; onAjouter: () => void; occupe: boolean }) {
  const objet = i.objet && i.objet in CATALOGUE ? modele(i.objet as TypeMeuble).nom : null
  return (
    <li className="border-t border-line py-3 first:border-t-0">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{i.titre}</p>
          {i.detail && <p className="mt-0.5 text-sm leading-relaxed text-muted">{i.detail}</p>}
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>{i.piece}</span>
            {objet && <span>· en 3D : {objet.toLowerCase()}</span>}
            {i.couleur && <Pastille hex={i.couleur} nom={`Couleur ${i.couleur}`} petite />}
            {i.prix != null && <span className="whitespace-nowrap">· ≈ {euros(i.prix)}</span>}
          </p>
          {i.epingles.length > 0 && (
            <div className="mt-2">
              <Epingles i={insp} seulement={i.epingles} />
            </div>
          )}
        </div>
        {i.deja_prevu ? (
          <span className="shrink-0 pt-1 text-xs text-muted">Déjà prévu</span>
        ) : dansLaListe ? (
          <span className="shrink-0 pt-1 text-xs text-accent">Dans la liste ✓</span>
        ) : (
          <button
            className="min-h-10 shrink-0 rounded-full border border-line px-3 text-sm disabled:opacity-40"
            onClick={onAjouter}
            disabled={occupe}
            aria-label={`Ajouter à la liste : ${i.titre}`}
          >
            + Liste
          </button>
        )}
      </div>
    </li>
  )
}

function CarteInspiration({
  ctx,
  i,
  ouverte,
  onOuvrir,
  onEssayer,
}: {
  ctx: Ctx
  i: Inspiration
  ouverte: boolean
  onOuvrir: () => void
  onEssayer: () => void
}) {
  const a = i.resultat
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const noms = new Set(ctx.donnees.achats.map((x) => x.nom.trim().toLowerCase()))
  const aAjouter = ideesAAjouter(a, ctx.donnees.achats)
  const auteur = ctx.donnees.membres.find((m) => m.user_id === i.created_by)?.prenom
  const date = new Date(i.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

  async function ajouter(idees: Idee[]) {
    setOccupe(true)
    setErreur(null)
    try {
      await creerAchats(ctx.donnees.foyer.id, ctx.user.id, idees.map(ideeEnAchat))
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
    setOccupe(false)
  }

  async function supprimer() {
    if (!confirm(`Effacer les idées « ${a.titre} » ?`)) return
    setOccupe(true)
    try {
      await supprimerInspiration(i.id)
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
      setOccupe(false)
    }
  }

  return (
    <Card className="!p-4">
      <h3>
      <button className="flex w-full items-center gap-3 text-left" onClick={onOuvrir} aria-expanded={ouverte}>
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-snug font-semibold">{a.titre}</span>
          <span className="block text-xs text-muted">
            {date}
            {auteur ? ` · par ${auteur}` : ''} · {i.epingles.length} {i.source ? 'épingle' : 'capture'}
            {i.epingles.length > 1 ? 's' : ''}
          </span>
        </span>
        <span className="flex shrink-0 -space-x-2" aria-hidden>
          {a.palette.slice(0, 4).map((p) => (
            <span key={p.hex} className="inline-block h-6 w-6 rounded-full border-2 border-surface" style={{ background: p.hex }} />
          ))}
        </span>
        <span className="text-muted" aria-hidden>
          {ouverte ? '▴' : '▾'}
        </span>
      </button>
      </h3>

      {ouverte && (
        <div className="mt-3 space-y-4">
          <Epingles i={i} />
          <p className="text-sm leading-relaxed">{a.resume}</p>
          {a.mots.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Mots-clés">
              {a.mots.map((m) => (
                <li key={m} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs text-accent">
                  {m}
                </li>
              ))}
            </ul>
          )}

          {a.palette.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Palette</h4>
              <ul className="grid grid-cols-2 gap-2">
                {a.palette.map((p) => (
                  <li key={p.hex + p.nom} className="flex items-center gap-2">
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-[9px]"
                      style={{ background: p.hex, color: texteSur(p.hex) }}
                      aria-hidden
                    />
                    <span className="min-w-0 text-sm leading-tight">
                      <span className="block font-medium">{p.nom}</span>
                      {p.usage && <span className="block text-xs text-muted">{p.usage}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Dans le plan 3D</h4>
            <ul className="space-y-1.5 text-sm">
              {(
                [
                  ['Murs du séjour', a.murs.salon],
                  ['Murs de la chambre', a.murs.chambre],
                  ['Canapé', a.teintes.canape],
                  ['Bois', a.teintes.bois],
                  ['Tapis, rideaux, linge', a.teintes.textile],
                  ['Touche de couleur', a.teintes.accent],
                ] as const
              ).map(([quoi, t]) => (
                <li key={quoi} className="flex items-center gap-2">
                  <Pastille hex={t.hex} nom={t.nom} petite />
                  <span>
                    <span className="text-muted">{quoi} : </span>
                    {t.nom}
                  </span>
                </li>
              ))}
            </ul>
            {a.matieres.length > 0 && <p className="mt-2 text-sm text-muted">Matières : {a.matieres.join(', ')}</p>}
          </div>

          <Button className="w-full" onClick={onEssayer}>
            Essayer en 3D
          </Button>

          {a.idees.length > 0 && (
            <div>
              <h4 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Idées</h4>
              <ul>
                {a.idees.map((idee, n) => (
                  <LigneIdee
                    key={n}
                    i={idee}
                    insp={i}
                    dansLaListe={noms.has(idee.titre.trim().toLowerCase())}
                    occupe={occupe}
                    onAjouter={() => void ajouter([idee])}
                  />
                ))}
              </ul>
            </div>
          )}

          {a.conseil && (
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm leading-relaxed">
              <span aria-hidden>💡 </span>
              {a.conseil}
            </p>
          )}

          {erreur && (
            <p className="text-sm text-wrong" role="alert">
              {erreur}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {aAjouter.length > 1 && (
              <Button variant="ghost" className="flex-1" disabled={occupe} onClick={() => void ajouter(aAjouter)}>
                Tout ajouter à la liste ({aAjouter.length}
                {budgetIdees(aAjouter) > 0 ? `, ≈ ${euros(budgetIdees(aAjouter))}` : ''})
              </Button>
            )}
            {i.source && (
              <a className="px-2 py-2 text-sm text-accent" href={i.source} target="_blank" rel="noreferrer noopener">
                Le tableau ↗
              </a>
            )}
            <button className="ml-auto px-2 py-2 text-sm text-muted disabled:opacity-40" onClick={() => void supprimer()} disabled={occupe}>
              Effacer
            </button>
          </div>
        </div>
      )}
    </Card>
  )
}

export function Deco({ ctx, onEssayer }: { ctx: Ctx; onEssayer: (id: string) => void }) {
  const { foyer, inspirations } = ctx.donnees
  const [etat, setEtat] = useState<EtatDeco | null>(null)
  const [depenses, setDepenses] = useState<{ nb: number; dollars: number } | null>(null)
  const [lien, setLien] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [etape, setEtape] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [ouverte, setOuverte] = useState<string | null>(inspirations[0]?.id ?? null)
  const fichiers = useRef<HTMLInputElement>(null)

  async function rafraichir() {
    try {
      setEtat(await etatDeco(foyer.id))
    } catch {
      setEtat(null)
    }
    depensesDeco(foyer.id).then(setDepenses, () => setDepenses(null))
  }

  useEffect(() => {
    void rafraichir()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foyer.id])

  async function lancer(source: SourceDeco, nb: number) {
    setOccupe(true)
    setErreur(null)
    setEtape('lien' in source ? 'Lecture du tableau Pinterest…' : `Envoi de ${nb} capture${nb > 1 ? 's' : ''}…`)
    const minuteur = setTimeout(() => setEtape('Claude regarde les épingles et cherche ce qu’elles ont en commun… (une minute environ)'), 4000)
    try {
      const r = await analyserDeco(foyer.id, source)
      setEtat((e) => (e ? { ...e, restant: r.restant } : e))
      setLien('')
      setOuverte(r.inspiration.id)
      await ctx.recharger()
      ctx.notifier({ titre: 'Nouvelles idées déco', texte: r.inspiration.resultat.titre, tag: 'deco' })
    } catch (e) {
      setErreur((e as Error).message)
    }
    clearTimeout(minuteur)
    setEtape('')
    setOccupe(false)
    void rafraichir()
  }

  async function photos(liste: FileList | null) {
    const choisies = [...(liste ?? [])].filter((f) => f.type.startsWith('image/')).slice(0, MAX_PHOTOS)
    if (fichiers.current) fichiers.current.value = ''
    if (!choisies.length) return
    setOccupe(true)
    setEtape('Préparation des captures…')
    try {
      const envoi = await Promise.all(
        choisies.map(async (f) => ({ image: (await enJpeg(f, 1024, 0.8)).split(',')[1], vignette: await enJpeg(f, 160, 0.7) })),
      )
      await lancer({ photos: envoi }, envoi.length)
    } catch {
      setErreur('Ces images n’ont pas pu être lues.')
      setOccupe(false)
      setEtape('')
    }
  }

  const sansCle = etat?.cle === false
  const epuise = etat ? etat.restant <= 0 : false
  const bloque = occupe || sansCle || epuise

  return (
    <div>
      <Card className="space-y-3 !p-4">
        <p className="text-sm leading-relaxed">
          <b>✨ Des idées déco d’après Pinterest.</b> Collez le lien d’un tableau public (ou d’une épingle) : Claude regarde les
          épingles, trouve ce qu’elles ont en commun et propose un style, des couleurs et des idées à essayer dans le plan 3D.
        </p>
        {sansCle && (
          <div className="rounded-xl border border-line bg-paper px-3 py-2 text-sm leading-relaxed">
            <p className="font-medium">Encore une étape pour l’activer</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-muted">
              <li>Sur console.anthropic.com, ajouter un peu de crédit et créer une clé d’API.</li>
              <li>
                Dans Supabase › Edge Functions › Secrets, l’ajouter sous le nom <code className="text-ink">ANTHROPIC_API_KEY</code>.
              </li>
            </ol>
            <p className="mt-1 text-xs text-muted">La clé reste sur le serveur : elle n’apparaît jamais dans l’application.</p>
          </div>
        )}
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (lien.trim() && !bloque) void lancer({ lien: lien.trim() }, 0)
          }}
        >
          <Champ
            label="Lien du tableau Pinterest"
            type="url"
            inputMode="url"
            placeholder="https://pin.it/… ou pinterest.fr/…/salon/"
            value={lien}
            onChange={(e) => setLien(e.target.value)}
            disabled={occupe}
            aide="Dans l’appli Pinterest : le tableau › Partager › Copier le lien. Un tableau secret ne peut pas être lu."
          />
          <Button type="submit" className="w-full" disabled={bloque || !lien.trim()}>
            {occupe ? 'Analyse en cours…' : 'Trouver des idées'}
          </Button>
        </form>
        <div className="text-center text-sm">
          <input ref={fichiers} type="file" accept="image/*" multiple className="sr-only" id="deco-captures" aria-label="Captures d’écran à analyser" onChange={(e) => void photos(e.target.files)} disabled={bloque} tabIndex={-1} />
          <button className="py-1 text-accent disabled:opacity-40" onClick={() => fichiers.current?.click()} disabled={bloque}>
            Ou envoyer des captures d’écran ({MAX_PHOTOS} au plus)
          </button>
        </div>
        <p className="text-sm text-muted" role="status" aria-live="polite">
          {etape}
        </p>
        {erreur && (
          <p className="text-sm text-wrong" role="alert">
            {erreur}
          </p>
        )}
        {etat && etat.cle && (
          <p className="text-xs text-muted">
            {epuise ? 'Plus d’analyse possible aujourd’hui' : `${etat.restant} analyse${etat.restant > 1 ? 's' : ''} possible${etat.restant > 1 ? 's' : ''} aujourd’hui`}
            {depenses && depenses.nb > 0 && ` · ce mois-ci : ${depenses.nb} analyse${depenses.nb > 1 ? 's' : ''}, ≈ ${dollars(depenses.dollars)} de crédit`}
          </p>
        )}
      </Card>

      {inspirations.length > 0 && <Titre>Nos idées</Titre>}
      <div className="space-y-3">
        {inspirations.map((i) => (
          <CarteInspiration
            key={i.id}
            ctx={ctx}
            i={i}
            ouverte={ouverte === i.id}
            onOuvrir={() => setOuverte(ouverte === i.id ? null : i.id)}
            onEssayer={() => onEssayer(i.id)}
          />
        ))}
      </div>
    </div>
  )
}
