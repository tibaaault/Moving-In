import { describe, expect, it } from 'vitest'
import { signauxMefiance } from '../mefiance'

const a = (texte_source: string | null, x: Partial<{ notes: string; loyer_hc: number; surface: number; loyer_ref_majore: number }> = {}) => ({
  texte_source,
  notes: x.notes ?? null,
  loyer_hc: x.loyer_hc ?? 750,
  surface: x.surface ?? 45,
  loyer_ref_majore: x.loyer_ref_majore ?? null,
})
const ids = (t: string | null, x = {}) => signauxMefiance(a(t, x)).map((s) => s.id)

describe('méfiance', () => {
  it('ne voit rien dans une annonce ordinaire', () => {
    expect(
      ids(`Appartement T2 de 45 m² au 2e étage avec ascenseur, Vieux-Lille. Séjour lumineux, cuisine équipée, chambre, salle d'eau, WC séparé.
Place de parking en sous-sol. Loyer 750 € + 60 € de charges. Dépôt de garantie : 750 €. Honoraires 450 €. Visites le samedi, contactez l'agence au 03 20 00 00 00.
Pièces à fournir : pièce d'identité, trois derniers bulletins de salaire, avis d'imposition, contrat de travail.`),
    ).toEqual([])
  })

  it('repère les arnaques classiques', () => {
    expect(ids('Paiement du premier loyer par mandat cash ou coupons PCS.')).toEqual(['mandat'])
    expect(ids('Merci de faire un virement de la caution avant la visite pour bloquer le logement.')).toEqual(['avance'])
    expect(ids('Je suis actuellement à l’étranger pour mon travail, je ne peux pas faire visiter.')).toEqual(['etranger', 'sans_visite'])
    expect(ids('Je vous enverrai les clés par DHL dès réception du dépôt.')).toEqual(['cles'])
    expect(ids('La location se fait via Airbnb pour votre sécurité.')).toEqual(['cles'])
    expect(ids('Je suis muté en Espagne.')).toEqual(['etranger'])
    // Muté à Lille : rien à redire.
    expect(ids('Je suis muté à Lille, je libère l’appartement.')).toEqual([])
    expect(signauxMefiance(a('Mandat cash')).every((s) => s.arnaque)).toBe(true)
    expect(ids('Location sans visite possible, je vous envoie le bail.')).toEqual(['sans_visite'])
    // Une agence sérieuse qui l'écrit : rien à redire.
    expect(ids('Pas de visite le dimanche. Aucune location sans visite.')).toEqual([])
  })

  it('repère les pièces et frais interdits, et la messagerie seule', () => {
    expect(ids('Fournir vos trois derniers relevés de compte et une photo d’identité.')).toEqual(['releves', 'pieces'])
    expect(ids('Un chèque de réservation de 300 € sera demandé.')).toEqual(['reservation'])
    expect(ids('Contact uniquement par mail ou WhatsApp.')).toEqual(['messagerie'])
    expect(signauxMefiance(a('Chèque de réservation')).some((s) => s.arnaque)).toBe(false)
  })

  it('lit aussi nos notes (les messages du « propriétaire »)', () => {
    expect(ids(null, { notes: 'Il dit qu’il habite au Canada et propose d’envoyer les clés' })).toEqual(['etranger', 'cles'])
  })

  it('trouve un loyer trop beau pour être vrai', () => {
    expect(ids(null, { loyer_hc: 280, surface: 45 })).toEqual(['prix'])
    expect(ids(null, { loyer_hc: 400, surface: 45 })).toEqual([])
    // Avec le loyer de référence majoré : moins de la moitié.
    expect(ids(null, { loyer_hc: 350, surface: 45, loyer_ref_majore: 16 })).toEqual(['prix'])
    expect(ids(null, { loyer_hc: 380, surface: 45, loyer_ref_majore: 16 })).toEqual([])
    expect(signauxMefiance(a(null, { loyer_hc: 280, surface: 45 }))[0].texte).toContain('6,2 €/m²')
  })
})
