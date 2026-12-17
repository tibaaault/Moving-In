import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { estEncadree, loyerCC } from '../calcul'
import { doublon } from '../conseils'
import { creerAnnonce, geocoder, majAnnonce } from '../db'
import { signauxMefiance } from '../mefiance'
import { lireAnnonce, titreAuto } from '../parse'
import { CUISINES, DPE, PARKINGS, STATIONNEMENTS } from '../regles'
import type { Annonce, AnnonceSaisie } from '../types'
import type { Ctx } from './contexte'
import { Champ, ChampNombre, Choix, euros, Titre, Zone } from './kit'

const NON_MODIFIABLES = new Set([
  'id', 'foyer_id', 'created_by', 'created_at', 'updated_at', 'statut_le', 'photos', 'checklist', 'statut', 'visite_le',
  'edl', 'plan',
])

/**
 * Remplit la fiche à partir du texte d'une annonce : les cases vides, et
 * celles qu'une lecture précédente avait remplies (`auto`). Ce qui a été
 * saisi à la main n'est jamais écrasé.
 */
function remplir(f: AnnonceSaisie, texte: string, auto: string[] = []): { nouveau: AnnonceSaisie; remplis: string[] } {
  const extrait = lireAnnonce(texte)
  const nouveau: AnnonceSaisie = { ...f }
  const remplis: string[] = []
  for (const [k, v] of Object.entries(extrait) as [keyof AnnonceSaisie, unknown][]) {
    if (v == null || v === '') continue
    if (nouveau[k] == null || nouveau[k] === '' || auto.includes(k) || k === 'texte_source' || k === 'titre') {
      ;(nouveau as Record<string, unknown>)[k] = v
      if (k !== 'texte_source' && k !== 'titre') remplis.push(k)
    }
  }
  return { nouveau, remplis }
}

const pressePapiers = typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function'

/** Création (sans `annonce`) ou modification d'une annonce. */
export function Fiche({
  ctx,
  annonce,
  partage,
  onFini,
}: {
  ctx: Ctx
  annonce?: Annonce
  /** Texte reçu par le bouton « Partager » d'une autre application. */
  partage?: string
  onFini: (a: Annonce | null) => void
}) {
  const [depart] = useState(() => (partage ? remplir(annonce ?? {}, partage) : null))
  const [f, setF] = useState<AnnonceSaisie>(depart?.nouveau ?? annonce ?? {})
  const [texte, setTexte] = useState(partage ?? '')
  const [lu, setLu] = useState<string[] | null>(depart?.remplis ?? null)
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const maj = (patch: AnnonceSaisie) => {
    setF((x) => ({ ...x, ...patch }))
    // Corrigé à la main : une prochaine lecture n'y touchera plus.
    setLu((l) => l && l.filter((k) => !(k in patch)))
  }
  const mefiance = signauxMefiance({
    texte_source: f.texte_source ?? (texte.trim() || null),
    notes: f.notes ?? null,
    loyer_hc: f.loyer_hc ?? null,
    surface: f.surface ?? null,
    loyer_ref_majore: f.loyer_ref_majore ?? null,
  })
  const deja = doublon({ ...f, titre: f.titre?.trim() || titreAuto(f) }, ctx.donnees.annonces, annonce?.id)

  function lire(source = texte) {
    const { nouveau, remplis } = remplir(f, source, lu ?? [])
    setF(nouveau)
    setLu(remplis)
  }

  async function coller() {
    try {
      const colle = (await navigator.clipboard.readText()).trim()
      if (!colle) return setErreur('Le presse-papiers est vide : copiez d’abord le texte de l’annonce.')
      const tout = texte.trim() ? `${texte.trim()}\n${colle}` : colle
      setTexte(tout)
      lire(tout)
    } catch {
      setErreur('Le téléphone n’a pas autorisé la lecture du presse-papiers : collez le texte dans la case.')
    }
  }

  async function enregistrer() {
    setBusy(true)
    setErreur(null)
    try {
      const donnees: AnnonceSaisie = { ...f, titre: f.titre?.trim() || titreAuto(f) }
      // Localiser l'annonce si l'adresse a changé : c'est ce qui permet les trajets.
      const lieu = [f.adresse, f.ville].filter(Boolean).join(', ')
      const avant = annonce ? [annonce.adresse, annonce.ville].filter(Boolean).join(', ') : ''
      if (lieu && (lieu !== avant || annonce?.lat == null)) {
        const g = await geocoder(lieu)
        donnees.lat = g?.lat ?? null
        donnees.lon = g?.lon ?? null
      } else if (!lieu) {
        donnees.lat = null
        donnees.lon = null
      }
      if (annonce) {
        // N'envoyer que ce qui a changé : on n'écrase pas le statut, les
        // photos ou la check-list que l'autre a pu modifier entre-temps.
        const patch: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(donnees)) {
          if (NON_MODIFIABLES.has(k)) continue
          if (JSON.stringify(v ?? null) !== JSON.stringify((annonce as unknown as Record<string, unknown>)[k] ?? null)) patch[k] = v
        }
        if (Object.keys(patch).length) await majAnnonce(annonce.id, patch as AnnonceSaisie)
        await ctx.recharger()
        onFini({ ...annonce, ...donnees } as Annonce)
      } else {
        const cree = await creerAnnonce(ctx.donnees.foyer.id, ctx.user.id, donnees)
        ctx.notifier({
          titre: `${ctx.moi.prenom} a ajouté une annonce`,
          texte: [cree.titre, loyerCC(cree) != null ? `${euros(loyerCC(cree))} CC` : null].filter(Boolean).join(' · '),
          annonceId: cree.id,
          tag: `annonce-${cree.id}`,
        })
        await ctx.recharger()
        onFini(cree)
      }
    } catch (err) {
      setErreur((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {!annonce && (
        <Card className="space-y-3">
          <Zone
            label="Collez le texte de l’annonce (et son lien)"
            valeur={texte}
            onChange={setTexte}
            lignes={6}
            placeholder="Sélectionnez tout le texte de l’annonce sur le site, copiez, collez ici."
          />
          {partage && (
            <p className="text-xs text-muted">
              Reçu par « Partager ». Le partage ne contient souvent que le titre et le lien : collez aussi la description pour compléter.
            </p>
          )}
          <div className="flex gap-2">
            {pressePapiers && (
              <Button variant="ghost" className="flex-1" onClick={() => void coller()}>
                📋 Coller
              </Button>
            )}
            <Button variant="ghost" className="flex-[2]" disabled={!texte.trim()} onClick={() => lire()}>
              Remplir la fiche
            </Button>
          </div>
          {lu && (
            <p className="text-sm text-muted">
              {lu.length
                ? `${lu.length} informations trouvées. Vérifiez et complétez ci-dessous.`
                : 'Rien trouvé : remplissez la fiche à la main.'}
            </p>
          )}
        </Card>
      )}

      {mefiance.length > 0 && (
        <div role="alert" className="rounded-2xl border-2 border-wrong p-4 text-sm">
          <div className="font-semibold text-wrong">{mefiance.some((s) => s.arnaque) ? '🚩 Ça ressemble à une arnaque' : '🚩 À vérifier'}</div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {mefiance.map((s) => (
              <li key={s.id}>{s.texte}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Aucun paiement avant d’avoir visité et signé le bail. Un doute : signalez l’annonce au site.</p>
        </div>
      )}

      <Titre>L’annonce</Titre>
      <div className="space-y-3">
        <Champ label="Titre" placeholder={titreAuto(f)} value={f.titre ?? ''} onChange={(e) => maj({ titre: e.target.value })} />
        <Champ label="Lien" type="url" value={f.url ?? ''} onChange={(e) => maj({ url: e.target.value || null })} />
        <Champ
          label="Adresse ou rue"
          aide="Même approximative (« rue de la Monnaie ») : elle sert à calculer vos trajets."
          value={f.adresse ?? ''}
          onChange={(e) => maj({ adresse: e.target.value || null })}
        />
        <Champ label="Ville" value={f.ville ?? ''} onChange={(e) => maj({ ville: e.target.value || null })} />
        <Champ label="Contact (agence, propriétaire, téléphone)" value={f.contact ?? ''} onChange={(e) => maj({ contact: e.target.value || null })} />
      </div>

      <Titre>Prix</Titre>
      <div className="grid grid-cols-2 gap-3">
        <ChampNombre label="Loyer hors charges" suffixe="€" valeur={f.loyer_hc} onChange={(v) => maj({ loyer_hc: v })} />
        <ChampNombre label="Charges" suffixe="€" valeur={f.charges} onChange={(v) => maj({ charges: v })} />
        <ChampNombre label="Dépôt de garantie" suffixe="€" valeur={f.depot} onChange={(v) => maj({ depot: v })} />
        <ChampNombre label="Frais d’agence" suffixe="€" valeur={f.frais_agence} onChange={(v) => maj({ frais_agence: v })} />
      </div>
      {estEncadree(f.ville ?? null) && (
        <ChampNombre
          label="Loyer de référence majoré"
          suffixe="€/m²"
          aide="Obligatoire dans les annonces à Lille, Lomme et Hellemmes : il sert à vérifier l’encadrement des loyers."
          valeur={f.loyer_ref_majore}
          onChange={(v) => maj({ loyer_ref_majore: v })}
        />
      )}

      <Titre>Le logement</Titre>
      <div className="grid grid-cols-2 gap-3">
        <ChampNombre label="Surface" suffixe="m²" valeur={f.surface} onChange={(v) => maj({ surface: v })} />
        <ChampNombre label="Pièces" valeur={f.pieces} onChange={(v) => maj({ pieces: v == null ? null : Math.round(v) })} />
        <Champ label="Étage" value={f.etage ?? ''} onChange={(e) => maj({ etage: e.target.value || null })} />
        <Champ label="Chauffage" value={f.chauffage ?? ''} onChange={(e) => maj({ chauffage: e.target.value || null })} />
      </div>
      <Choix
        label="Meublé ?"
        options={[{ id: false, label: 'Non meublé' }, { id: true, label: 'Meublé' }]}
        valeur={f.meuble}
        onChange={(v) => maj({ meuble: v })}
      />
      <Choix label="DPE" options={DPE.map((d) => ({ id: d, label: d }))} valeur={f.dpe} onChange={(v) => maj({ dpe: v })} />
      <Choix label="Balcon ou terrasse" options={[{ id: true, label: 'Oui' }, { id: false, label: 'Non' }]} valeur={f.balcon} onChange={(v) => maj({ balcon: v })} />
      <Choix label="Ascenseur" options={[{ id: true, label: 'Oui' }, { id: false, label: 'Non' }]} valeur={f.ascenseur} onChange={(v) => maj({ ascenseur: v })} />
      <Choix label="Cuisine" options={CUISINES} valeur={f.cuisine} onChange={(v) => maj({ cuisine: v })} />
      <Choix label="Parking" options={PARKINGS} valeur={f.parking} onChange={(v) => maj({ parking: v, ...(v === 'aucun' ? { parking_prix: null } : {}) })} />
      {f.parking && f.parking !== 'aucun' && (
        <ChampNombre
          label="Parking loué en plus du loyer"
          suffixe="€/mois"
          aide="Laissez vide s’il est compris dans le loyer. Compté dans le budget et le coût réel."
          valeur={f.parking_prix}
          onChange={(v) => maj({ parking_prix: v })}
        />
      )}
      <Choix label="Se garer dans la rue" options={STATIONNEMENTS} valeur={f.stationnement} onChange={(v) => maj({ stationnement: v })} />
      <Champ label="Disponible le" type="date" value={f.disponible_le ?? ''} onChange={(e) => maj({ disponible_le: e.target.value || null })} />

      <Zone label="Notes" valeur={f.notes ?? ''} onChange={(v) => maj({ notes: v || null })} lignes={3} />

      {deja && (
        <p className="rounded-xl bg-wrong-soft p-3 text-sm text-wrong">
          Cette annonce ressemble à « {deja.titre || 'Sans titre'} », déjà enregistrée. Vérifiez avant de l’ajouter une seconde fois.
        </p>
      )}
      {erreur && <p className="text-sm text-wrong">{erreur}</p>}
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" className="flex-1" onClick={() => onFini(annonce ?? null)} disabled={busy}>
          Annuler
        </Button>
        <Button className="flex-1" onClick={enregistrer} disabled={busy}>
          {busy ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </div>
    </div>
  )
}
