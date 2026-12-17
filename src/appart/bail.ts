// Le bail : ce qu'il doit contenir, ce qu'il ne peut pas imposer, la
// lettre de congé pour quitter nos logements actuels, puis le dépôt de
// garantie à récupérer.
// Références : loi n° 89-462 du 6 juillet 1989 (articles 3, 3-3, 4, 15, 22),
// décret n° 2015-587 (bail type), décret n° 2013-392 (zones tendues),
// décret n° 87-712 (réparations locatives).

import type { Conge, Membre } from './types'

export const A_VERIFIER: { id: string; label: string; aide?: string }[] = [
  { id: 'bail_parties', label: 'Nos deux noms comme locataires', aide: 'Les deux titulaires du bail ont les mêmes droits ; vérifiez s’il y a une clause de solidarité.' },
  { id: 'bail_duree', label: 'Durée : 3 ans (bailleur particulier) ou 6 ans (société)', aide: 'Un bail vide d’un an seulement n’est pas valable, sauf cas très particuliers.' },
  { id: 'bail_date', label: 'Date de prise d’effet = date de remise des clés', aide: 'Le premier loyer est calculé au prorata des jours.' },
  { id: 'bail_loyer', label: 'Loyer hors charges, charges (provisions ou forfait), date de paiement' },
  { id: 'bail_encadrement', label: 'À Lille, Lomme, Hellemmes : loyer de référence et loyer de référence majoré écrits dans le bail' },
  { id: 'bail_precedent', label: 'Dernier loyer du précédent locataire (obligatoire en zone tendue)', aide: 'Le loyer ne peut pas augmenter entre deux locataires, sauf travaux importants ou loyer sous-évalué.' },
  { id: 'bail_surface', label: 'Surface habitable indiquée', aide: 'Si elle est surévaluée de plus de 5 %, vous pouvez demander une baisse du loyer.' },
  { id: 'bail_depot', label: 'Dépôt de garantie : 1 mois de loyer hors charges au maximum' },
  { id: 'bail_parking', label: 'Place de parking ou cave mentionnée, avec son numéro' },
  { id: 'bail_dpe', label: 'Annexe : diagnostic de performance énergétique (DPE)' },
  { id: 'bail_diag', label: 'Annexes : électricité et gaz (installations de plus de 15 ans), plomb (avant 1949), risques (ERP), bruit' },
  { id: 'bail_notice', label: 'Annexe : notice d’information sur nos droits et devoirs' },
  { id: 'bail_copro', label: 'Annexe : extraits du règlement de copropriété' },
  { id: 'bail_edl', label: 'L’état des lieux d’entrée sera joint au bail' },
  { id: 'bail_assurance', label: 'Assurance habitation souscrite pour la remise des clés' },
]

/** Clauses réputées non écrites (article 4 ; loi de 1970 pour les animaux) : signées ou non, elles ne s'appliquent pas. */
export const CLAUSES_INTERDITES: string[] = [
  'Imposer le prélèvement automatique comme seul moyen de paiement',
  'Imposer une assurance auprès d’une compagnie choisie par le bailleur',
  'Faire payer l’envoi ou la remise des quittances',
  'Prévoir des pénalités ou amendes en cas de retard de paiement ou d’infraction au bail',
  'Interdire d’héberger des proches',
  'Interdire d’avoir un animal de compagnie (hors chiens dangereux)',
  'Imposer des visites pour relouer ou vendre les jours fériés, ou plus de deux heures par jour ouvrable',
  'Rendre les locataires responsables de dégradations dues à l’usure normale, à un vice ou à la force majeure',
  'Facturer l’état des lieux de sortie (hors commissaire de justice en cas de désaccord)',
  'Prévoir la résiliation du bail pour un autre motif que les impayés, le défaut d’assurance ou des troubles de voisinage constatés par un juge',
  'Interdire toute activité politique, syndicale, associative ou religieuse',
  'Obliger à payer des frais de relance ou d’envoi de lettres',
]

/** Durée du préavis du locataire en mois (article 15, article 25-8 pour le meublé). */
export function moisPreavis(c: Conge): 1 | 3 {
  return c.meuble || c.zoneTendue !== false ? 1 : 3
}

/** Fin du préavis : il court à partir de la réception de la lettre par le bailleur. */
export function finPreavis(reception: string, mois: number): string | null {
  const m = reception.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + mois, Number(m[3])))
  // 31 janvier + 1 mois : on reste en février (dernier jour du mois).
  if (d.getUTCDate() !== Number(m[3])) d.setUTCDate(0)
  return d.toISOString().slice(0, 10)
}

/** Date d'envoi au plus tard pour quitter le logement à une date donnée (envoi + 3 jours de distribution). */
export function envoiAuPlusTard(depart: string, mois: number): string | null {
  const m = depart.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 - mois, Number(m[3])))
  if (d.getUTCDate() !== Number(m[3])) d.setUTCDate(0)
  d.setUTCDate(d.getUTCDate() - 3)
  return d.toISOString().slice(0, 10)
}

export function lettreConge(m: Membre, c: Conge): string {
  const mois = moisPreavis(c)
  const motif = c.meuble
    ? 'Le logement étant loué meublé, le délai de préavis est d’un mois (article 25-8 de la loi n° 89-462 du 6 juillet 1989).'
    : mois === 1
      ? 'Le logement étant situé en zone tendue (décret n° 2013-392 du 10 mai 2013), le délai de préavis est réduit à un mois, conformément à l’article 15 de la loi n° 89-462 du 6 juillet 1989.'
      : 'Conformément à l’article 15 de la loi n° 89-462 du 6 juillet 1989, le délai de préavis est de trois mois.'
  return [
    `${m.prenom} [nom]`,
    c.adresse || '[adresse du logement actuel]',
    '',
    c.bailleur || '[nom et adresse du propriétaire ou de l’agence]',
    '',
    'Lettre recommandée avec accusé de réception',
    '',
    'Objet : congé du logement',
    '',
    'Madame, Monsieur,',
    '',
    `Par la présente, je vous informe de ma décision de quitter le logement que je loue au ${c.adresse || '[adresse]'}.`,
    '',
    motif,
    `Il commencera à courir à la réception de cette lettre. Je vous propose de convenir d’une date pour l’état des lieux de sortie et la remise des clés.`,
    '',
    'Je vous remercie de me restituer le dépôt de garantie dans le délai légal : un mois après la remise des clés si l’état des lieux de sortie est conforme à celui d’entrée, deux mois dans le cas contraire.',
    '',
    'Je vous prie d’agréer, Madame, Monsieur, mes salutations distinguées.',
    '',
    m.prenom,
  ].join('\n')
}

/** À faire avant l'état des lieux de sortie, pour récupérer tout le dépôt. */
export const AVANT_SORTIE: { id: string; label: string; aide?: string }[] = [
  { id: 'photos', label: 'Ressortir l’état des lieux d’entrée, et photographier chaque pièce la veille', aide: 'On ne doit rendre le logement que dans l’état décrit à l’entrée, usure normale en plus.' },
  { id: 'trous', label: 'Reboucher les trous de chevilles, petits raccords de peinture', aide: 'Menues réparations à la charge du locataire (décret n° 87-712).' },
  { id: 'calcaire', label: 'Détartrer robinets, douche et WC ; nettoyer les joints' },
  { id: 'cuisine', label: 'Dégraisser four, plaques et filtre de hotte ; dégivrer et laver le frigo s’il est fourni' },
  { id: 'menage', label: 'Sols, vitres, plinthes, intérieur des placards' },
  { id: 'ampoules', label: 'Ampoules qui marchent, pile du détecteur de fumée' },
  { id: 'chaudiere', label: 'Attestation d’entretien annuel de la chaudière (chaudière individuelle)', aide: 'L’entretien annuel est à la charge de l’occupant : gardez la facture.' },
  { id: 'cles', label: 'Toutes les clés et badges : porte, boîte aux lettres, cave, parking' },
  { id: 'compteurs', label: 'Relever les compteurs ce jour-là, résilier électricité, gaz et internet à cette date' },
  { id: 'adresse', label: 'Écrire notre nouvelle adresse sur l’état des lieux de sortie', aide: 'Sans elle, le bailleur en retard ne doit pas la majoration de 10 % par mois.' },
  { id: 'reserves', label: 'Ne signer l’état des lieux qu’en étant d’accord, sinon écrire ses réserves dessus' },
  { id: 'assurance', label: 'Résilier l’assurance de l’ancien logement', aide: 'Un déménagement permet de la résilier à tout moment, une fois le nouveau logement assuré.' },
]

/** Date limite pour rendre le dépôt : un mois après la remise des clés, deux si l'état des lieux diffère. */
export function limiteDepot(cles: string, conforme: boolean): string | null {
  return finPreavis(cles, conforme ? 1 : 2)
}

/** Périodes mensuelles commencées depuis la date limite (0 si elle n'est pas passée). */
export function moisDeRetard(limite: string, jour: string): number {
  if (jour <= limite) return 0
  let k = 1
  while (k < 120) {
    const fin = finPreavis(limite, k)
    if (!fin || jour <= fin) break
    k++
  }
  return k
}

/** Majoration due par le bailleur en retard : 10 % du loyer hors charges par mois commencé (article 22). */
export function majoration(loyerHc: number | null | undefined, mois: number): number | null {
  if (!loyerHc || mois <= 0) return mois <= 0 ? 0 : null
  return Math.round(loyerHc * 0.1 * mois * 100) / 100
}

const eur = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €`
const dateLettre = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Mise en demeure de rendre le dépôt de garantie, une fois la date limite passée. */
export function lettreDepot(m: Membre, c: Conge, jour: string): string {
  const limite = c.cles ? limiteDepot(c.cles, c.conforme !== false) : null
  const mois = limite ? moisDeRetard(limite, jour) : 0
  const plus = majoration(c.loyerHc, mois)
  const depot = c.depot ? eur(c.depot) : '[montant] €'
  const total = c.depot != null && plus != null ? ` soit ${eur(c.depot + plus)} au total` : ''
  return [
    `${m.prenom} [nom]`,
    '[notre nouvelle adresse]',
    '',
    c.bailleur || '[nom et adresse du propriétaire ou de l’agence]',
    '',
    'Lettre recommandée avec accusé de réception',
    '',
    'Objet : mise en demeure de restituer le dépôt de garantie',
    '',
    'Madame, Monsieur,',
    '',
    `J’ai quitté le logement situé au ${c.adresse || '[adresse]'} et vous en ai remis les clés le ${c.cles ? dateLettre(c.cles) : '[date]'}. ${
      c.conforme === false ? 'L’état des lieux de sortie a été établi le même jour.' : 'L’état des lieux de sortie est conforme à celui d’entrée.'
    }`,
    '',
    `En application de l’article 22 de la loi n° 89-462 du 6 juillet 1989, le dépôt de garantie de ${depot} devait m’être restitué au plus tard le ${limite ? dateLettre(limite) : '[date limite]'}, déduction faite des seules sommes dûment justifiées. Je ne l’ai pas reçu à ce jour.`,
    '',
    plus != null && mois > 0
      ? `Ce même article prévoit que le dépôt restant dû est majoré de 10 % du loyer mensuel hors charges pour chaque période mensuelle commencée en retard, soit à ce jour ${mois} × ${eur(Math.round((c.loyerHc ?? 0) * 10) / 100)} = ${eur(plus)}.`
      : 'Ce même article prévoit que le dépôt restant dû est majoré de 10 % du loyer mensuel hors charges pour chaque période mensuelle commencée en retard.',
    '',
    `Je vous mets donc en demeure de me verser ces sommes${total} sous huit jours, par virement (RIB joint). À défaut, je saisirai la commission départementale de conciliation du Nord, puis le tribunal judiciaire.`,
    '',
    'Je vous prie d’agréer, Madame, Monsieur, mes salutations distinguées.',
    '',
    m.prenom,
  ].join('\n')
}
