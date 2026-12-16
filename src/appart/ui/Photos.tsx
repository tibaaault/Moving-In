import { useEffect, useRef, useState } from 'react'
import { ajouterPhoto, envoyerFichier, majAnnonce, photosActuelles, preparerPhoto, supprimerPhotos, urlsPhotos } from '../db'
import { garderPhoto, photoGardee } from '../photosAttente'
import type { Annonce } from '../types'
import type { Ctx } from './contexte'

/** Photos prises sans réseau, affichées depuis le téléphone en attendant l'envoi. */
const locales = new Map<string, string>()

async function urlsLocales(chemins: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  await Promise.all(
    chemins.map(async (c) => {
      if (!locales.has(c)) {
        const blob = await photoGardee(c).catch(() => undefined)
        if (!blob) return
        locales.set(c, URL.createObjectURL(blob))
      }
      out[c] = locales.get(c)!
    }),
  )
  return out
}

/** Adresses temporaires des photos demandées (l'espace de stockage est privé). */
export function useUrls(chemins: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const cle = chemins.join('|')
  useEffect(() => {
    if (!cle) return
    let actif = true
    const liste = cle.split('|')
    urlsLocales(liste)
      .then(async (ici) => {
        const reste = liste.filter((c) => !ici[c])
        return { ...(reste.length ? await urlsPhotos(reste).catch(() => ({})) : {}), ...ici }
      })
      .then(
        (u) => actif && setUrls(u),
        () => undefined,
      )
    return () => {
      actif = false
    }
  }, [cle])
  return urls
}

/** Petite image de couverture pour les listes. */
export function Vignette({ chemin, className = 'h-16 w-16' }: { chemin: string | undefined; className?: string }) {
  const urls = useUrls(chemin ? [chemin] : [])
  if (!chemin) return null
  const url = urls[chemin]
  return (
    <div className={`shrink-0 overflow-hidden rounded-xl bg-line/50 ${className}`}>
      {url && <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />}
    </div>
  )
}

/**
 * Les photos d'une annonce : celles de l'annonce en ligne (captures d'écran)
 * et celles prises pendant la visite. Elles restent quand l'annonce disparaît
 * du site, ce qui arrive vite pour les bons appartements.
 */
export function Galerie({ ctx, annonce, camera = false }: { ctx: Ctx; annonce: Annonce; camera?: boolean }) {
  return (
    <GaleriePhotos
      ctx={ctx}
      foyerId={annonce.foyer_id}
      annonceId={annonce.id}
      photos={annonce.photos ?? []}
      camera={camera}
      couverture
      attente={{}}
      modifier={async (f) => {
        // Relire la liste juste avant : l'autre a peut-être ajouté des photos.
        const actuelles = await photosActuelles(annonce.id)
        await majAnnonce(annonce.id, { photos: f(actuelles) })
      }}
    />
  )
}

/**
 * Une rangée de photos avec ajout, visionneuse et suppression. `modifier`
 * reçoit une transformation de la liste à appliquer à sa version en base.
 */
export function GaleriePhotos({
  ctx,
  foyerId,
  annonceId,
  photos,
  modifier,
  camera = false,
  couverture = false,
  libelle,
  attente,
}: {
  ctx: Ctx
  foyerId: string
  annonceId: string
  photos: string[]
  modifier: (f: (actuelles: string[]) => string[]) => Promise<void>
  camera?: boolean
  couverture?: boolean
  libelle?: string
  /** Photos possibles sans réseau : gardées sur le téléphone puis envoyées (pour une pièce de l'état des lieux : `piece`). */
  attente?: { piece?: string }
}) {
  const urls = useUrls(photos)
  const [envoi, setEnvoi] = useState<{ fait: number; total: number } | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [ouverte, setOuverte] = useState<number | null>(null)
  const entree = useRef<HTMLInputElement>(null)

  async function ajouter(fichiers: FileList | null) {
    if (!fichiers?.length) return
    setErreur(null)
    const liste = [...fichiers].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name))
    const nouveaux: string[] = []
    setEnvoi({ fait: 0, total: liste.length })
    if (attente) {
      // Chaque photo est d'abord gardée sur le téléphone : sans réseau, elle
      // partira plus tard ; avec, elle part tout de suite.
      try {
        let fait = 0
        for (const f of liste) {
          const { chemin, blob } = await preparerPhoto(foyerId, annonceId, f)
          const gardee = await garderPhoto(chemin, blob).then(
            () => true,
            () => false,
          )
          if (gardee) await ctx.ecrire({ type: 'photo', annonceId, chemin, piece: attente.piece })
          else {
            // Stockage du navigateur indisponible (navigation privée…) : envoi direct.
            await envoyerFichier(chemin, blob)
            await modifier((actuelles) => [...actuelles, chemin])
            await ctx.recharger()
          }
          setEnvoi({ fait: ++fait, total: liste.length })
        }
      } catch (e) {
        setErreur((e as Error).message)
      }
      setEnvoi(null)
      if (entree.current) entree.current.value = ''
      return
    }
    try {
      for (const f of liste) {
        nouveaux.push(await ajouterPhoto(foyerId, annonceId, f))
        setEnvoi({ fait: nouveaux.length, total: liste.length })
      }
    } catch (e) {
      setErreur((e as Error).message)
    }
    if (nouveaux.length) {
      try {
        await modifier((actuelles) => [...actuelles, ...nouveaux])
        await ctx.recharger()
      } catch (e) {
        setErreur((e as Error).message)
      }
    }
    setEnvoi(null)
    if (entree.current) entree.current.value = ''
    const source = document.activeElement
    if (source instanceof HTMLInputElement && source.type === 'file') source.value = ''
  }

  async function retirer(chemin: string) {
    if (await photoGardee(chemin).catch(() => undefined)) {
      setErreur('Cette photo n’est pas encore envoyée : supprimez-la une fois le réseau revenu.')
      return
    }
    if (!confirm('Supprimer cette photo ?')) return
    try {
      await modifier((actuelles) => actuelles.filter((c) => c !== chemin))
      await supprimerPhotos([chemin])
      setOuverte(null)
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  async function enCouverture(chemin: string) {
    try {
      await modifier((actuelles) => [chemin, ...actuelles.filter((c) => c !== chemin)])
      setOuverte(0)
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  return (
    <div className="mt-4">
      {photos.length > 0 && (
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
          {photos.map((c, i) => (
            <button
              key={c}
              onClick={() => setOuverte(i)}
              className={`h-28 shrink-0 snap-start overflow-hidden rounded-xl bg-line/50 ${i === 0 && couverture ? 'w-40' : 'w-28'}`}
              aria-label={`Photo ${i + 1}`}
            >
              {urls[c] && <img src={urls[c]} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2 flex gap-2">
        {camera && (
          <label className="flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-3 text-sm font-medium text-paper">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              disabled={envoi != null}
              onChange={(e) => void ajouter(e.target.files)}
            />
            {envoi ? `Envoi ${envoi.fait}/${envoi.total}…` : '📸 Prendre une photo'}
          </label>
        )}
        <label className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-muted">
          <input
            ref={entree}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={envoi != null}
            onChange={(e) => void ajouter(e.target.files)}
          />
          {envoi && !camera
            ? `Envoi ${envoi.fait}/${envoi.total}…`
            : camera
              ? '🖼️ Galerie'
              : libelle
                ? libelle
                : photos.length
                  ? '📷 Ajouter des photos'
                  : '📷 Ajouter des photos (captures de l’annonce, visite…)'}
        </label>
      </div>
      {erreur && <p className="mt-2 text-sm text-wrong">{erreur}</p>}

      {ouverte != null && photos[ouverte] && (
        <Visionneuse
          urls={photos.map((c) => urls[c])}
          index={ouverte}
          onIndex={setOuverte}
          onFermer={() => setOuverte(null)}
          onSupprimer={() => void retirer(photos[ouverte])}
          onCouverture={couverture && ouverte > 0 ? () => void enCouverture(photos[ouverte]) : undefined}
        />
      )}
    </div>
  )
}

function Visionneuse({
  urls,
  index,
  onIndex,
  onFermer,
  onSupprimer,
  onCouverture,
}: {
  urls: (string | undefined)[]
  index: number
  onIndex: (i: number) => void
  onFermer: () => void
  onSupprimer: () => void
  onCouverture?: () => void
}) {
  const debut = useRef<number | null>(null)
  const n = urls.length
  const aller = (d: number) => onIndex((index + d + n) % n)

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFermer()
      else if (e.key === 'ArrowRight') onIndex((index + 1) % n)
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + n) % n)
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [index, n, onFermer, onIndex])

  return (
    <div
      className="fixed inset-0 z-[2000] flex flex-col bg-black/95 text-white"
      role="dialog"
      aria-label="Photo"
      onTouchStart={(e) => (debut.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (debut.current == null) return
        const dx = e.changedTouches[0].clientX - debut.current
        debut.current = null
        if (Math.abs(dx) > 50 && n > 1) aller(dx < 0 ? 1 : -1)
      }}
    >
      <div className="flex items-center justify-between p-3 text-sm" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <button onClick={onFermer} className="min-h-11 px-2">✕ Fermer</button>
        <span className="tabular-nums text-white/70">{index + 1} / {n}</span>
        <div className="flex gap-1">
          {onCouverture && <button onClick={onCouverture} className="min-h-11 px-2">★ Couverture</button>}
          <button onClick={onSupprimer} className="min-h-11 px-2 text-red-300">Supprimer</button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {urls[index] ? (
          <img src={urls[index]} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-white/60">Chargement…</span>
        )}
        {n > 1 && (
          <>
            <button onClick={() => aller(-1)} className="absolute top-1/2 left-0 h-24 w-14 -translate-y-1/2 text-3xl" aria-label="Précédente">‹</button>
            <button onClick={() => aller(1)} className="absolute top-1/2 right-0 h-24 w-14 -translate-y-1/2 text-3xl" aria-label="Suivante">›</button>
          </>
        )}
      </div>
    </div>
  )
}
