// Carte des annonces. Chargée à la demande : Leaflet ne pèse rien tant
// qu'on ne bascule pas sur la carte.

import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { estElimine, loyerTotal, score } from '../calcul'
import { SECTEURS } from '../guide'
import type { Annonce, Avis, Membre, Reglages } from '../types'

function echappe(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function couleur(total: number | null, elimine: boolean): string {
  if (elimine) return '#8a8f98'
  if (total == null) return '#5f6672'
  return total >= 70 ? '#2f6f4e' : total >= 45 ? '#b7791f' : '#a4342b'
}

export default function Carte({
  annonces,
  avis,
  membres,
  reglages,
  onOuvrir,
}: {
  annonces: Annonce[]
  avis: Avis[]
  membres: Membre[]
  reglages: Reglages
  onOuvrir: (a: Annonce) => void
}) {
  const conteneur = useRef<HTMLDivElement>(null)
  // La fonction change à chaque rendu : la garder dans une référence évite
  // de reconstruire toute la carte pour rien.
  const ouvrir = useRef(onOuvrir)
  useEffect(() => {
    ouvrir.current = onOuvrir
  })

  useEffect(() => {
    if (!conteneur.current) return
    const carte = L.map(conteneur.current).setView([50.62, 3.15], 11)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(carte)

    const points: L.LatLngExpression[] = []

    for (const s of SECTEURS)
      L.circle([s.lat, s.lon], {
        radius: 1200,
        color: s.type === 'vise' ? '#2b5f8f' : '#8a8f98',
        weight: 1,
        fillOpacity: 0.08,
        dashArray: s.type === 'vise' ? undefined : '4 4',
      })
        .bindTooltip(echappe(s.nom))
        .addTo(carte)

    for (const m of membres) {
      if (!m.travail) continue
      points.push([m.travail.lat, m.travail.lon])
      L.marker([m.travail.lat, m.travail.lon], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:#16181a;color:#fff;border-radius:999px;padding:3px 8px;font:600 12px system-ui;white-space:nowrap;transform:translate(-50%,-50%);display:inline-block">💼 ${echappe(m.prenom)}</div>`,
          iconSize: [0, 0],
        }),
      }).addTo(carte)
    }

    for (const a of annonces) {
      if (a.lat == null || a.lon == null) continue
      points.push([a.lat, a.lon])
      const s = score(a, avis.filter((v) => v.annonce_id === a.id), membres, reglages)
      const elimine = estElimine(a, reglages)
      const fond = couleur(s.total, elimine)
      const marqueur = L.marker([a.lat, a.lon], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:${fond};color:#fff;border:2px solid #fff;border-radius:10px;padding:2px 6px;font:700 13px system-ui;box-shadow:0 1px 4px rgba(0,0,0,.35);transform:translate(-50%,-100%);display:inline-block">${s.total ?? '?'}</div>`,
          iconSize: [0, 0],
        }),
      }).addTo(carte)
      const cc = loyerTotal(a)
      const contenu = document.createElement('div')
      contenu.innerHTML = `<div style="font:600 14px system-ui">${echappe(a.titre || 'Sans titre')}</div>
        <div style="font:13px system-ui;color:#5f6672;margin-top:2px">${cc != null ? `${Math.round(cc)} € CC${a.parking_prix ? ' avec parking' : ''}` : 'Prix inconnu'}${a.surface ? ` · ${a.surface} m²` : ''}</div>`
      const bouton = document.createElement('button')
      bouton.textContent = 'Ouvrir la fiche'
      bouton.style.cssText = 'margin-top:8px;font:600 13px system-ui;color:#2f6f4e;background:none;border:0;padding:0;cursor:pointer'
      bouton.addEventListener('click', () => ouvrir.current(a))
      contenu.appendChild(bouton)
      marqueur.bindPopup(contenu)
    }

    if (points.length > 1) carte.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 })
    else if (points.length === 1) carte.setView(points[0], 13)

    return () => {
      carte.remove()
    }
  }, [annonces, avis, membres, reglages])

  return <div ref={conteneur} className="isolate h-[62dvh] w-full overflow-hidden rounded-2xl border border-line" />
}
