import { useEffect, useState } from 'react'
import { Button, Card } from '../../ui/components'
import {
  activerNotifications,
  desactiverNotifications,
  estInstallee,
  estIos,
  etatNotifications,
  testerNotifications,
  type EtatNotifications,
} from '../notifications'
import type { Ctx } from './contexte'
import { Titre } from './kit'

/** Réglage des notifications pour l'appareil en cours. */
export function Notifications({ ctx }: { ctx: Ctx }) {
  const [etat, setEtat] = useState<EtatNotifications | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const autre = ctx.donnees.membres.find((m) => m.user_id !== ctx.user.id)?.prenom ?? 'l’autre'

  useEffect(() => {
    let actif = true
    etatNotifications().then((e) => actif && setEtat(e), () => actif && setEtat('impossible'))
    return () => {
      actif = false
    }
  }, [])

  async function agir(f: () => Promise<string | void>) {
    setBusy(true)
    setMessage(null)
    try {
      const m = await f()
      if (m) setMessage(m)
    } catch (e) {
      setMessage((e as Error).message)
    }
    setEtat(await etatNotifications().catch(() => 'impossible' as const))
    setBusy(false)
  }

  const iosAInstaller = estIos() && !estInstallee()

  return (
    <>
      <Titre>Notifications</Titre>
      <Card className="space-y-3 !p-4">
        <p className="text-sm leading-relaxed text-muted">
          Être prévenu sur ce téléphone quand {autre} ajoute une annonce, prévoit une visite, envoie le dossier ou donne son avis.
          Et un rappel la veille de chaque visite (à partir de 19 h), avec l’heure et l’adresse.
        </p>
        {etat === null && <p className="text-sm text-muted">…</p>}
        {etat === 'impossible' &&
          (iosAInstaller ? (
            <p className="rounded-xl bg-accent-soft p-3 text-sm text-accent">
              Sur iPhone, ajoutez d’abord l’application à l’écran d’accueil : dans Safari, bouton Partager › « Sur l’écran
              d’accueil ». Ouvrez-la ensuite depuis son icône et revenez ici.
            </p>
          ) : (
            <p className="text-sm text-muted">Ce navigateur ne permet pas les notifications.</p>
          ))}
        {etat === 'refusees' && (
          <p className="text-sm text-wrong">
            Les notifications sont bloquées pour ce site : autorisez-les dans les réglages du navigateur (ou du téléphone), puis
            revenez ici.
          </p>
        )}
        {etat === 'inactives' && (
          <Button className="w-full !min-h-11" disabled={busy} onClick={() => void agir(() => activerNotifications(ctx.donnees.foyer.id))}>
            {busy ? 'Activation…' : 'Activer sur ce téléphone'}
          </Button>
        )}
        {etat === 'actives' && (
          <>
            <p className="text-sm font-medium text-accent">✓ Activées sur cet appareil</p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                className="flex-1 !min-h-11"
                disabled={busy}
                onClick={() =>
                  void agir(async () => {
                    const n = await testerNotifications(ctx.donnees.foyer.id)
                    return n ? 'Notification d’essai envoyée.' : 'Aucun appareil n’a reçu l’essai : désactivez puis réactivez.'
                  })
                }
              >
                Envoyer un essai
              </Button>
              <Button variant="quiet" className="!min-h-11" disabled={busy} onClick={() => void agir(desactiverNotifications)}>
                Désactiver
              </Button>
            </div>
          </>
        )}
        {message && <p className="text-sm text-muted">{message}</p>}
        <p className="text-xs text-muted">À activer sur chaque téléphone, par chacun de vous deux.</p>
      </Card>
    </>
  )
}
