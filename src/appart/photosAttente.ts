// Photos prises sans réseau : gardées sur le téléphone (IndexedDB) jusqu'à
// ce qu'elles soient envoyées. Elles ne quittent jamais l'appareil autrement.

const BASE = 'moving-in'
const MAGASIN = 'photos-en-attente'

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, non) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => non(r.error)
  })
}

async function requete<T>(mode: IDBTransactionMode, f: (m: IDBObjectStore) => IDBRequest): Promise<T> {
  const base = await ouvrir()
  try {
    return await new Promise<T>((ok, non) => {
      const r = f(base.transaction(MAGASIN, mode).objectStore(MAGASIN))
      r.onsuccess = () => ok(r.result as T)
      r.onerror = () => non(r.error)
    })
  } finally {
    base.close()
  }
}

export const garderPhoto = (chemin: string, blob: Blob) => requete<void>('readwrite', (m) => m.put(blob, chemin))
export const photoGardee = (chemin: string) => requete<Blob | undefined>('readonly', (m) => m.get(chemin))
export const oublierPhoto = (chemin: string) => requete<void>('readwrite', (m) => m.delete(chemin))
export const oublierToutesPhotos = () => requete<void>('readwrite', (m) => m.clear())
