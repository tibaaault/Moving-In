// Les signaux d'arnaque et d'abus dans le texte d'une annonce (collé tel
// quel) ou dans nos notes (les messages du « propriétaire ») : paiement par
// mandat ou carte prépayée, propriétaire à l'étranger, clés par la poste,
// pièces que le bailleur n'a pas le droit de demander, loyer trop beau.

import type { Annonce } from './types'

export interface Signal {
  id: string
  texte: string
  /** Pour la liste des annonces : « paiement par mandat ». */
  court: string
  /** Arnaque probable (et non simple abus) : on le montre jusque dans la liste. */
  arnaque: boolean
}

const plat = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')

const MOTIFS: (Signal & { re: RegExp })[] = [
  {
    id: 'mandat',
    court: 'paiement par mandat',
    re: /mandat cash|western union|moneygram|transcash|neosurf|paysafecard|\bpcs\b|carte (?:bancaire )?prepayee|coupons? (?:de recharge|prepaye)/,
    texte: 'Paiement par mandat, Western Union ou carte prépayée : arnaque classique',
    arnaque: true,
  },
  {
    id: 'avance',
    court: 'argent avant la visite',
    re: /(?:virement|verser|versement|payer|paiement|acompte|caution|depot|loyer)[^.!?\n]{0,50}avant (?:la |toute |une )?visite|reserver (?:le logement|l'appartement|l'appart) (?:avec|contre|en versant)/,
    texte: 'De l’argent demandé avant la visite : arnaque',
    arnaque: true,
  },
  {
    id: 'etranger',
    court: 'propriétaire « à l’étranger »',
    re: /(?:je suis|suis actuellement|vis|habite|travaille|installe|reside|demenage|parti|partie) (?:actuellement |maintenant |desormais )?(?:a l'etranger|en (?:angleterre|espagne|irlande|ecosse|italie|allemagne|afrique|suisse|belgique)|au (?:canada|royaume-uni|portugal|senegal|cameroun|benin)|a (?:londres|dubai|madrid|geneve))|mute(?:e)? (?:a l'etranger|en |au |a (?!lille))|en mission (?:humanitaire|a l'etranger)/,
    texte: 'Propriétaire « à l’étranger » qui ne peut pas faire visiter : arnaque classique',
    arnaque: true,
  },
  {
    id: 'cles',
    court: 'clés par colis',
    re: /(?:envoyer|envoie|envoi|expedier|expedie|recevoir|recevrez|remettre) (?:les |des |vos )?cles|cles (?:par|en) (?:la )?(?:poste|colis|courrier|dhl|ups|fedex|chronopost)|via airbnb|par (?:l'intermediaire d')?airbnb|(?:dhl|ups|fedex|chronopost)[^.!?\n]{0,40}cles/,
    texte: 'Clés envoyées par colis ou location « via Airbnb » : arnaque',
    arnaque: true,
  },
  {
    id: 'sans_visite',
    court: 'sans visite',
    re: /(?<!(?:pas de|aucune|jamais de) (?:location|reservation|dossier|signature) )sans visite|pas besoin de visite|visite (?:impossible|pas possible)|(?:ne peux|ne peut|ne pourrai) pas (?:vous )?faire visiter/,
    texte: 'Location sans visite : ne payez rien sans avoir visité',
    arnaque: true,
  },
  {
    id: 'reservation',
    court: 'frais de réservation',
    re: /cheque de reservation|frais de reservation|cheque de garantie avant/,
    texte: 'Chèque ou frais de réservation : interdits',
    arnaque: false,
  },
  {
    id: 'releves',
    court: 'relevés de compte demandés',
    re: /releves? (?:de compte|bancaires?)|bonne tenue de compte|autorisation de prelevement/,
    texte: 'Demande des relevés de compte ou une autorisation de prélèvement : pièces interdites',
    arnaque: false,
  },
  {
    id: 'pieces',
    court: 'pièces interdites demandées',
    re: /carte vitale|photo d'identite|casier judiciaire|dossier medical|contrat de mariage|jugement de divorce/,
    texte: 'Demande des pièces interdites (carte Vitale, photo, casier, contrat de mariage…)',
    arnaque: false,
  },
  {
    id: 'messagerie',
    court: 'contact par messagerie',
    re: /whatsapp|uniquement par (?:mail|e-mail|email|courriel|sms)|contact(?:ez-moi|er)? (?:uniquement |seulement )?(?:par|sur) (?:mail|e-mail|email|courriel)/,
    texte: 'Contact par WhatsApp ou e-mail : demandez aussi un appel et une visite',
    arnaque: false,
  },
]

/** Sous ce loyer au m² (hors charges), autour de Lille, une annonce est trop belle pour être vraie. */
export const LOYER_M2_SUSPECT = 7

/**
 * Les signaux trouvés dans le texte de l'annonce et nos notes, et un loyer
 * anormalement bas (moitié du loyer de référence majoré quand il est donné,
 * sinon moins de 7 €/m²).
 */
export function signauxMefiance(a: Pick<Annonce, 'texte_source' | 'notes' | 'loyer_hc' | 'surface' | 'loyer_ref_majore'>): Signal[] {
  const texte = plat(`${a.texte_source ?? ''}\n${a.notes ?? ''}`)
  const out: Signal[] = MOTIFS.filter((m) => m.re.test(texte)).map(({ id, texte, court, arnaque }) => ({ id, texte, court, arnaque }))
  if (a.loyer_hc && a.surface && a.surface >= 15) {
    const m2 = a.loyer_hc / a.surface
    const seuil = a.loyer_ref_majore ? a.loyer_ref_majore / 2 : LOYER_M2_SUSPECT
    if (m2 < seuil)
      out.push({
        id: 'prix',
        court: 'loyer très bas',
        texte: `Loyer très bas pour la surface (${m2.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} €/m²) : vérifiez que l’annonce est réelle avant tout échange d’argent`,
        arnaque: false,
      })
  }
  return out
}
