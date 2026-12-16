import { useRef, useState } from 'react'
import { Button, Card } from '../../ui/components'
import {
  alertes,
  aRelancer,
  ASSURANCE_MENSUELLE,
  coutEntree,
  coutMensuel,
  coutTrajets,
  EUROS_PAR_KM,
  JOURS_TRAVAIL_MOIS,
  energieMensuelle,
  joursDepuis,
  lienItineraire,
  loyerCC,
  score,
  trajetsMembres,
  reperePrix,
} from '../calcul'
import { invitationVisite, lettre, messageAnnonceur, messageRelance } from '../conseils'
import { majAnnonce, supprimerAnnonce } from '../db'
import { cuisineAEquiper } from '../meubler'
import { expositionDe, nomCap } from '../soleil'
import { largeurNotee, liste, surface as surfacePlan, verifier } from '../plan'
import { CRITERES, CUISINES, PARKINGS, STATUTS } from '../regles'
import type { Annonce, Statut } from '../types'
import type { Ctx } from './contexte'
import { copier, euros, ListeAlertes, PastilleScore, Titre } from './kit'
import { Autour } from './Autour'
import { Galerie } from './Photos'
import { ApercuPlan } from './ApercuPlan'
import { ChecklistVisite, MesuresRelevees, MonAvis, NotesCommunes } from './Visite'

const MESSAGES_STATUT: Partial<Record<Statut, (prenom: string) => string>> = {
  contacte: (p) => `${p} a contacté l’annonceur`,
  visite: (p) => `${p} a marqué la visite comme faite`,
  dossier_envoye: (p) => `${p} a envoyé notre dossier`,
  accepte: () => '🎉 Dossier accepté !',
  refuse: () => 'Dossier refusé',
}

function Ligne({ label, valeur, fort }: { label: string; valeur: string; fort?: boolean }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <span className="text-muted">{label}</span>
      <span className={`tabular-nums ${fort ? 'font-semibold' : ''}`}>{valeur}</span>
    </div>
  )
}

export function Detail({
  ctx,
  annonce,
  onModifier,
  onRetour,
  onVisite,
  onEdl,
  onPlan,
}: {
  ctx: Ctx
  annonce: Annonce
  onModifier: () => void
  onRetour: () => void
  onVisite: () => void
  onEdl: () => void
  onPlan: () => void
}) {
  const { membres, foyer, avis: tousAvis } = ctx.donnees
  // L'annonce à jour depuis les données rechargées, sinon celle reçue.
  const a = ctx.donnees.annonces.find((x) => x.id === annonce.id) ?? annonce
  const avis = tousAvis.filter((v) => v.annonce_id === a.id)
  const s = score(a, avis, membres, foyer.reglages)
  const trajets = trajetsMembres(a, membres)
  const repere = reperePrix(a, ctx.donnees.annonces)
  const entree = coutEntree(a, foyer.reglages.demenagement ?? 300, cuisineAEquiper(a, ctx.donnees.achats))
  const cc = loyerCC(a)
  const energie = energieMensuelle(a)
  const carburant = coutTrajets(a, membres)
  const exposition = expositionDe(a)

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
    const titre = MESSAGES_STATUT[statut]?.(ctx.moi.prenom)
    if (titre && statut !== a.statut) ctx.notifier({ titre, texte: a.titre, annonceId: a.id, tag: `statut-${a.id}` })
  }

  // Date de visite : on prévient l'autre une fois la saisie terminée.
  const minuterieVisite = useRef<number | undefined>(undefined)
  function changerVisite(valeur: string) {
    void sauver(() => majAnnonce(a.id, { visite_le: valeur || null }))
    window.clearTimeout(minuterieVisite.current)
    if (!valeur) return
    minuterieVisite.current = window.setTimeout(() => {
      const quand = new Date(valeur).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
      ctx.notifier({ titre: `Visite ${quand}`, texte: `${a.titre} — ajoutée par ${ctx.moi.prenom}`, annonceId: a.id, tag: `visite-${a.id}` })
    }, 2500)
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
            onChange={(e) => changerVisite(e.target.value)}
          />
        </label>
      )}

      {a.statut === 'accepte' && (
        <div className="mt-4 rounded-2xl border border-accent/40 bg-accent-soft p-4">
          <div className="font-semibold text-accent">🎉 C’est le bon !</div>
          <p className="mt-1 text-sm">
            Le jour de la remise des clés, relevez l’état des lieux pièce par pièce, avec photos : c’est ce qui protège votre
            dépôt de garantie au départ.
          </p>
          <Button className="mt-3 w-full !min-h-11" onClick={onEdl}>
            📝 État des lieux d’entrée
          </Button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {['contacte', 'visite_prevue', 'visite', 'a_contacter'].includes(a.statut) && (
          <button className="text-sm font-medium text-accent" onClick={onVisite}>
            🔎 Mode visite
          </button>
        )}
        <button className="text-sm font-medium text-accent" onClick={onPlan}>
          📐 {a.plan?.pieces && Object.keys(a.plan.pieces).length ? 'Notre plan en 3D' : 'Plan et meubles en 3D'}
        </button>
        {a.visite_le && <BoutonAgenda annonce={a} />}
        <BoutonPartager annonce={a} />
      </div>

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
        {repere && (
          <p className={`mt-1 text-xs ${repere.ecart >= 10 ? 'text-wrong' : repere.ecart <= -10 ? 'text-accent' : 'text-muted'}`}>
            {Math.abs(repere.ecart) < 3
              ? 'Dans la moyenne'
              : `${Math.abs(repere.ecart)} % ${repere.ecart > 0 ? 'plus cher' : 'moins cher'}`}{' '}
            que nos {repere.n} annonces de taille proche ({repere.mediane.toFixed(2).replace('.', ',')} €/m² en médiane).
          </p>
        )}
        {carburant && coutMensuel(a) != null && (
          <>
            {carburant.parMembre.map((m) => (
              <Ligne
                key={m.membre.user_id}
                label={`Carburant ${m.membre.prenom} (2 × ${m.km.toFixed(1).replace('.', ',')} km)`}
                valeur={`≈ ${euros(m.euros)}`}
              />
            ))}
            <Ligne label="Avec les trajets" valeur={euros(coutMensuel(a)! + carburant.total)} fort />
            <p className="mt-1 text-xs text-muted">
              Carburant seulement ({String(EUROS_PAR_KM).replace('.', ',')} €/km, {JOURS_TRAVAIL_MOIS} jours de travail par mois),
              distances {carburant.reel ? 'par la route' : 'estimées à vol d’oiseau'}.
              {carburant.parMembre.length > 1 && ` Dans la même voiture : ≈\u00a0${euros(carburant.ensemble)} à deux.`}
            </p>
          </>
        )}
      </Card>

      <Titre>Pour entrer</Titre>
      <Card className="!p-4">
        <Ligne label="Dépôt de garantie" valeur={euros(entree.depot)} />
        <Ligne label="Frais d’agence" valeur={euros(entree.agence)} />
        <Ligne label="Premier loyer" valeur={euros(entree.premierLoyer)} />
        <Ligne label="Déménagement (estimé)" valeur={euros(entree.demenagement)} />
        {entree.cuisine > 0 && <Ligne label="Cuisine à équiper (frigo, plaques, four)" valeur={euros(entree.cuisine)} />}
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
        {exposition && (
          <Ligne
            label={exposition.source === 'visite' ? 'Exposition (mesurée)' : 'Exposition (annonce)'}
            valeur={exposition.source === 'visite' ? `${nomCap(exposition.deg).label} · ${exposition.deg}°` : nomCap(exposition.deg).label}
          />
        )}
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
                <span className="text-muted">
                  {trajet.reel ? '' : '≈ '}
                  {trajet.km} km · 🚗 {trajet.voiture} min · 🚲 {trajet.velo} min
                </span>
              </span>
              <a className="text-accent underline" target="_blank" rel="noreferrer" href={lienItineraire(lieu, membre.travail!)}>
                Itinéraire
              </a>
            </div>
          ))}
          <p className="mt-1 text-xs text-muted">
            {trajets.every((t) => t.trajet.reel)
              ? 'Par la route, sans trafic (OpenStreetMap), 2 min comprises pour se garer. Aux heures de pointe, l’itinéraire donne le temps avec le trafic.'
              : 'Estimation à vol d’oiseau, en attendant le calcul par la route ; l’itinéraire donne le temps réel avec le trafic.'}
          </p>
        </Card>
      )}

      <Autour annonce={a} />

      <Titre>Score</Titre>
      <Card className="!p-4">
        <Ligne label="Prix" valeur={s.prix == null ? '—' : `${s.prix}/100`} />
        <Ligne label="Trajets" valeur={s.trajet == null ? '—' : `${s.trajet}/100`} />
        <Ligne label="Nos avis" valeur={s.avis == null ? 'pas encore noté' : `${s.avis}/100`} />
        <Ligne label="Atouts (balcon, parking, rue, DPE)" valeur={`${s.atouts}/100`} />
        <Ligne label="Score global" valeur={s.total == null ? '—' : `${s.total}/100`} fort />
      </Card>

      <MonAvis key={`avis-${a.id}`} ctx={ctx} annonce={a} />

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

      <MesuresRelevees annonce={a} />

      {liste(a.plan?.pieces).length > 0 && (
        <>
          <Titre>Notre plan</Titre>
          <button className="block w-full text-left" onClick={onPlan} aria-label="Ouvrir notre plan et la 3D">
            <Card className="space-y-2 !p-3">
              <ApercuPlan plan={a.plan!} />
              <div className="flex items-center gap-2 px-1 text-sm">
                <span className="text-muted">
                  {surfacePlan(a.plan!)} m² · {liste(a.plan?.meubles).length} meubles
                  {(() => {
                    const notee = a.checklist?.m_acces
                    const acces = largeurNotee(typeof notee === 'string' ? notee : null)
                    const n = verifier(a.plan!, { acces }).filter((r) => !r.attente).length
                    return n ? ` · ${n} point${n > 1 ? 's' : ''} à vérifier` : ''
                  })()}
                </span>
                <span className="ml-auto font-medium text-accent">Ouvrir en 3D ›</span>
              </div>
            </Card>
          </button>
        </>
      )}
      <ChecklistVisite ctx={ctx} annonce={a} />
      <NotesCommunes key={`notes-${a.id}`} ctx={ctx} annonce={a} />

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
    <button className="text-sm text-accent" onClick={() => telechargerIcs(annonce)}>
      📅 Ajouter la visite à mon agenda
    </button>
  )
}

/** Résumé à envoyer à un proche (parents, amis) : rien n'est partagé sans ce geste. */
function BoutonPartager({ annonce: a }: { annonce: Annonce }) {
  const [copie, setCopie] = useState(false)
  const texte = [
    a.titre || 'Appartement',
    [a.adresse, a.ville].filter(Boolean).join(', '),
    [loyerCC(a) != null ? `${euros(loyerCC(a))} charges comprises` : null, a.surface ? `${a.surface} m²` : null, a.dpe ? `DPE ${a.dpe}` : null]
      .filter(Boolean)
      .join(' · '),
    a.url,
  ]
    .filter(Boolean)
    .join('\n')
  return (
    <button
      className="text-sm text-accent"
      onClick={async () => {
        if (navigator.share) {
          try {
            await navigator.share({ title: a.titre || 'Appartement', text: texte })
            return
          } catch {
            // Partage annulé : on copie à la place.
          }
        }
        void copier(texte)
        setCopie(true)
        setTimeout(() => setCopie(false), 2000)
      }}
    >
      {copie ? 'Copié ✓' : '↗︎ Partager'}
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
                void copier(texte)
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
            {tel && /^(?:\+33\s?|0)[67]/.test(tel) && (
              <a
                className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line px-4 text-sm"
                // « ?&body= » : compris par iPhone comme par Android.
                href={`sms:${tel.replace(/[\s.-]/g, '')}?&body=${encodeURIComponent(texte)}`}
                onClick={signaler}
              >
                Par SMS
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
