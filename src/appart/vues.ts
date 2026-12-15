// Les annonces déjà ouvertes sur cet appareil : sert au badge « Nouveau »
// sur celles que l'autre vient d'ajouter.

const CLE = 'moving-in.vues.'

export function lireVues(userId: string): Set<string> {
  try {
    const brut = localStorage.getItem(CLE + userId)
    return new Set(brut ? (JSON.parse(brut) as string[]) : [])
  } catch {
    return new Set()
  }
}

export function marquerVue(userId: string, annonceId: string): Set<string> {
  const vues = lireVues(userId)
  vues.add(annonceId)
  try {
    localStorage.setItem(CLE + userId, JSON.stringify([...vues]))
  } catch {
    // Stockage indisponible : le badge reviendra, sans gravité.
  }
  return vues
}
