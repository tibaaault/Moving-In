import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { majEdl } from '../db'
import {
  avancementEdl,
  COMPTEURS,
  CONSEILS_EDL,
  defauts,
  ETATS,
  lettreComplement,
  limiteComplement,
  PIECES_EDL,
  recapitulatif,
  type PieceEdl,
} from '../edl'
import type { Annonce, Edl, EdlPiece, EtatElement } from '../types'
import type { Ctx } from './contexte'
import { Champ, copier, Titre } from './kit'
import { GaleriePhotos } from './Photos'

function dateCourte(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

/**
 * L'état des lieux d'entrée, relevé par nous pendant le rendez-vous : il
 * sert à vérifier le document officiel avant de signer, et à demander un
 * complément dans les dix jours.
 */
export function EtatDesLieux({ ctx, annonce }: { ctx: Ctx; annonce: Annonce }) {
  const a = ctx.donnees.annonces.find((x) => x.id === annonce.id) ?? annonce
  const edl = a.edl ?? {}
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [conseils, setConseils] = useState(!edl.pieces)
  const [faits, total] = avancementEdl(edl)
  const liste = defauts(edl)
  const limite = limiteComplement(edl.fait_le)

  async function modifier(f: (e: Edl) => Edl) {
    setErreur(null)
    try {
      await majEdl(a.id, f)
      await ctx.recharger()
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  const majPiece = (id: string, f: (p: EdlPiece) => EdlPiece) =>
    modifier((e) => ({ ...e, pieces: { ...e.pieces, [id]: f(e.pieces?.[id] ?? {}) } }))

  return (
    <div>
      <h2 className="text-xl font-semibold">{a.titre || 'Notre logement'}</h2>
      <p className="mt-1 text-sm text-muted">{[a.adresse, a.ville].filter(Boolean).join(', ')}</p>

      <Card className="mt-4 !p-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted">Éléments vérifiés</span>
          <span className="tabular-nums">{faits}/{total}</span>
        </div>
        <div className="mt-2">
          <ProgressBar value={total ? faits / total : 0} />
        </div>
        <p className="mt-2 text-sm">
          {liste.length ? `${liste.length} défaut${liste.length > 1 ? 's' : ''} relevé${liste.length > 1 ? 's' : ''} : à faire écrire sur le document officiel.` : 'Aucun défaut relevé pour l’instant.'}
        </p>
      </Card>

      <button className="mt-3 text-sm text-accent" onClick={() => setConseils(!conseils)}>
        {conseils ? 'Masquer les conseils' : 'Comment bien faire l’état des lieux ?'}
      </button>
      {conseils && (
        <Card className="mt-2 !p-4">
          <ul className="space-y-2 text-sm leading-relaxed">
            {CONSEILS_EDL.map((c) => (
              <li key={c}>• {c}</li>
            ))}
          </ul>
        </Card>
      )}

      <Titre>Le rendez-vous</Titre>
      <Card className="space-y-3 !p-4">
        <ChampDiffere
          key={`date-${edl.fait_le ?? ''}`}
          label="Date de l’état des lieux"
          type="date"
          valeur={edl.fait_le ?? ''}
          immediat
          onSauver={(v) => void modifier((x) => ({ ...x, fait_le: v || undefined }))}
          aide={limite ? `Complément possible jusqu’au ${dateCourte(limite)} inclus.` : undefined}
        />
        <ChampDiffere
          label="Clés et badges remis"
          placeholder="ex. 3 clés porte, 1 badge, 1 télécommande parking"
          valeur={edl.cles ?? ''}
          onSauver={(v) => void modifier((x) => ({ ...x, cles: v || undefined }))}
        />
      </Card>

      <Titre>Compteurs</Titre>
      <Card className="space-y-3 !p-4">
        {COMPTEURS.map((c) => (
          <ChampDiffere
            key={c.id}
            label={c.label}
            aide={c.aide}
            placeholder="Index relevé"
            valeur={edl.compteurs?.[c.id] ?? ''}
            onSauver={(v) => void modifier((x) => ({ ...x, compteurs: { ...x.compteurs, [c.id]: v } }))}
          />
        ))}
        <p className="text-xs text-muted">Photographiez aussi chaque compteur dans la pièce où il se trouve.</p>
      </Card>

      <Titre>Pièce par pièce</Titre>
      <div className="space-y-2">
        {PIECES_EDL.map((p) => (
          <Piece
            key={p.id}
            ctx={ctx}
            annonce={a}
            piece={p}
            donnees={edl.pieces?.[p.id] ?? {}}
            ouverte={ouverte === p.id}
            onOuvrir={() => setOuverte(ouverte === p.id ? null : p.id)}
            majPiece={(f) => majPiece(p.id, f)}
          />
        ))}
      </div>
      {erreur && <p className="mt-2 text-sm text-wrong">{erreur}</p>}

      <Titre>Après</Titre>
      <Card className="space-y-2 !p-4">
        <p className="text-sm leading-relaxed text-muted">
          Comparez ce récapitulatif au document officiel avant de signer. Un défaut découvert ensuite ? Demandez à compléter
          l’état des lieux par lettre recommandée{limite ? `, au plus tard le ${dateCourte(limite)}` : ' dans les 10 jours'}.
        </p>
        <Copier label="Copier le récapitulatif" texte={recapitulatif(a)} />
        <Copier label="Copier la lettre de complément" texte={lettreComplement(a, ctx.donnees.membres)} />
      </Card>
    </div>
  )
}

function Piece({
  ctx,
  annonce,
  piece,
  donnees,
  ouverte,
  onOuvrir,
  majPiece,
}: {
  ctx: Ctx
  annonce: Annonce
  piece: PieceEdl
  donnees: EdlPiece
  ouverte: boolean
  onOuvrir: () => void
  majPiece: (f: (p: EdlPiece) => EdlPiece) => Promise<void>
}) {
  const vus = piece.elements.filter((e) => donnees.elements?.[e.id]?.etat).length
  const nbDefauts = piece.elements.filter((e) => {
    const etat = donnees.elements?.[e.id]?.etat
    return etat && etat !== 'bon'
  }).length

  const majElement = (id: string, patch: { etat?: EtatElement; note?: string }) =>
    majPiece((p) => ({ ...p, elements: { ...p.elements, [id]: { ...p.elements?.[id], ...patch } } }))

  return (
    <div className={`rounded-2xl border border-line bg-surface ${donnees.absente ? 'opacity-60' : ''}`}>
      <button className="flex min-h-14 w-full items-center gap-3 px-4 text-left" onClick={onOuvrir}>
        <span className="flex-1 font-medium">{piece.label}</span>
        <span className="text-xs text-muted tabular-nums">
          {donnees.absente
            ? 'pas dans ce logement'
            : `${vus}/${piece.elements.length}${nbDefauts ? ` · ${nbDefauts} défaut${nbDefauts > 1 ? 's' : ''}` : ''}${donnees.photos?.length ? ` · ${donnees.photos.length} 📷` : ''}`}
        </span>
        <span className="text-muted">{ouverte ? '▴' : '▾'}</span>
      </button>
      {ouverte && (
        <div className="border-t border-line px-4 pt-2 pb-4">
          <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={!!donnees.absente}
              onChange={(e) => {
                // Lire la valeur tout de suite : la mise à jour est asynchrone.
                const absente = e.target.checked
                void majPiece((p) => ({ ...p, absente }))
              }}
            />
            Pas de {piece.label.toLowerCase()} dans ce logement
          </label>
          {!donnees.absente && (
            <>
              <GaleriePhotos
                ctx={ctx}
                foyerId={annonce.foyer_id}
                annonceId={annonce.id}
                photos={donnees.photos ?? []}
                camera
                libelle="🖼️ Galerie"
                attente={{ piece: piece.id }}
                modifier={(f) => majPiece((p) => ({ ...p, photos: f(p.photos ?? []) }))}
              />
              <div className="mt-3 divide-y divide-line">
                {piece.elements.map((e) => {
                  const v = donnees.elements?.[e.id]
                  return (
                    <div key={e.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm">{e.label}</span>
                        <div className="flex shrink-0 gap-1">
                          {ETATS.map((t) => (
                            <button
                              key={t.id}
                              onClick={() => void majElement(e.id, { etat: v?.etat === t.id ? undefined : t.id })}
                              className={`min-h-9 rounded-full border px-2.5 text-xs ${
                                v?.etat === t.id
                                  ? t.id === 'bon'
                                    ? 'border-accent bg-accent-soft font-medium text-accent'
                                    : 'border-wrong bg-wrong-soft font-medium text-wrong'
                                  : 'border-line text-muted'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {v?.etat && v.etat !== 'bon' && (
                        <div className="mt-2">
                          <ChampDiffere
                            label="Le défaut"
                            placeholder="ex. trou de cheville à gauche de la fenêtre, tache au plafond"
                            valeur={v.note ?? ''}
                            onSauver={(note) => void majElement(e.id, { note })}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Champ texte enregistré quand on le quitte, pas à chaque lettre. */
function ChampDiffere({
  label,
  valeur,
  onSauver,
  placeholder,
  aide,
  type,
  immediat = false,
}: {
  label: string
  valeur: string
  onSauver: (v: string) => void
  placeholder?: string
  aide?: string
  type?: string
  /** Enregistrer à chaque changement (dates). */
  immediat?: boolean
}) {
  const [v, setV] = useState(valeur)
  return (
    <Champ
      label={label}
      aide={aide}
      type={type}
      placeholder={placeholder}
      value={v}
      onChange={(e) => {
        setV(e.target.value)
        if (immediat && e.target.value.trim() !== valeur) onSauver(e.target.value.trim())
      }}
      onBlur={() => !immediat && v.trim() !== valeur && onSauver(v.trim())}
    />
  )
}

function Copier({ texte, label }: { texte: string; label: string }) {
  const [copie, setCopie] = useState(false)
  return (
    <Button
      variant="ghost"
      className="w-full !min-h-11"
      onClick={() => {
        void copier(texte)
        setCopie(true)
        setTimeout(() => setCopie(false), 2000)
      }}
    >
      {copie ? 'Copié ✓' : label}
    </Button>
  )
}
