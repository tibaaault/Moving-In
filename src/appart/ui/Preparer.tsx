import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { trajet } from '../calcul'
import { aides, lettre, piecesDossier } from '../conseils'
import { majMembre, majReglages } from '../db'
import { AGENCES, ARNAQUES, CONSEILS, FILTRES, lienBienici, lienLeboncoin, RECHERCHES, SECTEURS, SITES, type Secteur, type Site } from '../guide'
import { BUDGET_MAX, INTERDITS, TACHES } from '../regles'
import type { Membre } from '../types'
import type { Ctx } from './contexte'
import { Case, copier, Titre } from './kit'
import { Bail } from './Bail'
import { Cartons } from './Cartons'
import { Deco } from './Deco'
import { JourJ } from './JourJ'
import { Meubler } from './Meubler'

import { dateCourte, echeanceTache, entreeVisee, dateMoyenne, aujourdhui, type Section } from '../etapes'

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'dossier', label: 'Dossier' },
  { id: 'aides', label: 'Aides' },
  { id: 'chercher', label: 'Chercher' },
  { id: 'secteurs', label: 'Secteurs' },
  { id: 'bail', label: 'Bail' },
  { id: 'demenagement', label: 'Déménagement' },
  { id: 'cartons', label: 'Cartons' },
  { id: 'jourj', label: 'Jour J' },
  { id: 'meubler', label: 'Meubler' },
  { id: 'deco', label: 'Idées déco' },
]

export function Preparer({ ctx, section, onSection, onEssai }: { ctx: Ctx; section: Section; onSection: (s: Section) => void; onEssai: (inspiration?: string) => void }) {
  const setSection = onSection
  return (
    <div>
      <div className="-mx-5 mb-2 flex gap-2 overflow-x-auto px-5 pb-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${
              section === s.id ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {section === 'dossier' && <Dossier ctx={ctx} />}
      {section === 'aides' && <Aides ctx={ctx} />}
      {section === 'chercher' && <Chercher ctx={ctx} />}
      {section === 'secteurs' && <Secteurs ctx={ctx} />}
      {section === 'bail' && <Bail ctx={ctx} />}
      {section === 'demenagement' && <Demenagement ctx={ctx} />}
      {section === 'cartons' && <Cartons ctx={ctx} />}
      {section === 'jourj' && <JourJ ctx={ctx} />}
      {section === 'meubler' && <Meubler ctx={ctx} onEssai={() => onEssai()} />}
      {section === 'deco' && <Deco ctx={ctx} onEssayer={(id) => onEssai(id)} />}
    </div>
  )
}

function Copier({ texte, label }: { texte: string; label: string }) {
  const [copie, setCopie] = useState(false)
  return (
    <Button
      variant="ghost"
      className="mt-3 w-full !min-h-11"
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

function avancement(m: Membre): [number, number] {
  const pieces = piecesDossier(m.situation?.contrat, m.situation?.moins30)
  return [pieces.filter((p) => m.dossier?.[p.id]).length, pieces.length]
}

function Dossier({ ctx }: { ctx: Ctx }) {
  const { membres, foyer } = ctx.donnees
  const [dossier, setDossier] = useState(ctx.moi.dossier ?? {})
  const [erreur, setErreur] = useState<string | null>(null)
  const pieces = piecesDossier(ctx.moi.situation?.contrat, ctx.moi.situation?.moins30)

  async function cocher(id: string, v: boolean) {
    const d = { ...dossier, [id]: v }
    setDossier(d)
    try {
      await majMembre(foyer.id, ctx.user.id, { dossier: d })
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  const texte = lettre(membres, foyer.reglages)
  const sansSituation = membres.filter((m) => !m.situation?.contrat)

  return (
    <div>
      {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}
      {!ctx.moi.situation?.contrat && (
        <p className="mb-3 rounded-xl bg-accent-soft p-3 text-sm text-accent">
          Indiquez votre contrat dans l’onglet « Nous » : la liste des pièces s’adapte (CDI, alternance…).
        </p>
      )}
      <Titre droite={<span className="text-xs text-muted">{pieces.filter((p) => dossier[p.id]).length}/{pieces.length}</span>}>
        Mon dossier
      </Titre>
      <Card className="!px-4 !py-2">
        {pieces.map((p) => (
          <Case key={p.id} coche={dossier[p.id] === true} onChange={(v) => void cocher(p.id, v)} aide={p.aide}>
            {p.label}
          </Case>
        ))}
      </Card>
      {membres
        .filter((m) => m.user_id !== ctx.user.id)
        .map((m) => {
          const [n, total] = avancement(m)
          return (
            <div key={m.user_id} className="mt-3">
              <div className="flex justify-between text-sm">
                <span>Dossier de {m.prenom}</span>
                <span className="text-muted">{n}/{total}</span>
              </div>
              <div className="mt-1"><ProgressBar value={n / total} /></div>
            </div>
          )
        })}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a className="text-accent underline" target="_blank" rel="noreferrer" href="https://www.dossierfacile.logement.gouv.fr/">DossierFacile ↗</a>
        <a className="text-accent underline" target="_blank" rel="noreferrer" href="https://www.visale.fr/">Visale ↗</a>
      </div>

      <Titre>Lettre de présentation</Titre>
      <Card className="!p-4">
        {sansSituation.length > 0 && (
          <p className="mb-3 text-xs text-muted">
            Elle se complète toute seule quand chacun a renseigné son contrat et son employeur dans « Nous »
            (manque : {sansSituation.map((m) => m.prenom).join(', ')}).
          </p>
        )}
        <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap">{texte}</pre>
        <Copier texte={texte} label="Copier la lettre" />
        <p className="mt-2 text-xs text-muted">
          Remplacez les [crochets]. Chaque annonce a aussi son message prêt à envoyer, dans sa fiche.
        </p>
      </Card>

      <Titre>Ce qu’on ne peut pas vous demander</Titre>
      <Card className="!p-4">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {INTERDITS.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p className="mt-2 text-xs text-muted">Décret n° 2015-1437.</p>
      </Card>
    </div>
  )
}

function Aides({ ctx }: { ctx: Ctx }) {
  const liste = aides(ctx.donnees.membres)
  const incomplet = ctx.donnees.membres.some((m) => !m.situation?.contrat || m.situation?.moins30 == null)
  return (
    <div className="space-y-3">
      {incomplet && (
        <p className="rounded-xl bg-accent-soft p-3 text-sm text-accent">
          Renseignez votre contrat et votre âge dans « Nous » : la liste se calcule d’après votre situation.
        </p>
      )}
      {liste.map((a) => (
        <Card key={a.id} className="!p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-semibold">{a.titre}</div>
              <div className="text-xs text-muted">Pour : {a.pour}</div>
            </div>
            <span
              className={`shrink-0 rounded-lg px-2 py-1 text-xs font-medium ${
                a.verdict === 'oui' ? 'bg-accent-soft text-accent' : 'bg-line text-muted'
              }`}
            >
              {a.verdict === 'oui' ? 'Éligible' : 'À vérifier'}
            </span>
          </div>
          <p className="mt-2 text-sm">{a.resume}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            {a.details.map((d) => <li key={d}>{d}</li>)}
          </ul>
          <a className="mt-2 inline-block text-sm text-accent underline" target="_blank" rel="noreferrer" href={a.lien}>
            En savoir plus ↗
          </a>
        </Card>
      ))}
      <p className="text-xs text-muted">
        Règles d’Action Logement et de la CAF vérifiées en décembre 2026 ; les montants et plafonds
        évoluent, le site officiel fait foi.
      </p>
    </div>
  )
}

function Chercher({ ctx }: { ctx: Ctx }) {
  const max = ctx.donnees.foyer.reglages.budgetMax ?? BUDGET_MAX
  const [choisis, setChoisis] = useState<string[]>(SECTEURS.map((s) => s.id))
  const communes = SECTEURS.filter((s) => choisis.includes(s.id)).flatMap((s) => s.communes)
  return (
    <div>
      <Titre>Recherche prête</Titre>
      <Card className="!p-4">
        <p className="text-sm leading-relaxed">
          Leboncoin, déjà filtré : location non meublée, 2 pièces ou plus, jusqu’à <strong>{max} €</strong> par mois, dans :
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SECTEURS.map((s) => {
            const actif = choisis.includes(s.id)
            return (
              <button
                key={s.id}
                onClick={() => setChoisis(actif ? choisis.filter((x) => x !== s.id) : [...choisis, s.id])}
                className={`rounded-full border px-3 py-1.5 text-sm ${actif ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}
              >
                {s.nom}
              </button>
            )
          })}
        </div>
        <a
          href={communes.length ? lienLeboncoin({ communes, loyerMax: max }) : undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!communes.length}
          className={`mt-3 flex min-h-12 items-center justify-center rounded-xl bg-accent px-4 font-medium text-paper ${communes.length ? '' : 'pointer-events-none opacity-50'}`}
        >
          Voir les annonces sur Leboncoin ↗
        </a>
        <p className="mt-2 text-xs text-muted">
          Sur la page de résultats, vérifiez les filtres puis enregistrez la recherche (« Sauvegarder la recherche ») : Leboncoin
          vous préviendra à chaque nouvelle annonce. Le budget vient de l’onglet « Budget ».
        </p>
        {communes.length > 0 && (
          <div className="mt-3 border-t border-line pt-3">
            <div className="text-sm">Sur Bien’ici (appartements jusqu’à {max} €, une commune par lien) :</div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {[...new Set(communes)].map((c) => (
                <a key={c} href={lienBienici(c, max)} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
                  {c.split('_')[0]} ↗
                </a>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">Cochez « non meublé » dans les filtres de Bien’ici. Pour tout réunir dans une seule alerte : Jinka.</p>
          </div>
        )}
      </Card>

      <Titre>Les filtres à mettre partout</Titre>
      <Card className="!p-4">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {FILTRES.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <p className="mt-2 text-xs text-muted">Puis copiez le texte des annonces intéressantes dans « Annonces » : la fiche se remplit seule.</p>
      </Card>

      <Titre>Où chercher</Titre>
      <ListeSites sites={SITES} />

      <Titre>Agences du Vieux-Lille</Titre>
      <p className="-mt-1 mb-2 text-sm text-muted">
        Les T2 avec parking partent souvent avant d’arriver sur les grands sites : appelez pour laisser vos critères
        (non meublé, place de parking, entrée en janvier ou février, {max} € charges comprises maximum).
      </p>
      <ListeSites sites={AGENCES} />

      <Titre>Recherches déjà ciblées</Titre>
      <ListeSites sites={RECHERCHES} />

      <Titre>Pour décrocher l’appart</Titre>
      <Card className="!p-4">
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {CONSEILS.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </Card>

      <Titre>Arnaques : les signaux</Titre>
      <Card className="!p-4">
        <ul className="space-y-2 text-sm">
          {ARNAQUES.map((c) => <li key={c}>🚩 {c}</li>)}
        </ul>
      </Card>
    </div>
  )
}

function CarteSecteur({ s, membres, max }: { s: Secteur; membres: Membre[]; max: number }) {
  const trajets = membres.filter((m) => m.travail).map((m) => ({ m, t: trajet(s, m.travail!) }))
  return (
    <Card className="!p-4">
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-semibold">{s.nom}</div>
        {s.encadre && <span className="text-xs text-muted">loyers encadrés</span>}
      </div>
      <p className="mt-1 text-sm">{s.resume}</p>
      {trajets.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
          {trajets.map(({ m, t }) => (
            <span key={m.user_id}>
              🚗 {m.prenom} {t.reel ? '' : '≈ '}
              {t.voiture} min · 🚲 {t.velo} min
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <ul className="space-y-1">
          {s.plus.map((x) => <li key={x}>➕ {x}</li>)}
        </ul>
        <ul className="space-y-1">
          {s.moins.map((x) => <li key={x}>➖ {x}</li>)}
        </ul>
      </div>
      <p className="mt-3 text-sm"><span className="text-muted">Transports :</span> {s.transports}</p>
      <p className="mt-1 text-sm"><span className="text-muted">Se garer :</span> {s.stationnement}</p>
      <a
        className="mt-3 inline-block text-sm font-medium text-accent"
        href={lienLeboncoin({ communes: s.communes, loyerMax: max })}
        target="_blank"
        rel="noreferrer"
      >
        Annonces du secteur sur Leboncoin ↗
      </a>
    </Card>
  )
}

function Secteurs({ ctx }: { ctx: Ctx }) {
  const { membres, foyer } = ctx.donnees
  const max = foyer.reglages.budgetMax ?? BUDGET_MAX
  const sansTravail = membres.every((m) => !m.travail)
  return (
    <div>
      {sansTravail && (
        <p className="mb-3 rounded-xl bg-accent-soft p-3 text-sm text-accent">
          Ajoutez vos lieux de travail dans « Nous » pour voir le temps de trajet depuis chaque secteur.
        </p>
      )}
      <Titre>Vos secteurs</Titre>
      <div className="space-y-3">
        {SECTEURS.filter((s) => s.type === 'vise').map((s) => <CarteSecteur key={s.id} s={s} membres={membres} max={max} />)}
      </div>
      <Titre>À considérer aussi</Titre>
      <p className="mb-2 text-sm text-muted">
        Vous travaillez tous les deux à Villeneuve-d’Ascq : ces secteurs raccourcissent les trajets et
        facilitent le stationnement.
      </p>
      <div className="space-y-3">
        {SECTEURS.filter((s) => s.type === 'suggestion').map((s) => <CarteSecteur key={s.id} s={s} membres={membres} max={max} />)}
      </div>
      <p className="mt-3 text-xs text-muted">Repères généraux et ordres de grandeur : rien ne remplace une visite le soir et le week-end.</p>
    </div>
  )
}

function Demenagement({ ctx }: { ctx: Ctx }) {
  const { foyer, annonces, membres } = ctx.donnees
  const [local, setLocal] = useState<Record<string, boolean>>({})
  const taches = { ...(foyer.reglages.taches ?? {}), ...local }
  const [erreur, setErreur] = useState<string | null>(null)
  const entree = entreeVisee(annonces, foyer.reglages)
  const jour = aujourdhui()

  async function cocher(id: string, v: boolean) {
    setLocal((x) => ({ ...x, [id]: v }))
    try {
      await majReglages(foyer.id, (r) => ({ ...r, taches: { ...r.taches, [id]: v } }))
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  function aide(id: string, texte?: string) {
    const echeance = taches[id] ? null : echeanceTache(id, entree.date, membres)
    if (!echeance && !texte) return undefined
    const retard = echeance != null && echeance < jour
    return (
      <>
        {echeance && (
          <span className={retard ? 'font-semibold text-wrong' : 'text-accent'}>
            {retard ? 'En retard : ' : 'Avant le '}
            {dateCourte(echeance)}
          </span>
        )}
        {echeance && texte && ' · '}
        {texte}
      </>
    )
  }

  const total = TACHES.reduce((s, g) => s + g.items.length, 0)
  const faites = TACHES.reduce((s, g) => s + g.items.filter((i) => taches[i.id]).length, 0)
  return (
    <div>
      {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}
      <Titre droite={<span className="text-xs text-muted">{faites}/{total}</span>}>Notre déménagement</Titre>
      <ProgressBar value={faites / total} />
      <p className="mt-2 text-xs leading-relaxed text-muted">
        {entree.source === 'fenetre'
          ? `Dates calculées pour une entrée le ${dateMoyenne(entree.date)}, début de notre fenêtre. Elles se recaleront sur l’annonce acceptée.`
          : `Dates calculées pour une entrée le ${dateMoyenne(entree.date)}${entree.annonce?.titre ? ` (${entree.annonce.titre})` : ''}.`}
      </p>
      {TACHES.map((g) => (
        <div key={g.groupe} className="mt-3">
          <div className="text-sm font-medium">{g.groupe}</div>
          <Card className="mt-1 !px-4 !py-2">
            {g.items.map((it) => (
              <Case key={it.id} coche={taches[it.id] === true} onChange={(v) => void cocher(it.id, v)} aide={aide(it.id, it.aide)}>
                {it.label}
              </Case>
            ))}
          </Card>
        </div>
      ))}
    </div>
  )
}

function ListeSites({ sites }: { sites: Site[] }) {
  return (
    <div className="space-y-2">
      {sites.map((s) => (
        <a
          key={s.nom}
          href={s.url}
          target="_blank"
          rel="noreferrer"
          className="block rounded-2xl border border-line bg-surface p-4 active:opacity-70"
        >
          <div className="font-semibold">{s.nom} ↗</div>
          <div className="mt-0.5 text-sm text-muted">{s.note}</div>
        </a>
      ))}
    </div>
  )
}
