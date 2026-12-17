// Les cartons du déménagement : un numéro écrit au feutre sur chaque carton,
// une couleur par pièce (un bout de scotch de couleur suffit), et la liste de
// ce qu'il y a dedans pour retrouver la bouilloire le premier soir.

import type { Carton, StatutCarton } from './types'

/** Les pièces où vont les cartons, avec une couleur facile à trouver en scotch ou en gommettes. */
export const PIECES_CARTON: { nom: string; couleur: string; scotch: string }[] = [
  { nom: 'Cuisine', couleur: '#c13434', scotch: 'rouge' },
  { nom: 'Salon', couleur: '#e08a1e', scotch: 'orange' },
  { nom: 'Chambre', couleur: '#2f6fd0', scotch: 'bleu' },
  { nom: 'Salle de bain', couleur: '#18a0a8', scotch: 'turquoise' },
  { nom: 'Bureau', couleur: '#7b4bc4', scotch: 'violet' },
  { nom: 'Entrée', couleur: '#d4b106', scotch: 'jaune' },
  { nom: 'Cave, garage', couleur: '#6b6b6b', scotch: 'gris' },
  { nom: 'Divers', couleur: '#2f7d43', scotch: 'vert' },
]

export const couleurPiece = (piece: string) => PIECES_CARTON.find((p) => p.nom === piece)?.couleur ?? '#2f7d43'

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Blanc ou noir, le plus lisible sur cette couleur. */
export function texteSur(couleur: string): '#ffffff' | '#111111' {
  const l = luminance(couleur)
  return (1.05 / (l + 0.05) >= (l + 0.05) / (luminance('#111111') + 0.05)) ? '#ffffff' : '#111111'
}
export const scotchPiece = (piece: string) => PIECES_CARTON.find((p) => p.nom === piece)?.scotch ?? 'vert'

export const STATUTS_CARTON: { id: StatutCarton; label: string }[] = [
  { id: 'pret', label: 'Prêt' },
  { id: 'arrive', label: 'Arrivé' },
  { id: 'deballe', label: 'Déballé' },
]

/** Le statut suivant, d'un geste : prêt → arrivé → déballé → prêt. */
export function statutSuivant(s: StatutCarton): StatutCarton {
  return s === 'pret' ? 'arrive' : s === 'arrive' ? 'deballe' : 'pret'
}

const plat = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/**
 * « Où est la bouilloire ? » : les cartons dont le contenu ou la pièce
 * contient chacun des mots cherchés (sans accents ni majuscules), ou celui
 * qui porte ce numéro.
 */
export function chercherCartons(cartons: Carton[], recherche: string): Carton[] {
  const q = plat(recherche.trim())
  if (!q) return cartons
  const numero = /^\d+$/.test(q.replace(/^n[°o]?\s*/, '')) ? Number(q.replace(/^n[°o]?\s*/, '')) : null
  const mots = q.split(/\s+/).map((m) => m.replace(/s$/, ''))
  return cartons.filter((c) => {
    if (numero != null) return c.numero === numero
    const texte = plat(`${c.contenu} ${c.piece} ${c.chez ?? ''}`)
    return mots.every((m) => texte.includes(m))
  })
}

export interface BilanCartons {
  total: number
  fragiles: number
  urgents: number
  arrives: number
  deballes: number
  parPiece: { piece: string; n: number }[]
}

export function bilanCartons(cartons: Carton[]): BilanCartons {
  const parPiece = new Map<string, number>()
  for (const c of cartons) parPiece.set(c.piece, (parPiece.get(c.piece) ?? 0) + 1)
  const ordre = (p: string) => {
    const i = PIECES_CARTON.findIndex((x) => x.nom === p)
    return i < 0 ? PIECES_CARTON.length : i
  }
  return {
    total: cartons.length,
    fragiles: cartons.filter((c) => c.fragile).length,
    urgents: cartons.filter((c) => c.urgent).length,
    arrives: cartons.filter((c) => c.statut !== 'pret').length,
    deballes: cartons.filter((c) => c.statut === 'deballe').length,
    parPiece: [...parPiece].map(([piece, n]) => ({ piece, n })).sort((a, b) => ordre(a.piece) - ordre(b.piece) || a.piece.localeCompare(b.piece)),
  }
}

const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * Une page A4 d'étiquettes à imprimer (huit par page) : le numéro en grand,
 * la pièce sur un bandeau de sa couleur, fragile, à ouvrir en premier.
 */
export function pageEtiquettes(cartons: Carton[]): string {
  const etiquettes = [...cartons]
    .sort((a, b) => a.numero - b.numero)
    .map(
      (c) => `<div class="e">
  <div class="b" style="background:${couleurPiece(c.piece)};color:${texteSur(couleurPiece(c.piece))}">${echapper(c.piece)}</div>
  <div class="n">${c.numero}</div>
  <div class="c">${echapper(c.contenu)}</div>
  <div class="m">${c.fragile ? '<b>FRAGILE</b>' : ''}${c.urgent ? '<b>À OUVRIR EN PREMIER</b>' : ''}<span>↑ HAUT</span></div>
</div>`,
    )
    .join('\n')
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Étiquettes des cartons</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  @page { size: A4; margin: 8mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: system-ui, sans-serif; color: #111; }
  .g { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
  .e { border: 1.5px dashed #999; border-radius: 4mm; height: 66mm; overflow: hidden; display: flex; flex-direction: column; break-inside: avoid; }
  .b { font-weight: 800; font-size: 20pt; text-transform: uppercase; letter-spacing: .04em; padding: 2mm 4mm; }
  .n { font-size: 54pt; font-weight: 900; line-height: 1; padding: 1mm 4mm 0; }
  .c { flex: 1; font-size: 10pt; padding: 1mm 4mm; overflow: hidden; }
  .m { display: flex; gap: 3mm; flex-wrap: wrap; align-items: center; padding: 0 4mm 2.5mm; font-size: 10pt; }
  .m b { border: 2px solid #c00; color: #c00; border-radius: 2mm; padding: .3mm 1.5mm; }
  .m span { margin-left: auto; font-weight: 700; }
  .aide { font-size: 11pt; margin: 0 0 6mm; }
  @media print { .aide { display: none; } }
</style></head>
<body>
<p class="aide">Imprimez cette page (A4), découpez les étiquettes et scotchez-les sur deux côtés de chaque carton.</p>
<div class="g">
${etiquettes}
</div>
</body></html>`
}
