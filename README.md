# Moving In

Une petite application web pour chercher un appartement à deux : on colle
les annonces, on les note après la visite, on compare, on prépare le budget,
le dossier locataire et le déménagement.

Hébergée gratuitement sur GitHub Pages, avec Supabase pour les comptes et
les données.

## Ce qu'elle fait

- **Annonces** : on colle le texte d'une annonce (Leboncoin, SeLoger, PAP,
  Bien'ici, agence…) et la fiche se remplit toute seule : loyer, charges,
  surface, pièces, DPE, parking, balcon, honoraires, loyer de référence.
  Suivi par statut, date de visite, checklist de visite partagée.
- **Score sur 100** : prix, trajets jusqu'aux deux lieux de travail, avis de
  chacun après la visite, atouts (balcon, parking fermé, stationnement, DPE).
  Poids réglables.
- **Alertes** : critères éliminatoires (meublé, pas de chambre séparée, pas
  de parking, hors budget, DPE G), encadrement des loyers à Lille, plafond
  des honoraires d'agence, dépôt de garantie illégal.
- **Comparer** côte à côte, **Budget** (règle du tiers, partage 50/50 ou au
  prorata, coût d'entrée), **Dossier** locataire, rétroplanning du
  déménagement et lettre de présentation.

## Qui voit quoi

Le code est public ; **les données ne le sont pas.**

- Il faut un compte pour voir quoi que ce soit : sans connexion, l'API ne
  renvoie aucune ligne.
- Les annonces, avis, revenus et dossiers appartiennent à un **foyer**. Les
  politiques RLS de [`supabase/appart.sql`](supabase/appart.sql) réservent
  chaque ligne aux membres de ce foyer.
- On rejoint un foyer avec son code d'invitation, et un foyer accepte
  **deux membres au plus** : une fois complet, le code ne permet plus
  d'entrer.
- La clé Supabase de [`.env.production`](.env.production) est la clé
  *publishable*, publique par conception : elle n'autorise rien par
  elle-même. Une clé `sb_secret_...` ou `service_role` ne doit jamais
  figurer dans le dépôt.

## Installation (déjà faite)

1. **Supabase** : le schéma est appliqué sur le projet partagé avec Lang
   (tables `public.appart_*`). Pour le reconstruire ailleurs, coller
   [`supabase/appart.sql`](supabase/appart.sql) dans *SQL Editor* et lancer.
2. **GitHub Pages** : *Settings → Pages → Source : GitHub Actions*. Chaque
   poussée sur `main` passe les tests puis publie le site.

## Développer

```bash
npm install
npm run dev     # nécessite un .env.local (copier .env.example)
npm test
npm run build
```

Le code de l'application est dans [`src/appart/`](src/appart/) ; la lecture
d'annonce et les calculs sont testés dans `src/appart/__tests__/`.
