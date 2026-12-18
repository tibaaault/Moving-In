import { describe, expect, it } from 'vitest'
import { adressePage, adresseRss, imageEpingle, imagesDeLaPage, lireLienPinterest, lireRss, tailles } from '../../../supabase/functions/appart-deco/pinterest.ts'
import { cout, hex, nettoyer, OBJETS, SCHEMA } from '../../../supabase/functions/appart-deco/analyse.ts'
import { CATALOGUE, exemple, liste } from '../plan'
import { budgetIdees, ideeEnAchat, ideesAAjouter, inspirer, texteBilan } from '../deco'

const H = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'

describe('liens Pinterest', () => {
  it('reconnaît tableaux, profils, épingles et liens courts', () => {
    expect(lireLienPinterest('https://www.pinterest.fr/lou/deco-salon/')).toEqual({ type: 'tableau', compte: 'lou', tableau: 'deco-salon' })
    expect(lireLienPinterest('Regarde ça : https://fr.pinterest.com/lou/d%C3%A9co-chambre/section-lit/ !')).toEqual({ type: 'tableau', compte: 'lou', tableau: 'd%C3%A9co-chambre' })
    expect(lireLienPinterest('pinterest.co.uk/lou/boho')).toEqual({ type: 'tableau', compte: 'lou', tableau: 'boho' })
    expect(lireLienPinterest('https://www.pinterest.fr/lou/')).toEqual({ type: 'profil', compte: 'lou' })
    expect(lireLienPinterest('https://www.pinterest.fr/lou/_saved/')).toEqual({ type: 'profil', compte: 'lou' })
    expect(lireLienPinterest('https://www.pinterest.com/pin/424605071146468183/')).toEqual({ type: 'epingle', id: '424605071146468183' })
    expect(lireLienPinterest('https://pin.it/3xYzAbC')).toEqual({ type: 'court', url: 'https://pin.it/3xYzAbC' })
    expect(lireLienPinterest('https://www.pinterest.fr/search/pins/?q=salon')).toBeNull()
    expect(lireLienPinterest('https://www.pinterest.fr/ideas/')).toBeNull()
    expect(lireLienPinterest('https://pinterest.evil.com/lou/deco/')).toBeNull()
    expect(lireLienPinterest('https://example.com/lou/deco/')).toBeNull()
    expect(lireLienPinterest('salon cosy')).toBeNull()
  })

  it('construit le flux et la page', () => {
    expect(adresseRss({ type: 'tableau', compte: 'lou', tableau: 'd%C3%A9co' })).toBe('https://www.pinterest.com/lou/d%C3%A9co.rss')
    expect(adresseRss({ type: 'profil', compte: 'lou' })).toBe('https://www.pinterest.com/lou/feed.rss')
    expect(adressePage({ type: 'tableau', compte: 'lou', tableau: '%E0%A4%A' })).toBe('https://www.pinterest.com/lou/%25E0%25A4%25A/')
    expect(adressePage({ type: 'epingle', id: '123456' })).toBe('https://www.pinterest.com/pin/123456/')
  })

  it('lit un flux RSS', () => {
    const item = (n: number, h: string) => `<item><title>Salon n°${n} &amp; plantes</title><link>https://www.pinterest.com/pin/12345${n}/</link>
      <description>&lt;a href=&quot;https://www.pinterest.com/pin/12345${n}/&quot;&gt;&lt;img src=&quot;https://i.pinimg.com/236x/${h.slice(0, 2)}/${h.slice(2, 4)}/${h.slice(4, 6)}/${h}.jpg&quot;&gt;&lt;/a&gt; Joli</description></item>`
    const xml = `<rss><channel>${item(1, H)}${item(2, H)}${item(3, H.replace('a1', 'ff'))}<item><title>Sans image</title></item></channel></rss>`
    const e = lireRss(xml)
    expect(e).toHaveLength(2)
    expect(e[0]).toEqual({
      image: `https://i.pinimg.com/564x/a1/b2/c3/${H}.jpg`,
      vignette: `https://i.pinimg.com/236x/a1/b2/c3/${H}.jpg`,
      lien: 'https://www.pinterest.com/pin/123451/',
      titre: 'Salon n°1 & plantes',
    })
    expect(lireRss(xml, 1)).toHaveLength(1)
  })

  it('reprend les images d’une page, sans doublon', () => {
    const html = `<img src="https://i.pinimg.com/originals/a1/b2/c3/${H}.png"> "https://i.pinimg.com/474x/a1/b2/c3/${H}.png" https://i.pinimg.com/75x75_RS/a1/b2/c3/${H}.jpg`
    expect(imagesDeLaPage(html).map((e) => e.image)).toEqual([`https://i.pinimg.com/564x/a1/b2/c3/${H}.png`])
    expect(tailles('https://s.pinimg.com/webapp/x.jpg')).toBeNull()
    const pin = `<meta property="og:image" content="https://i.pinimg.com/originals/a1/b2/c3/${H}.jpg"/><meta property="og:description" content="Chambre &quot;douce&quot;"/>`
    expect(imageEpingle(pin)).toMatchObject({ vignette: `https://i.pinimg.com/236x/a1/b2/c3/${H}.jpg`, titre: 'Chambre "douce"' })
  })
})

describe('analyse de Claude', () => {
  it('ne propose que des objets du catalogue', () => {
    for (const o of OBJETS) expect(CATALOGUE).toHaveProperty(o)
    expect(SCHEMA.properties.idees.items.properties.objet.enum).toContain('aucun')
  })

  it('vérifie et borne la réponse', () => {
    const brut = {
      titre: '  Japandi   chaleureux ',
      resume: 'Bois clair, lin, beaucoup de beige.',
      mots: ['calme', 'naturel', '', 'doux', 'épuré', 'chaud', 'trop'],
      palette: [{ nom: 'Lin', hex: '#D6CAB6', usage: 'murs' }, { nom: 'Faux', hex: 'beige', usage: '' }, { nom: 'Court', hex: '#abc', usage: 'touches' }],
      matieres: ['lin', 'chêne'],
      murs: { salon: { nom: 'Blanc chaud', hex: '#f1ebe0' }, chambre: { nom: 'Rien', hex: 'non' } },
      teintes: { canape: { nom: 'Lin', hex: '#d6cab6' }, bois: { nom: 'Chêne', hex: '#caa57c' }, textile: {}, accent: { nom: 'Rouille', hex: '#a0522d' } },
      idees: [
        { titre: 'Tapis en jute rond', detail: 'Sous la table basse.', piece: 'Salon', objet: 'tapis_rond', couleur: '#c8b28a', prix: 59.6, deja_prevu: false, epingles: [1, 3, 3, 9, 0] },
        { titre: 'Bougies', detail: '', piece: 'Cave', objet: 'licorne', couleur: '', prix: 0, deja_prevu: 'oui', epingles: 'x' },
        { titre: '', detail: 'sans titre' },
      ],
      conseil: 'Accrochez sans percer.',
    }
    const a = nettoyer(brut, 4)!
    expect(a.titre).toBe('Japandi chaleureux')
    expect(a.mots).toEqual(['calme', 'naturel', 'doux', 'épuré', 'chaud'])
    expect(a.palette.map((p) => p.hex)).toEqual(['#d6cab6', '#aabbcc'])
    expect(a.murs.salon.hex).toBe('#f1ebe0')
    expect(a.murs.chambre.hex).toBe('#ece3d3')
    expect(a.teintes.textile.hex).toBe('#d6cab6')
    expect(a.idees).toHaveLength(2)
    expect(a.idees[0]).toMatchObject({ objet: 'tapis_rond', prix: 60, epingles: [1, 3], piece: 'Salon' })
    expect(a.idees[1]).toMatchObject({ objet: null, couleur: null, prix: null, deja_prevu: false, epingles: [], piece: 'Partout' })
    expect(nettoyer({ titre: 'x' }, 1)).toBeNull()
    expect(nettoyer('texte', 1)).toBeNull()
  })

  it('compte le coût au tarif du modèle', () => {
    expect(hex('#ABCDEF')).toBe('#abcdef')
    expect(cout('claude-opus-5-5', 10000, 3000)).toBe(0.1)
    expect(cout('autre', 1e6, 0)).toBe(5)
  })
})

describe('appliquer une idée déco au plan', () => {
  const analyse = nettoyer(
    {
      titre: 'Japandi chaleureux',
      resume: 'Bois clair et lin.',
      murs: { salon: { nom: 'Lin', hex: '#e8dfcf' }, chambre: { nom: 'Sauge', hex: '#b3bfa5' } },
      teintes: { canape: { nom: 'Lin', hex: '#d6cab6' }, bois: { nom: 'Chêne', hex: '#caa57c' }, textile: { nom: 'Écru', hex: '#efe7d8' }, accent: { nom: 'Rouille', hex: '#a0522d' } },
      idees: [
        { titre: 'Tapis rond en jute', detail: 'Sous la table basse.', piece: 'Salon', objet: 'tapis_rond', couleur: '#c8b28a', prix: 60, deja_prevu: false, epingles: [1] },
        { titre: 'Grande plante', detail: '', piece: 'Salon', objet: 'plante', couleur: '', prix: 35, deja_prevu: false, epingles: [] },
        { titre: 'Deuxième tapis rond', detail: '', piece: 'Chambre', objet: 'tapis_rond', couleur: '#ffffff', prix: 40, deja_prevu: false, epingles: [] },
        { titre: 'Canapé en lin', detail: '', piece: 'Salon', objet: 'canape3', couleur: '#cfc3ae', prix: 450, deja_prevu: true, epingles: [] },
        { titre: 'Bougies', detail: '', piece: 'Partout', objet: 'aucun', couleur: '', prix: 15, deja_prevu: false, epingles: [] },
      ],
    },
    3,
  )!

  it('repeint, recolore et ajoute ce qui manque, à sa place', () => {
    const plan = exemple()
    const canape = liste(plan.meubles).find((m) => m.type === 'canape3')!
    const { modif, bilan } = inspirer(plan, analyse)
    const apres = modif(plan)
    const sejour = liste(apres.pieces).find((p) => p.type === 'sejour')!
    const chambre = liste(apres.pieces).find((p) => p.type === 'chambre')!
    expect(sejour.mur).toBe('#e8dfcf')
    expect(chambre.mur).toBe('#b3bfa5')
    expect(liste(apres.pieces).find((p) => p.type === 'sdb')?.mur).toBe(liste(plan.pieces).find((p) => p.type === 'sdb')?.mur)
    // Le canapé prend la couleur de l'idée « Canapé en lin », pas celle du groupe.
    expect(apres.meubles![canape.id].couleur).toBe('#cfc3ae')
    // Un seul tapis rond (le premier proposé), dans le séjour, et une plante.
    const tapis = liste(apres.meubles).filter((m) => m.type === 'tapis_rond')
    expect(tapis).toHaveLength(1)
    expect(tapis[0].couleur).toBe('#c8b28a')
    expect(tapis[0].x).toBeLessThan(sejour.x + sejour.l)
    expect(liste(apres.meubles).filter((m) => m.type === 'plante').length).toBe(liste(plan.meubles).filter((m) => m.type === 'plante').length + 1)
    expect(bilan.murs).toBeGreaterThanOrEqual(2)
    expect(bilan.ajoutes).toEqual(['Tapis rond', 'Grande plante'])
    expect(texteBilan(bilan)).toMatch(/pièces repeintes, \d+ meubles recolorés, 2 objets ajoutés\.$/)
    // Les mêmes objets (mêmes identifiants) quand la modification est rejouée ailleurs.
    expect(Object.keys(modif(plan).meubles!)).toEqual(Object.keys(apres.meubles!))
    // Rejouée : plus rien à ajouter.
    expect(inspirer(apres, analyse).bilan.ajoutes).toEqual([])
  })

  it('ignore un objet inconnu', () => {
    const plan = exemple()
    const bizarre = { ...analyse, idees: [{ ...analyse.idees[0], objet: 'aucun' as never }] }
    expect(inspirer(plan, bizarre).bilan.ajoutes).toEqual([])
  })

  it('ne touche pas à nos vrais meubles', () => {
    const plan = exemple()
    const canape = liste(plan.meubles).find((m) => m.type === 'canape3')!
    const apres = inspirer(plan, analyse, new Set([canape.id])).modif(plan)
    expect(apres.meubles![canape.id].couleur).toBe(canape.couleur)
  })

  it('prépare les idées pour la liste « Meubler »', () => {
    expect(ideeEnAchat(analyse.idees[0])).toEqual({ nom: 'Tapis rond en jute', piece: 'Salon', priorite: 'plus_tard', prix_estime: 60, notes: 'Sous la table basse.' })
    expect(ideeEnAchat(analyse.idees[4]).piece).toBeNull()
    const restantes = ideesAAjouter(analyse, [{ nom: 'grande plante ' }])
    expect(restantes.map((i) => i.titre)).toEqual(['Tapis rond en jute', 'Deuxième tapis rond', 'Bougies'])
    expect(budgetIdees(restantes)).toBe(115)
  })
})
