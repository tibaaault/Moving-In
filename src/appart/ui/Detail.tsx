import { useState } from 'react'
import { Button, Card } from '../../ui/components'
import {
  alertes,
  aRelancer,
  ASSURANCE_MENSUELLE,
  coutEntree,
  coutMensuel,
  energieMensuelle,
  joursDepuis,
  lienItineraire,
  loyerCC,
  score,
  trajetsMembres,
} from '../calcul'
import { invitationVisite, lettre, messageAnnonceur, messageRelance } from '../conseils'
import { enregistrerAvis, majAnnonce, supprimerAnnonce } from '../db'
import { CHECKLIST, CRITERES, CUISINES, PARKINGS, STATUTS } from '../regles'
import type { Annonce, Avis, Statut } from '../types'
import type { Ctx } from './contexte'
import { Case, Etoiles, euros, ListeAlertes, PastilleScore, Titre, Zone } from './kit'
import { Galerie } from './Photos'

function Ligne({ label, valeur, fort }: { label: string; valeur: string; fort?: boolean }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <span className="text-muted">{label}</span>
      <span className={`tabular-nums ${fort ? 'font-semibold' : ''}`}>{valeur}</span>
    </div>
  )
}

export function Detail({ ctx, annonce, onModifier, onRetour }: { ctx: Ctx; annonce: Annonce; onModifier: () => void; onRetour: () => void }) {
  const { membres, foyer, avis: tousAvis } = ctx.donnees
  // L'annonce à jour depuis les données rechargées, sinon celle reçue.
  const a = ctx.donnees.annonces.find((x) => x.id === annonce.id) ?? annonce
  const avis = tousAvis.filter((v) => v.annonce_id === a.id)
  const s = score(a, avis, membres, foyer.reglages)
  const trajets = trajetsMembres(a, membres)
  const entree = coutEntree(a, foyer.reglages.demenagement ?? 300)
  const cc = loyerCC(a)
  const energie = energieMensuelle(a)

  // Cases cochées ici, par-dessus la version partagée : on ne perd pas ce
  // que l'autre coche en même temps pendant la visite.
  const [cochees, setCochees] = useState<Record<string, boolean | string>>({})
  const checklist = { ...(a.checklist ?? {}), ...cochees }
  const [notes, setNotes] = useState(a.notes ?? '')
  const monAvisInitial: Avis = avis.find((v) => v.user_id === ctx.user.id) ?? {
    annonce_id: a.id, user_id: ctx.user.id, foyer_id: foyer.id, notes: {}, commentaire: null,
  }
  const [monAvis, setMonAvis] = useState(monAvisInitial)
  const [erreur, setErreur] = useState<string | null>(null)

  async function sauver(f: () => Promise<void>) {
    setErreur(null)
    try {
      await f()
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  function changerStatut(statut: Statut) {
    void sauver(() => majAnnonce(a.id, { statut }))
  }

  function cocher(id: string, v: boolean | string) {
    const c = { ...checklist, [id]: v }
    setCochees({ ...cochees, [id]: v })
    void sauver(() => majAnnonce(a.id, { checklist: c }))
  }

  function noter(critere: string, n: number) {
    const v = { ...monAvis, notes: { ...monAvis.notes, [critere]: n } }
    setMonAvis(v)
    void sauver(() => enregistrerAvis(v))
  }

  async function supprimer() {
    if (!confirm('Supprimer cette annonce et ses avis ?')) return
    await sauver(() => supprimerAnnonce(a))
    onRetour()
  }

  const lieu = [a.adresse, a.ville].filter(Boolean).join(', ')
  const autres = avis.filter((v) => v.user_id !== ctx.user.id)

  return (
    <div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold">{a.titre || 'Sans titre'}</h2>
          <p className="mt-1 text-sm text-muted">{lieu || 'Adresse inconnue'}</p>
          {a.url && (
            <a href={a.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-accent underline">
              Voir l’annonce ↗
            </a>
          )}
        </div>
        <PastilleScore score={s.total} />
      </div>

      <Galerie ctx={ctx} annonce={a} />

      <div className="mt-4 flex flex-wrap gap-2">
        {STATUTS.map((st) => (
          <button
            key={st.id}
            onClick={() => changerStatut(st.id)}
            className={`rounded-full border px-3 py-1.5 text-sm ${a.statut === st.id ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted'}`}
          >
            {st.icon} {st.label}
          </button>
        ))}
      </div>
      {(a.statut === 'visite_prevue' || a.visite_le) && (
        <label className="mt-3 block text-sm">
          <span className="text-muted">Date de visite</span>
          <input
            type="datetime-local"
            className="mt-1 block min-h-12 w-full rounded-xl border border-line bg-surface px-3"
            value={a.visite_le ? a.visite_le.slice(0, 16) : ''}
            onChange={(e) => void sauver(() => majAnnonce(a.id, { visite_le: e.target.value || null }))}
          />
        </label>
      )}

      {a.visite_le && <BoutonAgenda annonce={a} />}

      {aRelancer(a) && (
        <p className="mt-3 rounded-xl border border-accent/40 bg-accent-soft p-3 text-sm">
          ⏰ Contacté il y a {joursDepuis(a.statut_le)} jours sans suite : une relance polie double souvent les chances de réponse.
        </p>
      )}

      <Contacter ctx={ctx} annonce={a} onEnvoye={a.statut === 'a_contacter' ? () => changerStatut('contacte') : undefined} />

      {erreur && <p className="mt-3 text-sm text-wrong">{erreur}</p>}

      <div className="mt-4">
        <ListeAlertes alertes={alertes(a, foyer.reglages)} />
      </div>

      <Titre>Chaque mois</Titre>
      <Card className="!p-4">
        <Ligne label="Loyer hors charges" valeur={euros(a.loyer_hc)} />
        <Ligne label="Charges" valeur={euros(a.charges)} />
        <Ligne label="Loyer charges comprises" valeur={euros(cc)} fort />
        <Ligne label={`Énergie estimée${a.dpe ? ` (DPE ${a.dpe})` : ''}`} valeur={energie == null ? 'DPE inconnu' : `≈ ${euros(energie)}`} />
        <Ligne label="Assurance habitation" valeur={`≈ ${euros(ASSURANCE_MENSUELLE)}`} />
        <Ligne label="Total réel" valeur={euros(coutMensuel(a))} fort />
        {a.surface && a.loyer_hc ? <Ligne label="Prix au m² (HC)" valeur={`${(a.loyer_hc / a.surface).toFixed(2).replace('.', ',')} €`} /> : null}
      </Card>

      <Titre>Pour entrer</Titre>
      <Card className="!p-4">
        <Ligne label="Dépôt de garantie" valeur={euros(entree.depot)} />
        <Ligne label="Frais d’agence" valeur={euros(entree.agence)} />
        <Ligne label="Premier loyer" valeur={euros(entree.premierLoyer)} />
        <Ligne label="Déménagement (estimé)" valeur={euros(entree.demenagement)} />
        <Ligne label="Total à prévoir" valeur={euros(entree.total)} fort />
      </Card>

      <Titre>Caractéristiques</Titre>
      <Card className="!p-4">
        <Ligne label="Surface" valeur={a.surface ? `${a.surface} m²` : '—'} />
        <Ligne label="Pièces" valeur={a.pieces?.toString() ?? '—'} />
        <Ligne label="Meublé" valeur={a.meuble == null ? '—' : a.meuble ? 'Oui' : 'Non'} />
        <Ligne label="Balcon / terrasse" valeur={a.balcon == null ? '—' : a.balcon ? 'Oui' : 'Non'} />
        <Ligne label="Parking" valeur={PARKINGS.find((p) => p.id === a.parking)?.label ?? '—'} />
        <Ligne label="Se garer dans la rue" valeur={a.stationnement ?? '—'} />
        <Ligne label="Étage" valeur={a.etage ?? '—'} />
        <Ligne label="Ascenseur" valeur={a.ascenseur == null ? '—' : a.ascenseur ? 'Oui' : 'Non'} />
        <Ligne label="Cuisine" valeur={CUISINES.find((c) => c.id === a.cuisine)?.label ?? '—'} />
        <Ligne label="Chauffage" valeur={a.chauffage ?? '—'} />
        <Ligne label="Disponible le" valeur={a.disponible_le ? new Date(a.disponible_le).toLocaleDateString('fr-FR') : '—'} />
        {a.contact && <Ligne label="Contact" valeur={a.contact} />}
      </Card>

      <Titre>Trajets domicile-travail</Titre>
      {trajets.length === 0 ? (
        <p className="text-sm text-muted">
          {a.lat == null
            ? 'Adresse non localisée : ajoutez une rue ou une ville dans la fiche.'
            : 'Renseignez vos lieux de travail dans l’onglet « Nous ».'}
        </p>
      ) : (
        <Card className="!p-4">
          {trajets.map(({ membre, trajet }) => (
            <div key={membre.user_id} className="flex items-center justify-between py-1.5 text-sm">
              <span>
                <span className="font-medium">{membre.prenom}</span>{' '}
                <span className="text-muted">≈ {trajet.km} km · 🚗 {trajet.voiture} min · 🚲 {trajet.velo} min</span>
              </span>
              <a className="text-accent underline" target="_blank" rel="noreferrer" href={lienItineraire(lieu, membre.travail!)}>
                Itinéraire
              </a>
            </div>
          ))}
          <p className="mt-1 text-xs text-muted">Estimation à vol d’oiseau ; l’itinéraire donne le temps réel avec le trafic.</p>
        </Card>
      )}

      <Titre>Score</Titre>
      <Card className="!p-4">
        <Ligne label="Prix" valeur={s.prix == null ? '—' : `${s.prix}/100`} />
        <Ligne label="Trajets" valeur={s.trajet == null ? '—' : `${s.trajet}/100`} />
        <Ligne label="Nos avis" valeur={s.avis == null ? 'pas encore noté' : `${s.avis}/100`} />
        <Ligne label="Atouts (balcon, parking, rue, DPE)" valeur={`${s.atouts}/100`} />
        <Ligne label="Score global" valeur={s.total == null ? '—' : `${s.total}/100`} fort />
      </Card>

      <Titre>Mon avis après la visite</Titre>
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
          onChange={(v) => setMonAvis({ ...monAvis, commentaire: v || null })}
        />
        <Button variant="ghost" className="w-full !min-h-11" onClick={() => void sauver(() => enregistrerAvis(monAvis))}>
          Enregistrer mon commentaire
        </Button>
      </Card>

      {autres.map((v) => {
        const m = membres.find((x) => x.user_id === v.user_id)
        return (
          <div key={v.user_id}>
            <Titre>L’avis de {m?.prenom ?? 'l’autre'}</Titre>
            <Card className="!p-4">
              {CRITERES.filter((c) => v.notes[c.id]).map((c) => (
                <Ligne key={c.id} label={c.label} valeur={'★'.repeat(v.notes[c.id]) + '☆'.repeat(5 - v.notes[c.id])} />
              ))}
              {v.commentaire && <p className="mt-2 text-sm italic">« {v.commentaire} »</p>}
            </Card>
          </div>
        )
      })}

      {CHECKLIST.map((g) => (
        <div key={g.groupe}>
          <Titre>Visite · {g.groupe}</Titre>
          <Card className="!px-4 !py-2">
            {g.items.map((it) => (
              <Case key={it.id} coche={checklist[it.id] === true} onChange={(v) => cocher(it.id, v)}>
                {it.label}
              </Case>
            ))}
          </Card>
        </div>
      ))}

      <Titre>Notes communes</Titre>
      <Zone label="Ce qu’on a appris, les réponses du propriétaire…" valeur={notes} onChange={setNotes} lignes={4} />
      <Button variant="ghost" className="mt-2 w-full !min-h-11" disabled={notes === (a.notes ?? '')} onClick={() => void sauver(() => majAnnonce(a.id, { notes: notes || null }))}>
        Enregistrer les notes
      </Button>

      <div className="mt-8 flex gap-3">
        <Button variant="ghost" className="flex-1" onClick={onModifier}>Modifier la fiche</Button>
        <Button variant="quiet" className="flex-1 !text-wrong" onClick={supprimer}>Supprimer</Button>
      </div>
    </div>
  )
}

function telechargerIcs(a: Annonce) {
  const ics = invitationVisite(a)
  if (!ics) return
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = 'visite.ics'
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function BoutonAgenda({ annonce }: { annonce: Annonce }) {
  return (
    <button className="mt-2 text-sm text-accent" onClick={() => telechargerIcs(annonce)}>
      📅 Ajouter la visite à mon agenda
    </button>
  )
}

/** Message prêt à envoyer à l'annonceur, et la lettre adaptée à cette annonce. */
function Contacter({ ctx, annonce, onEnvoye }: { ctx: Ctx; annonce: Annonce; onEnvoye?: () => void }) {
  const [ouvert, setOuvert] = useState<'message' | 'lettre' | null>(null)
  const [copie, setCopie] = useState(false)
  const [envoye, setEnvoye] = useState(false)
  const { membres, foyer } = ctx.donnees
  const relance = annonce.statut === 'contacte'
  const texte =
    ouvert === 'lettre'
      ? lettre(membres, foyer.reglages, annonce)
      : relance
        ? messageRelance(annonce, ctx.moi)
        : messageAnnonceur(annonce, membres, ctx.moi, foyer.reglages)
  const signaler = () => {
    if (ouvert === 'message') setEnvoye(true)
  }
  const email = annonce.contact?.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0]
  const tel = annonce.contact?.match(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/)?.[0]

  return (
    <div className="mt-4">
      <div className="flex gap-2">
        <button
          onClick={() => setOuvert(ouvert === 'message' ? null : 'message')}
          className={`flex-1 rounded-xl border px-3 py-2.5 text-sm ${ouvert === 'message' ? 'border-accent bg-accent-soft text-accent' : 'border-line'}`}
        >
          {relance ? '✉️ Relancer' : '✉️ Écrire à l’annonceur'}
        </button>
        <button
          onClick={() => setOuvert(ouvert === 'lettre' ? null : 'lettre')}
          className={`flex-1 rounded-xl border px-3 py-2.5 text-sm ${ouvert === 'lettre' ? 'border-accent bg-accent-soft text-accent' : 'border-line'}`}
        >
          📝 Lettre de dossier
        </button>
      </div>
      {ouvert && (
        <Card className="mt-2 !p-4">
          <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap">{texte}</pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              className="flex-1 !min-h-11"
              onClick={() => {
                void navigator.clipboard?.writeText(texte)
                signaler()
                setCopie(true)
                setTimeout(() => setCopie(false), 2000)
              }}
            >
              {copie ? 'Copié ✓' : 'Copier'}
            </Button>
            {email && (
              <a
                className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line px-4 text-sm"
                href={`mailto:${email}?subject=${encodeURIComponent(`Votre annonce : ${annonce.titre}`)}&body=${encodeURIComponent(texte)}`}
                onClick={signaler}
              >
                Envoyer par e-mail
              </a>
            )}
            {tel && (
              <a className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line px-4 text-sm" href={`tel:${tel.replace(/[\s.-]/g, '')}`} onClick={signaler}>
                Appeler
              </a>
            )}
          </div>
          {envoye && onEnvoye && (
            <Button
              className="mt-2 w-full !min-h-11"
              onClick={() => {
                onEnvoye()
                setEnvoye(false)
              }}
            >
              Envoyé ? Passer en « Contacté »
            </Button>
          )}
          <p className="mt-2 text-xs text-muted">
            {ouvert === 'message' && relance
              ? 'Envoyez-la par le même canal que le premier message.'
              : ouvert === 'message'
              ? 'Les questions viennent de ce qui manque à la fiche. Sur Leboncoin, collez-le dans la messagerie de l’annonce.'
              : 'À joindre au dossier une fois la visite faite. Remplacez les [crochets].'}
          </p>
        </Card>
      )}
    </div>
  )
}
