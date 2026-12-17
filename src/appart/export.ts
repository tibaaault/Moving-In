// Export de nos données : une sauvegarde complète (JSON) et les annonces en
// tableau (CSV, lisible par Excel, Numbers ou Google Sheets).

import { loyerCC, score, trajetsMembres } from './calcul'
import type { Donnees } from './db'
import { PARKINGS, STATUTS } from './regles'

/** Champ CSV : entre guillemets si besoin, guillemets doublés. */
function champ(v: unknown): string {
  if (v == null) return ''
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function annoncesCsv(d: Donnees): string {
  const membresAvecTravail = d.membres.filter((m) => m.travail)
  const entetes = [
    'Titre', 'Ville', 'Adresse', 'Statut', 'Score', 'Loyer HC', 'Charges', 'Loyer CC', 'Parking en plus', 'Surface (m²)', 'Pièces',
    'DPE', 'Parking', 'Balcon', 'Étage', 'Disponible le', 'Visite le', 'Frais d’agence', 'Dépôt',
    ...membresAvecTravail.map((m) => `Voiture ${m.prenom} (min)`),
    'Lien', 'Ajoutée le',
  ]
  const lignes = d.annonces.map((a) => {
    const s = score(a, d.avis.filter((v) => v.annonce_id === a.id), d.membres, d.foyer.reglages)
    const trajets = trajetsMembres(a, membresAvecTravail)
    return [
      a.titre, a.ville, a.adresse, STATUTS.find((x) => x.id === a.statut)?.label, s.total,
      a.loyer_hc, a.charges, loyerCC(a), a.parking_prix, a.surface, a.pieces, a.dpe,
      PARKINGS.find((p) => p.id === a.parking)?.label, a.balcon == null ? '' : a.balcon ? 'oui' : 'non', a.etage,
      a.disponible_le?.slice(0, 10), a.visite_le?.replace('T', ' '), a.frais_agence, a.depot,
      ...membresAvecTravail.map((m) => trajets.find((t) => t.membre.user_id === m.user_id)?.trajet.voiture),
      a.url, a.created_at?.slice(0, 10),
    ].map(champ).join(';')
  })
  // BOM : Excel reconnaît l'UTF-8 (accents) ; point-virgule : séparateur français.
  return '﻿' + [entetes.map(champ).join(';'), ...lignes].join('\r\n')
}

export function sauvegardeJson(d: Donnees, maintenant = new Date()): string {
  return JSON.stringify({ application: 'Moving In', exporte_le: maintenant.toISOString(), ...d }, null, 2)
}

export function telecharger(nom: string, contenu: string, type: string) {
  const url = URL.createObjectURL(new Blob([contenu], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
