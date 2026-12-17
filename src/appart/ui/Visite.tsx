import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import { majAnnonce } from '../db'
import { CHECKLIST, CRITERES, MESURES } from '../regles'
import type { Annonce, Avis } from '../types'
import type { Ctx } from './contexte'
import { Case, Champ, Etoiles, Titre, Zone } from './kit'
import { Galerie } from './Photos'
import { BoutonBoussole } from './Boussole'
import { nomCap } from '../soleil'
import { bruits, quartierGarde } from '../quartier'

function fraiche(ctx: Ctx, a: Annonce): Annonce {
  return ctx.donnees.annonces.find((x) => x.id === a.id) ?? a
}

/** Les cases de la visite. Ce qu'on coche ici s'ajoute à ce que l'autre coche en même temps. */
export function ChecklistVisite({ ctx, annonce, mesures = false }: { ctx: Ctx; annonce: Annonce; mesures?: boolean }) {
  const a = fraiche(ctx, annonce)
  const [local, setLocal] = useState<Record<string, boolean | string>>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const checklist = { ...(a.checklist ?? {}), ...local }

  async function cocher(id: string, v: boolean | string) {
    setLocal((x) => ({ ...x, [id]: v }))
    setErreur(null)
    try {
      // Seule la case touchée est envoyée, réunie en base avec celles de l'autre.
      await ctx.ecrire({ type: 'checklist', annonceId: a.id, valeurs: { [id]: v } })
    } catch (e) {
      setErreur((e as Error).message)
    }
  }

  const faits = CHECKLIST.flatMap((g) => g.items).filter((it) => checklist[it.id] === true).length
  const total = CHECKLIST.flatMap((g) => g.items).length

  return (
    <>
      {CHECKLIST.map((g) => (
        <div key={g.groupe}>
          <Titre droite={g === CHECKLIST[0] ? <span className="text-xs text-muted">{faits}/{total}</span> : undefined}>
            Visite · {g.groupe}
          </Titre>
          <Card className="!px-4 !py-2">
            {g.items.map((it) => (
              <Case key={it.id} coche={checklist[it.id] === true} onChange={(v) => void cocher(it.id, v)}>
                {it.label}
              </Case>
            ))}
          </Card>
        </div>
      ))}
      {mesures && (
        <>
          <Titre>Mesures</Titre>
          <Card className="space-y-3 !p-4">
            {MESURES.map((m) => (
              <div key={m.id}>
                <Mesure
                  key={m.id + String(checklist[m.id] ?? '')}
                  label={m.label}
                  aide={m.aide}
                  exemple={m.exemple}
                  valeur={typeof checklist[m.id] === 'string' ? (checklist[m.id] as string) : ''}
                  onSauver={(v) => void cocher(m.id, v)}
                />
                {m.id === 'm_exposition' && (
                  <div className="mt-1.5">
                    <BoutonBoussole onCap={(deg) => void cocher(m.id, `${nomCap(deg).label} (${deg}°)`)} />
                  </div>
                )}
              </div>
            ))}
          </Card>
        </>
      )}
      {erreur && <p className="mt-2 text-sm text-wrong">{erreur}</p>}
    </>
  )
}

function Mesure({
  label,
  aide,
  exemple = 'ex. 3,20 m ou 140 × 120',
  valeur,
  onSauver,
}: {
  label: string
  aide?: string
  exemple?: string
  valeur: string
  onSauver: (v: string) => void
}) {
  const [v, setV] = useState(valeur)
  return (
    <Champ
      label={label}
      aide={aide}
      placeholder={exemple}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== valeur && onSauver(v.trim())}
    />
  )
}

/** Les mesures déjà relevées, en lecture. */
export function MesuresRelevees({ annonce }: { annonce: Annonce }) {
  const relevees = MESURES.filter((m) => typeof annonce.checklist?.[m.id] === 'string' && annonce.checklist[m.id])
  if (!relevees.length) return null
  return (
    <>
      <Titre>Mesures relevées</Titre>
      <Card className="!p-4">
        {relevees.map((m) => (
          <div key={m.id} className="flex justify-between gap-3 py-1 text-sm">
            <span className="text-muted">{m.label}</span>
            <span className="text-right tabular-nums">{annonce.checklist[m.id] as string}</span>
          </div>
        ))}
      </Card>
    </>
  )
}

export function MonAvis({ ctx, annonce }: { ctx: Ctx; annonce: Annonce }) {
  const { foyer, avis } = ctx.donnees
  const initial: Avis = avis.find((v) => v.annonce_id === annonce.id && v.user_id === ctx.user.id) ?? {
    annonce_id: annonce.id, user_id: ctx.user.id, foyer_id: foyer.id, notes: {}, commentaire: null,
  }
  const [monAvis, setMonAvis] = useState(initial)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enregistre, setEnregistre] = useState(false)

  async function sauver(v: Avis): Promise<'envoye' | 'attente' | false> {
    setErreur(null)
    try {
      return await ctx.ecrire({ type: 'avis', avis: v })
    } catch (e) {
      setErreur((e as Error).message)
      return false
    }
  }

  function noter(critere: string, n: number) {
    const v = { ...monAvis, notes: { ...monAvis.notes, [critere]: n } }
    setMonAvis(v)
    void sauver(v)
  }

  return (
    <>
      <Titre>Mon avis</Titre>
      <Card className="space-y-2 !p-4">
        {CRITERES.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-2">
            <span className="text-sm">{c.label}</span>
            <Etoiles valeur={monAvis.notes[c.id]} onChange={(n) => noter(c.id, n)} />
          </div>
        ))}
        <Zone
          label="Mon commentaire"
          valeur={monAvis.commentaire ?? ''}
          lignes={2}
          onChange={(v) => {
            setEnregistre(false)
            setMonAvis({ ...monAvis, commentaire: v || null })
          }}
        />
        <Button
          variant="ghost"
          className="w-full !min-h-11"
          onClick={() =>
            void sauver(monAvis).then((ok) => {
              if (!ok) return
              setEnregistre(true)
              // Sans réseau, pas de notification : l'avis apparaîtra chez l'autre à l'envoi.
              if (ok === 'envoye' && monAvis.commentaire)
                ctx.notifier({
                  titre: `L’avis de ${ctx.moi.prenom}`,
                  texte: `${annonce.titre} : « ${monAvis.commentaire.slice(0, 120)} »`,
                  annonceId: annonce.id,
                  tag: `avis-${annonce.id}-${ctx.user.id}`,
                })
            })
          }
        >
          {enregistre ? 'Enregistré ✓' : 'Enregistrer mon commentaire'}
        </Button>
        {erreur && <p className="text-sm text-wrong">{erreur}</p>}
      </Card>
    </>
  )
}

export function NotesCommunes({ ctx, annonce }: { ctx: Ctx; annonce: Annonce }) {
  const a = fraiche(ctx, annonce)
  const [notes, setNotes] = useState(a.notes ?? '')
  const [erreur, setErreur] = useState<string | null>(null)
  return (
    <>
      <Titre>Notes communes</Titre>
      <Zone label="Ce qu’on a appris, les réponses du propriétaire…" valeur={notes} onChange={setNotes} lignes={4} />
      <Button
        variant="ghost"
        className="mt-2 w-full !min-h-11"
        disabled={notes === (a.notes ?? '')}
        onClick={async () => {
          setErreur(null)
          try {
            await ctx.ecrire({ type: 'notes', annonceId: a.id, notes: notes || null })
          } catch (e) {
            setErreur((e as Error).message)
          }
        }}
      >
        Enregistrer les notes
      </Button>
      {erreur && <p className="mt-2 text-sm text-wrong">{erreur}</p>}
    </>
  )
}

/**
 * Pendant la visite, sur le téléphone : photos, questions, cases à cocher,
 * mesures et avis, sans rien d'autre à l'écran.
 */
/** Ce qui peut faire du bruit près du logement (vu dans « Autour ») : à écouter sur place. */
function AEcouter({ annonce: a }: { annonce: Annonce }) {
  const q = a.lat != null && a.lon != null ? quartierGarde(a.lat, a.lon) : null
  const liste = q ? bruits(q) : []
  if (!liste.length) return null
  return (
    <Card className="mt-3 !p-4">
      <div className="text-sm font-medium">À écouter sur place</div>
      <ul className="mt-1 space-y-1.5">
        {liste.map((b) => (
          <li key={b.texte} className="text-sm">
            <span aria-hidden>{b.icone}</span> {b.texte}
            <div className="text-xs text-muted">{b.conseil}</div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Visite({ ctx, annonce, onFini }: { ctx: Ctx; annonce: Annonce; onFini: () => void }) {
  const a = fraiche(ctx, annonce)
  const lieu = [a.adresse, a.ville].filter(Boolean).join(', ')
  const avant: Annonce['statut'][] = ['a_contacter', 'contacte', 'visite_prevue']

  async function terminer() {
    if (avant.includes(a.statut)) {
      try {
        await majAnnonce(a.id, { statut: 'visite' })
        ctx.notifier({ titre: `${ctx.moi.prenom} a terminé la visite`, texte: a.titre, annonceId: a.id, tag: `statut-${a.id}` })
        await ctx.recharger()
      } catch {
        // Hors ligne : le statut se changera depuis la fiche.
      }
    }
    onFini()
  }

  return (
    <div>
      <h2 className="text-xl font-semibold">{a.titre || 'Sans titre'}</h2>
      {lieu && (
        <a
          className="mt-1 inline-block text-sm text-accent underline"
          target="_blank"
          rel="noreferrer"
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieu)}`}
        >
          {lieu} ↗
        </a>
      )}
      {a.contact && <p className="mt-1 text-sm text-muted">Contact : {a.contact}</p>}

      <AEcouter annonce={a} />

      <Galerie ctx={ctx} annonce={a} camera />

      <ChecklistVisite ctx={ctx} annonce={a} mesures />
      <MonAvis ctx={ctx} annonce={a} />
      <NotesCommunes ctx={ctx} annonce={a} />

      <Button className="mt-8 w-full" onClick={() => void terminer()}>
        Visite terminée
      </Button>
    </div>
  )
}
