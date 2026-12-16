// Annonce reçue par le bouton « Partager » d'une autre application (Android,
// application installée) : le manifeste envoie ?titre=…&texte=…&lien=…

export function lirePartage(search = globalThis.location?.search ?? ''): string | null {
  const p = new URLSearchParams(search)
  const titre = p.get('titre')?.trim()
  const texte = p.get('texte')?.trim()
  const lien = p.get('lien')?.trim()
  const morceaux: string[] = []
  if (titre && !texte?.includes(titre)) morceaux.push(titre)
  if (texte) morceaux.push(texte)
  // Beaucoup d'applications mettent déjà le lien dans le texte.
  if (lien && !texte?.includes(lien)) morceaux.push(lien)
  return morceaux.length ? morceaux.join('\n') : null
}
