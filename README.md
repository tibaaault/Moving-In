# Moving In

Une petite application web pour chercher un appartement à deux : on colle
les annonces, on les note après la visite, on compare, on prépare le budget,
le dossier locataire et le déménagement.

Hébergée gratuitement sur GitHub Pages, avec Supabase pour les comptes et
les données.

## Ce qu'elle fait

- **Annonces** : on colle le texte d'une annonce (Leboncoin, SeLoger, PAP,
  Bien'ici, agence…) et la fiche se remplit toute seule : loyer, charges,
  surface, pièces, DPE, parking, balcon, étage, ascenseur, honoraires,
  loyer de référence, date de disponibilité (« libre au 1er février »,
  « début février »…), rue et quartier de Lille (« 59000 Wazemmes » compte
  bien comme Lille pour l'encadrement des loyers).
  Bouton « Coller » pour aller plus vite ; sur Android, une fois
  l'application installée, le bouton « Partager » de Leboncoin (ou d'un
  autre site) envoie l'annonce directement dans une nouvelle fiche.
  Doublons signalés. Vue **liste** ou **carte** (OpenStreetMap). Badge
  « Nouveau » sur ce que l'autre a ajouté, « À relancer » sur les annonces
  contactées depuis 3 jours sans suite.
- **Où on en est**, en haut de l'écran : compte à rebours jusqu'à notre
  fenêtre d'emménagement, prochaines étapes (dossiers à finir, alerte à
  créer, simulations d'aides), puis, une fois une annonce acceptée, les
  tâches datées par rapport au jour d'entrée (congé selon le préavis de
  chacun, déménageurs, box internet, assurance…), en retard en rouge, à
  mettre d'un geste dans l'agenda du téléphone (rappel la veille à 9 h).
- **Prochaines visites** jour par jour, avec l'itinéraire de la journée
  et une alerte quand deux visites sont trop rapprochées pour la route.
- **Mode visite** sur le téléphone : photo directe, questions à poser, cases
  à cocher (que l'on peut cocher à deux en même temps), mesures des pièces
  pour les meubles, exposition du séjour relevée à la boussole du
  téléphone, avis.
- **État des lieux d'entrée**, une fois le bail signé : pièce par pièce
  (bon, usé, abîmé, avec le défaut décrit et des photos), compteurs, clés,
  récapitulatif à comparer au document officiel et lettre de complément
  dans les 10 jours (loi de 1989, article 3-2).
- **Plan et meubles en 3D** : on dessine le logement pièce par pièce, en
  calquant le plan de l'annonce (mis à l'échelle en touchant les deux bouts
  d'un mur dont on connaît la cote) ou à partir d'une **esquisse** tirée de
  l'annonce (T2 de 46 m² avec balcon → séjour, chambre, entrée, salle de bain,
  WC et balcon répartis sur la bonne surface, cuisine et radiateurs déjà là,
  la chambre aux mesures notées en visite, le reste à remettre ensuite aux
  vraies mesures), on ajoute
  portes et fenêtres, puis les meubles du
  catalogue ou directement ceux de notre liste « Meubler », que l'application
  place d'elle-même (🪄 : contre un mur, hors du battant des portes, sans
  masquer de fenêtre ; chevets de part et d'autre du lit, télé face au
  canapé, chaises autour de la table, électroménager près de la cuisine). Vue de dessus pour
  placer (tout se colle aux murs), vue 3D d'ensemble ou à hauteur d'yeux
  (on se place d'un geste dans chaque pièce), où
  l'on touche un meuble pour le choisir et le fait glisser pour le déplacer
  (Three.js) pour voir ce que ça donne, avec la déco : couleur de chaque
  meuble, peinture des murs et sol pièce par pièce. Un meuble dessiné
  s'ajoute d'un geste à la liste « Meubler », et les meubles posés sur le plan
  d'une annonce se reprennent sur une autre pour voir s'ils y tiennent.
  Plusieurs **dispositions** se gardent sous un nom (« canapé face à la
  fenêtre », « canapé contre le mur ») pour passer de l'une à l'autre, et la
  vue 3D se partage en image (📷). Le plan s'**imprime à l'échelle** (1:50
  pour un T2, sur une A4 ; cotes, portes, barre d'échelle, puis la liste des
  pièces et des meubles avec leurs dimensions) : pour le magasin de meubles
  ou les déménageurs.
  **☀️ Soleil** : on dit vers où donnent les fenêtres du séjour (« exposé
  sud-ouest »), et la 3D montre où entre le vrai soleil de Lille, heure par
  heure, le 21 décembre, le 21 mars ou le 21 juin (lever, coucher, heure
  d'été comprise), avec une boussole sur le plan. **🌙 Soir** : nuit
  dehors, plafonniers et lampadaires allumés, pour voir l'ambiance d'une
  soirée d'hiver (à Lille, il fait nuit à 17 h en janvier).
  **🛋️ Meubler en 3D** : un catalogue en images par rayon (Salon, Chambre,
  Cuisine, Salle de bain, Déco…) s'ouvre sous la vue ; on touche un meuble
  pour le poser à une place libre, ou on le fait glisser jusqu'à l'endroit
  voulu, avec son emprise au sol en vert (ça passe) ou en rouge (« Touche
  le canapé », « Bloque une porte »). Rayon **🖼️ Déco** : rideaux qui se
  calent sur les fenêtres, cadres, miroir, étagère murale, applique et
  suspension qui s'accrochent au mur ou au plafond, plantes, tapis rond.
  Les meubles ont des coussins, du tissu, du bois, un plaid. La pastille
  **🛒 ≈ X €** fait le compte des meubles posés (prix noté dans « Meubler »,
  sinon un prix indicatif d'entrée de gamme). **🧍 Nous deux** pose nos
  silhouettes à l'échelle (taille réglée dans « Nous ») pour voir la hauteur
  d'une armoire ou d'une étagère, et **⤢** passe la 3D en plein écran.
  L'application signale ce qui coince :
  passage de moins de 60 cm, porte qui heurte un meuble, fenêtre masquée,
  meuble haut collé au radiateur,
  lit accessible d'un seul côté, meuble qui ne passera pas la porte d'entrée
  ou l'escalier (d'après la largeur notée en visite). Le plan est partagé et modifiable à deux.
  **📐 Essayer nos meubles** (onglet Préparer › Meubler) : sans attendre
  d'annonce, un T2 d'exemple partagé entre nous deux où poser la liste, en
  plan et en 3D ; une fois le logement trouvé, ces meubles se reprennent
  dans son plan (douche, WC et cuisine restent dans l'exemple).
- **✨ Idées déco** (onglet Préparer › Idées déco) : on colle le lien d'un
  tableau Pinterest public (ou d'un profil, d'une épingle, d'un lien court
  `pin.it`), ou on envoie jusqu'à 8 captures d'écran, et Claude en tire le
  style commun : palette, matières, peinture conseillée pour le séjour et
  la chambre, et 6 à 10 idées concrètes pour un T2 en location (pièce, prix
  indicatif, épingles d'origine, ce qui est déjà dans notre liste). Une idée
  ou toutes passent dans la liste « Meubler » d'un geste, et **Essayer en
  3D** repeint les murs, recolore les meubles et pose les objets proposés
  dans le plan (le T2 d'exemple, ou celui d'une annonce depuis la carte
  « Nos idées déco » du plan) ; ↶ revient en arrière et les meubles déjà
  achetés gardent leur couleur. Les analyses sont gardées pour nous deux.
- **Fenêtre d'emménagement** (janvier–février 2027 par défaut) : chaque
  annonce indique si elle se libère trop tôt (loyer payé pour rien), trop
  tard ou pile au bon moment.
- **Photos** par annonce (captures de l'annonce, photos de visite) :
  compressées sur le téléphone, rangées dans un stockage privé que seuls
  les deux membres peuvent lire.
- **En direct** : ce que l'un ajoute ou modifie apparaît chez l'autre sans
  recharger. L'application s'installe sur l'écran d'accueil et s'ouvre
  **hors ligne** (service worker) avec la dernière version des données et
  des photos déjà vues : pratique dans une cave ou une cage d'escalier.
  En visite ou à l'état des lieux, ce qu'on fait sans réseau (cases
  cochées, notes, avis, photos) est **gardé sur le téléphone** et envoyé
  tout seul au retour du réseau, même si l'application a été fermée.
- **Notifications** sur le téléphone (à activer dans « Nous », sur chaque
  appareil) : l'autre est prévenu d'une nouvelle annonce, d'un changement
  de statut, d'une date de visite, d'une visite terminée ou d'un avis, et
  **rappel la veille de chaque visite** (à partir de 19 h, ou le matin même
  si la visite a été prévue tard ; tâche pg_cron horaire). Sur
  iPhone, il faut d'abord ajouter l'application à l'écran d'accueil.
- **Trajets par la route** jusqu'aux deux lieux de travail, en voiture et
  à vélo, calculés par les serveurs d'itinéraires d'OpenStreetMap (sans
  trafic) et gardés sur le téléphone ; estimation à vol d'oiseau en
  attendant ou hors ligne.
- **Fiche** : alertes, coût réel (et prix au m² comparé à nos annonces de
  taille proche), **carburant pour aller travailler** (aller-retour de
  chacun, 19 jours par mois : le Vieux-Lille et la Pévèle se comparent
  enfin à coût égal, aussi dans « Comparer » et « Budget »), trajets, **ce qu'il y a autour** (métro,
  tram, gare, V'Lille, bus, courses, boulangerie, pharmacie, parc, d'après
  OpenStreetMap) et **ce qui peut faire du bruit** (autoroute, voie ferrée,
  rue passante, bars juste à côté, avec quoi vérifier en visite), score, avis de chacun, checklist
  de visite, **message prêt à envoyer à l'annonceur** (avec les questions
  sur ce qui manque à l'annonce), lettre de dossier adaptée, visite à
  ajouter à l'agenda (.ics).
- **Score sur 100** : prix, trajets jusqu'aux deux lieux de travail, avis de
  chacun après la visite, atouts (balcon, parking fermé, stationnement, DPE,
  cuisine équipée).
  Poids réglables.
- **Alertes** : critères éliminatoires (meublé, pas de chambre séparée, pas
  de parking, hors budget parking loué compris, DPE G ; un box loué à part
  tout près est accepté, avec son prix), encadrement des loyers à Lille, plafond
  des honoraires d'agence, dépôt de garantie illégal, DPE F (non décent en
  2028), 3e étage ou plus sans ascenseur, cuisine à équiper, et **signaux
  d'arnaque** lus dans le texte de l'annonce et nos notes (mandat cash,
  propriétaire « à l'étranger », clés par colis, location sans visite,
  pièces interdites, loyer trop bas pour la surface), signalés dès le
  collage et sur la liste.
- **Comparer** côte à côte. **Budget** : règle du tiers (y compris quand seul
  le CDI est pris en compte), coût réel par mois, coût d'entrée.
- **Préparer** : dossier locataire selon le contrat de chacun (CDI,
  alternance…), aides calculées d'après la situation (Visale, Mobili-Jeune,
  Avance Loca-Pass, APL, AL'in), **recherche Leboncoin déjà filtrée** (non
  meublé, budget, 2 pièces, vos communes) à enregistrer en alerte, et liens
  Bien’ici par commune, où et
  comment chercher (dont les agences du Vieux-Lille qui louent des T2 avec
  parking, à appeler avant que leurs biens n'arrivent sur les grands
  sites), arnaques, guide des
  secteurs avec les trajets, **bail** (ce qu'il doit contenir, clauses sans
  effet, lettre de congé avec le préavis calculé : 1 mois en zone tendue ;
  puis rendre l'ancien logement : ce qu'il faut faire avant l'état des lieux
  de sortie, la date limite du dépôt de garantie, la majoration de 10 % par
  mois de retard et la mise en demeure prête à envoyer),
  rétroplanning du déménagement avec les dates, **cartons** numérotés
  (pièce d'arrivée avec sa couleur de scotch, contenu, fragile, à ouvrir en
  premier, fait chez qui ; « où est la bouilloire ? » les retrouve, ils
  passent de prêt à arrivé puis déballé, et les étiquettes s'impriment en
  A4), **jour J** (le volume à transporter d'après les cartons et les
  meubles que l'on a, et le camion qu'il faut ; des panneaux de porte de la
  couleur des cartons à imprimer, avec le plan du logement en couleurs ; le
  kit du premier soir et l'ordre de chargement), et **liste pour
  meubler** le logement vide : objets de base par pièce, priorités (premier
  soir, premier mois, plus tard), budget estimé et dépensé, où acheter.
  Les **dimensions** notées pour un objet (le canapé qu'on a déjà, l'armoire
  repérée) le posent à sa taille sur le plan de chaque annonce, et la liste
  prévient quand il ne passerait pas l'entrée d'une annonce en cours.

- **Export** (onglet « Nous ») : les annonces en tableau (CSV pour Excel,
  Numbers ou Google Sheets) et une sauvegarde complète en JSON.

## Qui voit quoi

Le code est public ; **les données ne le sont pas.**

- Il faut un compte pour voir quoi que ce soit : sans connexion, l'API ne
  renvoie aucune ligne.
- Les annonces, photos, avis, revenus et dossiers appartiennent à un **foyer**. Les
  politiques RLS de [`supabase/appart.sql`](supabase/appart.sql) réservent
  chaque ligne aux membres de ce foyer. Les photos sont dans un espace de
  stockage privé (`appart-photos`), rangées par foyer, avec les mêmes
  règles ; l'application n'en obtient que des liens valables une heure.
- Le temps réel applique les mêmes politiques : on ne reçoit que les
  changements de son foyer.
- Les données et photos gardées pour le hors-ligne sont effacées à la
  déconnexion.
- Les notifications passent par la fonction serveur
  [`appart-notifier`](supabase/functions/appart-notifier/) : elle vérifie
  que l'expéditeur est membre du foyer et ne prévient que l'autre membre.
  Le message est chiffré pour chaque téléphone (Web Push) ; la clé privée
  qui signe les envois reste côté serveur (`appart_vapid`, lisible avec la
  seule clé service).
- Les idées déco passent par la fonction
  [`appart-deco`](supabase/functions/appart-deco/) : seuls les membres du
  foyer peuvent l'appeler, au plus **10 analyses par 24 h** pour le foyer.
  La clé de l'API Claude n'existe que dans les secrets de la fonction
  (`ANTHROPIC_API_KEY`) : elle ne passe jamais par le navigateur ni par le
  dépôt. Chaque appel est noté avec son coût (`appart_ia`), et l'écran
  affiche le total du mois.
- On rejoint un foyer avec son code d'invitation, et un foyer accepte
  **deux membres au plus** : une fois complet, le code ne permet plus
  d'entrer. Le lien envoyé depuis « Nous » (`…/Moving-In/?invitation=CODE`)
  ouvre la création de compte et remplit le code tout seul ; le code est
  gardé sur le téléphone le temps de confirmer son e-mail, puis oublié.
- La clé Supabase de [`.env.production`](.env.production) est la clé
  *publishable*, publique par conception : elle n'autorise rien par
  elle-même. Une clé `sb_secret_...` ou `service_role` ne doit jamais
  figurer dans le dépôt.

## Installation (déjà faite)

1. **Supabase** : le schéma est appliqué sur le projet partagé avec Lang
   (tables `public.appart_*`). Pour le reconstruire ailleurs, coller
   [`supabase/appart.sql`](supabase/appart.sql) dans *SQL Editor* et lancer.
2. **Notifications** : la fonction
   [`supabase/functions/appart-notifier`](supabase/functions/appart-notifier/)
   est déployée sans vérification JWT automatique (elle contrôle le jeton
   elle-même, pour répondre aux requêtes CORS). Les clés VAPID se créent
   seules au premier appel.
3. **GitHub Pages** : *Settings → Pages → Source : GitHub Actions*. Chaque
   poussée sur `main` passe les tests puis publie le site.
4. **Idées déco** : la fonction
   [`supabase/functions/appart-deco`](supabase/functions/appart-deco/) est
   déployée (sans vérification JWT automatique, comme `appart-notifier`).
   Pour l'activer : sur [console.anthropic.com](https://console.anthropic.com),
   acheter un peu de crédit (*Billing*, 5 $ suffisent pour des dizaines
   d'analyses, environ 0,10 $ chacune ; une limite de dépense mensuelle se
   règle dans *Limits*) et créer une clé (*API Keys*), puis dans Supabase :
   *Edge Functions → Secrets → Add new secret*, nom `ANTHROPIC_API_KEY`,
   valeur la clé. L'écran « Idées déco » le détecte tout seul. Ce crédit est
   séparé de l'abonnement Claude Pro.

## Développer

```bash
npm install
npm run dev     # nécessite un .env.local (copier .env.example)
npm test
npm run build
```

Le code de l'application est dans [`src/appart/`](src/appart/) ; la lecture
d'annonce et les calculs sont testés dans `src/appart/__tests__/`.
