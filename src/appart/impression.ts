// Le plan à imprimer, à l'échelle : pour vérifier une mesure au magasin de
// meubles, le montrer aux déménageurs ou griffonner dessus en visite.

import { battant, boite, bornes, COULEURS_CATEGORIE, estFixe, forme, liste, modele, murs, pieceEn, surface, TYPES_PIECE, type Plan } from './plan'

/** Échelles d'architecte, de la plus grande à la plus petite. */
export const ECHELLES = [20, 25, 50, 75, 100, 150, 200]

/** Zone de dessin d'une A4 (mm), en-tête et barre d'échelle déduits. */
export const ZONES = { paysage: { l: 277, h: 158 }, portrait: { l: 190, h: 235 } }

/** Marge autour du logement, en cm, pour les cotes et la flèche du nord. */
const MARGE = 70

/**
 * L'échelle et le sens de la feuille qui donnent le plus grand dessin :
 * 1:50 pour un T2, 1:75 ou 1:100 pour plus grand. Au-delà de 1:200, une
 * échelle juste à la taille de la feuille.
 */
export function miseEnPage(largeurCm: number, hauteurCm: number): { echelle: number; sens: 'paysage' | 'portrait' } {
  const l = largeurCm + 2 * MARGE
  const h = hauteurCm + 2 * MARGE
  const besoin = (z: { l: number; h: number }) => Math.max((l * 10) / z.l, (h * 10) / z.h)
  const choix = (['paysage', 'portrait'] as const).map((sens) => {
    const b = besoin(ZONES[sens])
    return { sens, echelle: ECHELLES.find((e) => e >= b) ?? Math.ceil(b) }
  })
  return choix.sort((a, b) => a.echelle - b.echelle)[0]
}

const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const m2 = (cm2: number) => `${(Math.round(cm2 / 1000) / 10).toLocaleString('fr-FR')} m²`
const metres = (cm: number) => `${(cm / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`
const cm = (v: number) => Math.round(v)

/** Le dessin du plan, en centimètres, avec sa taille réelle sur la feuille. */
export function svgPlan(plan: Plan, echelle: number): string | null {
  const b = bornes(plan)
  if (!b) return null
  // Taille du texte : des millimètres sur la feuille, convertis en cm du plan.
  const mm = (v: number) => (v * echelle) / 10
  const x0 = b.x1 - MARGE
  const y0 = b.y1 - MARGE
  const L = b.x2 - b.x1 + 2 * MARGE
  const H = b.y2 - b.y1 + 2 * MARGE
  const tient = (texte: string, taille: number, place: number) => texte.length * 0.56 * taille <= place

  const pieces = liste(plan.pieces)
    .map((p) => {
      const cx = p.x + p.l / 2
      const cy = p.y + p.p / 2
      let t = mm(3.2)
      while (t > mm(2) && !tient(p.nom, t, p.l - mm(2))) t *= 0.9
      const dims = `${metres(p.l)} × ${metres(p.p)}`
      const petit = mm(2.4)
      const lignes = [
        tient(p.nom, t, p.l - mm(2)) && p.p > 2.4 * t ? `<text x="${cx}" y="${cy - petit * 0.9}" font-size="${t.toFixed(1)}" font-weight="700">${echapper(p.nom)}</text>` : '',
        tient(dims, petit, p.l - mm(2)) && p.p > 4 * petit ? `<text x="${cx}" y="${cy + petit * 0.6}" font-size="${petit.toFixed(1)}">${dims}</text>` : '',
        tient('00,0 m²', petit, p.l - mm(2)) && p.p > 5.5 * petit ? `<text x="${cx}" y="${cy + petit * 1.8}" font-size="${petit.toFixed(1)}" fill="#555">${m2(p.l * p.p)}</text>` : '',
      ]
      return `<rect x="${p.x}" y="${p.y}" width="${p.l}" height="${p.p}" fill="${TYPES_PIECE[p.type]?.sol ?? '#eee'}" fill-opacity=".55"/>${lignes.join('')}`
    })
    .join('')

  const ordre = liste(plan.meubles)
    .slice()
    .sort((x, y) => Number(!modele(x.type).plat) - Number(!modele(y.type).plat))
  const meubles = ordre
    .map((m) => {
      const couleur = m.couleur ?? COULEURS_CATEGORIE[modele(m.type).categorie]
      const style = `fill="${couleur}" fill-opacity="${modele(m.type).plat ? 0.2 : 0.35}" stroke="#333" stroke-width="${mm(0.25).toFixed(2)}"`
      const f = forme(m)
      const contour = f && 'cercle' in f ? `<circle cx="${f.cercle.cx}" cy="${f.cercle.cy}" r="${f.cercle.r}" ${style}/>` : f ? `<path d="${f.chemin}" ${style}/>` : (() => {
        const x = boite(m)
        return `<rect x="${x.x1}" y="${x.y1}" width="${x.x2 - x.x1}" height="${x.y2 - x.y1}" ${style}/>`
      })()
      const x = boite(m)
      const place = x.x2 - x.x1 - mm(1)
      let t = mm(1.8)
      if (!tient(m.nom, t, place)) t = mm(1.4)
      const nom = tient(m.nom, t, place) && x.y2 - x.y1 > 1.6 * t ? `<text x="${m.x}" y="${m.y}" font-size="${t.toFixed(1)}" fill="#222">${echapper(m.nom)}</text>` : ''
      return contour + nom
    })
    .join('')

  const lesMurs = murs(plan).filter((w) => w.z1 === 0)
  const trait = (w: (typeof lesMurs)[number]) => (w.o === 'h' ? [w.a, w.c, w.b, w.c] : [w.c, w.a, w.c, w.b])
  const pleins = lesMurs
    .filter((w) => w.z2 >= 150)
    .map((w) => {
      const [a, c, d, e] = trait(w)
      return `<line x1="${a}" y1="${c}" x2="${d}" y2="${e}"/>`
    })
    .join('')
  // Allèges de fenêtre et garde-corps : un trait fin et bleu.
  const bas = lesMurs
    .filter((w) => w.z2 < 150)
    .map((w) => {
      const [a, c, d, e] = trait(w)
      return `<line x1="${a}" y1="${c}" x2="${d}" y2="${e}"/>`
    })
    .join('')

  const portes = liste(plan.ouvertures)
    .map((o) => {
      const p = plan.pieces?.[o.piece]
      const bt = p && battant(o, p)
      if (!bt) return ''
      const u = { x: bt.ouverte.x - bt.charniere.x, y: bt.ouverte.y - bt.charniere.y }
      const v = { x: bt.fermee.x - bt.charniere.x, y: bt.fermee.y - bt.charniere.y }
      const sens = u.x * v.y - u.y * v.x > 0 ? 1 : 0
      return `<line x1="${bt.charniere.x}" y1="${bt.charniere.y}" x2="${bt.ouverte.x}" y2="${bt.ouverte.y}"/><path d="M ${bt.ouverte.x} ${bt.ouverte.y} A ${o.largeur} ${o.largeur} 0 0 ${sens} ${bt.fermee.x} ${bt.fermee.y}" stroke-dasharray="${mm(1).toFixed(1)} ${mm(0.8).toFixed(1)}"/>`
    })
    .join('')

  // Cotes extérieures : la largeur au-dessus, la longueur à gauche.
  const t = mm(2.6)
  const ecart = MARGE * 0.45
  const tic = mm(1.2)
  const cotes = `<g stroke="#333" stroke-width="${mm(0.2).toFixed(2)}">
<line x1="${b.x1}" y1="${b.y1 - ecart}" x2="${b.x2}" y2="${b.y1 - ecart}"/><line x1="${b.x1}" y1="${b.y1 - ecart - tic}" x2="${b.x1}" y2="${b.y1 - ecart + tic}"/><line x1="${b.x2}" y1="${b.y1 - ecart - tic}" x2="${b.x2}" y2="${b.y1 - ecart + tic}"/>
<line x1="${b.x1 - ecart}" y1="${b.y1}" x2="${b.x1 - ecart}" y2="${b.y2}"/><line x1="${b.x1 - ecart - tic}" y1="${b.y1}" x2="${b.x1 - ecart + tic}" y2="${b.y1}"/><line x1="${b.x1 - ecart - tic}" y1="${b.y2}" x2="${b.x1 - ecart + tic}" y2="${b.y2}"/>
</g><text x="${(b.x1 + b.x2) / 2}" y="${b.y1 - ecart - t * 0.7}" font-size="${t.toFixed(1)}">${metres(b.x2 - b.x1)}</text><text x="${b.x1 - ecart - t * 0.7}" y="${(b.y1 + b.y2) / 2}" font-size="${t.toFixed(1)}" transform="rotate(-90 ${b.x1 - ecart - t * 0.7} ${(b.y1 + b.y2) / 2})">${metres(b.y2 - b.y1)}</text>`

  let nord = ''
  if (plan.nord != null) {
    const r = Math.min(MARGE * 0.35, mm(5))
    const cx = b.x2 + MARGE - r * 1.4
    const cy = b.y1 - MARGE + r * 1.6
    nord = `<g transform="rotate(${plan.nord} ${cx} ${cy})"><path d="M ${cx} ${cy - r} L ${cx + r * 0.45} ${cy + r * 0.7} L ${cx} ${cy + r * 0.35} L ${cx - r * 0.45} ${cy + r * 0.7} Z" fill="#222"/></g><text x="${cx}" y="${cy + r * 1.75}" font-size="${mm(2.4).toFixed(1)}" font-weight="700">N</text>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${((L * 10) / echelle).toFixed(1)}mm" height="${((H * 10) / echelle).toFixed(1)}mm" viewBox="${x0} ${y0} ${L} ${H}" font-family="system-ui, sans-serif" text-anchor="middle" dominant-baseline="middle" role="img" aria-label="Plan à l'échelle 1:${echelle}">
${pieces}
${meubles}
<g fill="none" stroke="#333" stroke-width="${mm(0.25).toFixed(2)}">${portes}</g>
<g stroke="#7fb3cc" stroke-width="5">${bas}</g>
<g stroke="#1f1f1f" stroke-width="10" stroke-linecap="square">${pleins}</g>
${cotes}
${nord}
</svg>`
}

/** Barre d'échelle de 2 m, en millimètres réels. */
function barre(echelle: number): string {
  const m = 1000 / echelle
  return `<svg width="${(2 * m + 30).toFixed(1)}mm" height="9mm" viewBox="0 0 ${2 * m + 30} 9" font-family="system-ui, sans-serif" font-size="3">
<rect x="1" y="1" width="${m}" height="2" fill="#222"/><rect x="${1 + m}" y="1" width="${m}" height="2" fill="#fff" stroke="#222" stroke-width=".3"/>
<text x="1" y="7">0</text><text x="${m - 1}" y="7">1 m</text><text x="${2 * m - 1}" y="7">2 m</text></svg>`
}

export interface LigneMeuble {
  nom: string
  dims: string
  piece: string
}

/** Les meubles posés, pièce par pièce, avec leurs dimensions. */
export function inventaire(plan: Plan): LigneMeuble[] {
  return liste(plan.meubles)
    .filter((m) => !estFixe(m.type))
    .map((m) => ({ nom: m.nom, dims: `${cm(m.l)} × ${cm(m.p)}${m.h ? ` × ${cm(m.h)}` : ''} cm`, piece: pieceEn(plan, m.x, m.y)?.nom ?? 'Hors des pièces' }))
    .sort((a, b) => a.piece.localeCompare(b.piece, 'fr') || a.nom.localeCompare(b.nom, 'fr'))
}

/** La page HTML à imprimer : le plan à l'échelle, puis pièces et meubles. */
export function pagePlan(plan: Plan, titre: string): string | null {
  const b = bornes(plan)
  if (!b) return null
  const { echelle, sens } = miseEnPage(b.x2 - b.x1, b.y2 - b.y1)
  const svg = svgPlan(plan, echelle)
  if (!svg) return null
  const pieces = liste(plan.pieces)
    .slice()
    .sort((a, c) => c.l * c.p - a.l * a.p)
    .map((p) => `<tr><td>${echapper(p.nom)}</td><td>${metres(p.l)} × ${metres(p.p)}</td><td>${m2(p.l * p.p)}</td></tr>`)
    .join('')
  const meubles = inventaire(plan)
    .map((m) => `<tr><td>${echapper(m.nom)}</td><td>${m.dims}</td><td>${echapper(m.piece)}</td></tr>`)
    .join('')
  const hauteur = plan.hauteur ? ` · ${metres(plan.hauteur)} sous plafond` : ''
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Plan · ${echapper(titre)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  @page { size: A4 ${sens === 'paysage' ? 'landscape' : 'portrait'}; margin: 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: system-ui, sans-serif; color: #111; }
  .aide { font-size: 11pt; margin: 4mm 0 6mm; padding: 3mm 4mm; background: #fff6d6; border-radius: 2mm; }
  h1 { font-size: 15pt; margin: 0; }
  .sous { font-size: 10pt; color: #555; margin: 1mm 0 3mm; }
  .feuille { break-after: page; }
  .dessin { display: flex; justify-content: center; }
  .pied { display: flex; justify-content: space-between; align-items: end; font-size: 9pt; color: #555; }
  h2 { font-size: 13pt; margin: 0 0 3mm; }
  table { border-collapse: collapse; width: 100%; font-size: 10.5pt; margin-bottom: 8mm; }
  td, th { text-align: left; padding: 1.6mm 2mm; border-bottom: .2mm solid #ddd; }
  th { font-size: 9pt; color: #555; font-weight: 600; }
  @media print { .aide { display: none; } }
</style></head><body>
<p class="aide">Imprimez à <b>100 %</b> (« taille réelle », pas « ajuster à la page ») : 1 cm sur la feuille = ${(echelle / 100).toLocaleString('fr-FR')} m en vrai. Vérifiez avec la barre d’échelle et une règle.</p>
<section class="feuille">
  <h1>${echapper(titre)}</h1>
  <div class="sous">Échelle 1:${echelle} · ${surface(plan).toLocaleString('fr-FR')} m² tracés${hauteur}${plan.esquisse ? ' · <b>esquisse : dimensions à vérifier</b>' : ''}</div>
  <div class="dessin">${svg}</div>
  <div class="pied">${barre(echelle)}<span>Notre appart</span></div>
</section>
<section>
  <h2>Pièces</h2>
  <table><thead><tr><th>Pièce</th><th>Dimensions</th><th>Surface</th></tr></thead><tbody>${pieces}</tbody></table>
  ${meubles ? `<h2>Meubles posés</h2><table><thead><tr><th>Meuble</th><th>L × P × H</th><th>Pièce</th></tr></thead><tbody>${meubles}</tbody></table>` : ''}
</section>
</body></html>`
}
