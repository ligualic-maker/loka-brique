# LOKA — Brique 3 : publication immobilière

Cette archive reprend les briques 1 et 2. Elle ajoute la création de brouillons, la soumission pour modération, la consultation des annonces publiées, la modification et l'archivage via API, ainsi qu'un formulaire web de création.

## Installation
1. Installer Node.js 22+, npm et Docker Compose.
2. Copier `.env.example` en `.env`, définir POSTGRES_PASSWORD et JWT_SECRET (au moins 32 caractères).
3. Base neuve : `docker compose up -d`.
4. Base existante de brique 2 : `docker compose exec -T db psql -v ON_ERROR_STOP=1 -U loka -d loka < database/init/003_properties.sql` (adapter les identifiants).
5. `npm install`, puis `npm run dev:api` et `npm run dev:web` dans deux terminaux.
6. Se connecter à `/auth`, puis ouvrir `/publier`. En cas d'expiration du jeton, renouveler la session sur `/auth`.

## API (préfixe /api/v1)
- GET /properties : annonces publiées, filtres commune, transactionType, propertyType, minPrice, maxPrice, page.
- GET /properties/:id : fiche publique publiée.
- GET /properties/mine : annonces du compte connecté.
- POST /properties : création d'un brouillon.
- PATCH /properties/:id : modification d'un brouillon ou d'une annonce en attente.
- POST /properties/:id/submit : soumission pour modération.
- DELETE /properties/:id : archivage logique.

Les routes de gestion exigent Authorization: Bearer <jeton>. Les photos, la carte, l'interface de modération et la publication effective par un administrateur sont prévues pour les prochaines briques. Les champs de géolocalisation ne sont pas affichés publiquement. Les prix sont stockés en FCFA, sans décimales. Le formulaire web ne couvre que la création et la soumission, pas l'édition complète. Les tests d'intégration PostgreSQL/PostGIS nécessitent une base fonctionnelle. Ne pas déployer en production sans tests et revue de sécurité.
