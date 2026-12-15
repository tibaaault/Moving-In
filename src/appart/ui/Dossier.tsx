import { useState } from 'react'
import { Button, Card, ProgressBar } from '../../ui/components'
import { majMembre, majReglages } from '../db'
import { DOSSIER, INTERDITS, TACHES } from '../regles'
import type { Ctx } from './contexte'
import { Case, Titre } from './kit'

function lettre(prenoms: string[]): string {
  const noms = prenoms.join(' et ')
  return `Bonjour,

Nous sommes ${noms}, un couple qui souhaite emménager ensemble à Lille ou dans ses environs à partir de [janvier / février].

Votre appartement nous plaît beaucoup : [ce qui vous a plu : quartier, lumière, balcon…].

Nous sommes tous les deux en CDI :
- [Prénom 1] : [poste] chez [entreprise], depuis [date] ;
- [Prénom 2] : [poste] chez [entreprise], depuis [date].
Nos revenus nets cumulés s’élèvent à [montant] € par mois, soit plus de trois fois le loyer.

Notre dossier complet est disponible sur DossierFacile : [lien].
[Nous bénéficions de la garantie Visale.]

Nous sommes non-fumeurs, sans animaux, soigneux, et disponibles pour une visite ou un échange quand cela vous convient.

Bien cordialement,
${noms}
[téléphone]`
}

export function Dossier({ ctx }: { ctx: Ctx }) {
  const { membres, foyer } = ctx.donnees
  const [dossier, setDossier] = useState(ctx.moi.dossier ?? {})
  const [taches, setTaches] = useState(foyer.reglages.taches ?? {})
  const [copie, setCopie] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function cocherPiece(id: string, v: boolean) {
    const d = { ...dossier, [id]: v }
    setDossier(d)
    try {
      await majMembre(foyer.id, ctx.user.id, { dossier: d })
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  async function cocherTache(id: string, v: boolean) {
    const t = { ...taches, [id]: v }
    setTaches(t)
    try {
      await majReglages(foyer.id, { ...foyer.reglages, taches: t })
      await ctx.recharger()
    } catch (err) {
      setErreur((err as Error).message)
    }
  }

  const texte = lettre(membres.map((m) => m.prenom))
  const totalTaches = TACHES.reduce((s, g) => s + g.items.length, 0)
  const faites = TACHES.reduce((s, g) => s + g.items.filter((i) => taches[i.id]).length, 0)

  return (
    <div>
      {erreur && <p className="mb-3 text-sm text-wrong">{erreur}</p>}

      <Titre droite={<span className="text-xs text-muted">{faites}/{totalTaches}</span>}>Notre déménagement</Titre>
      <ProgressBar value={faites / totalTaches} />
      {TACHES.map((g) => (
        <div key={g.groupe} className="mt-3">
          <div className="text-sm font-medium">{g.groupe}</div>
          <Card className="mt-1 !px-4 !py-2">
            {g.items.map((it) => (
              <Case key={it.id} coche={taches[it.id] === true} onChange={(v) => void cocherTache(it.id, v)}>
                {it.label}
              </Case>
            ))}
          </Card>
        </div>
      ))}

      <Titre>Mon dossier locataire</Titre>
      <Card className="!px-4 !py-2">
        {DOSSIER.map((p) => (
          <Case key={p.id} coche={dossier[p.id] === true} onChange={(v) => void cocherPiece(p.id, v)} aide={p.aide}>
            {p.label}
          </Case>
        ))}
      </Card>
      {membres
        .filter((m) => m.user_id !== ctx.user.id)
        .map((m) => {
          const n = DOSSIER.filter((p) => m.dossier?.[p.id]).length
          return (
            <div key={m.user_id} className="mt-3">
              <div className="flex justify-between text-sm">
                <span>Dossier de {m.prenom}</span>
                <span className="text-muted">{n}/{DOSSIER.length}</span>
              </div>
              <div className="mt-1"><ProgressBar value={n / DOSSIER.length} /></div>
            </div>
          )
        })}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a className="text-accent underline" target="_blank" rel="noreferrer" href="https://www.dossierfacile.logement.gouv.fr/">DossierFacile ↗</a>
        <a className="text-accent underline" target="_blank" rel="noreferrer" href="https://www.visale.fr/">Visale ↗</a>
      </div>

      <Titre>Ce qu’on ne peut pas vous demander</Titre>
      <Card className="!p-4">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {INTERDITS.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p className="mt-2 text-xs text-muted">Décret n° 2015-1437. Un chèque « pour réserver » est un signal d’arnaque.</p>
      </Card>

      <Titre>Lettre de présentation</Titre>
      <Card className="!p-4">
        <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap">{texte}</pre>
        <Button
          variant="ghost"
          className="mt-3 w-full !min-h-11"
          onClick={() => {
            void navigator.clipboard?.writeText(texte)
            setCopie(true)
            setTimeout(() => setCopie(false), 2000)
          }}
        >
          {copie ? 'Copiée ✓' : 'Copier la lettre'}
        </Button>
        <p className="mt-2 text-xs text-muted">Remplacez les [crochets] puis envoyez-la avec le lien de votre dossier.</p>
      </Card>
    </div>
  )
}
