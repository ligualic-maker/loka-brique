# LOKA — Brique 6 : carte immobilière (version cumulative)

Reprend la brique 3 et ajoute une galerie publique, un téléversement multiple et une migration SQL.

## Installation

1. Installer Node.js 22+, npm et Docker Compose.
2. Copier `.env.example` vers `.env`, renseigner les mots de passe et secrets.
3. Base neuve : `docker compose up -d` (toutes les migrations sont appliquées automatiquement).
4. Base existante antérieure à 004 : appliquer les migrations manquantes dans l’ordre, en commençant par `004_photos.sql` :
   `docker compose exec -T db psql -v ON_ERROR_STOP=1 -U loka -d loka < database/init/004_photos.sql`
   Adapter utilisateur et base si nécessaire.
5. `npm install`, puis `npm run dev:api` et `npm run dev:web` dans deux terminaux.
6. Se connecter sur `/auth`, créer un brouillon sur `/publier`, puis ajouter les photos depuis « Mes annonces ».

## API (préfixe /api/v1)

- `POST /properties/:id/photos` : multipart, champ `photos`, jeton Bearer, propriétaire du bien, 1 à 8 fichiers, 8 Mio par fichier, 8 photos maximum au total.
- `GET /properties/:id/photos` : métadonnées publiques si le bien est publié.
- `GET /properties/:id/photos/mine` : métadonnées du propriétaire authentifié.
- `GET /photos/:id` : image WebP publique seulement si le bien est publié.

JPEG, PNG et WebP non animés. Redimensionnement dans 1600 × 1200 sans agrandissement, qualité WebP 80, métadonnées EXIF supprimées. Fichiers locaux dans `MEDIA_DIR` (par défaut `apps/api/media` au lancement npm), non exposés directement. Persister et sauvegarder ce dossier avec la base ; il ne convient pas au déploiement multi-instance ou éphémère. Une panne peut laisser un fichier orphelin. La galerie n'affiche que les biens publiés ; les brouillons restent privés. L'édition, le réordonnancement et la suppression individuelle des photos ne sont pas inclus. Le formulaire permet l'ajout depuis les brouillons. Aucune vérification d'intégration effectuée : installer les dépendances, compiler et tester avec PostgreSQL avant déploiement.

## Brique 5 — Recherche
Nouvelle page `/recherche` et endpoint public `GET /api/v1/search/properties`.
Filtres : `q`, `commune`, `neighborhood`, `transactionType`, `propertyType`, `minPrice`, `maxPrice`, `bedrooms`, `minArea`, `sort` (`recent`, `price_asc`, `price_desc`), `page`.
Migration sur base existante :
`docker compose exec -T db psql -v ON_ERROR_STOP=1 -U loka -d loka < database/init/005_search.sql`
Réponse : `{items,page,hasMore}`, 20 résultats par page. Recherche plein texte française sans accents ; communes et quartiers correspondent au nom exact, insensible à la casse et aux accents. Les mots-clés ne sont pas une recherche floue et les filtres ne proposent pas encore de liste normalisée de quartiers. La recherche utilise un index GIN et des index partiels pour prix et date. Aucun total exact n'est calculé. L'interface utilise le même réglage `NEXT_PUBLIC_API_URL` que les autres pages.
La syntaxe TypeScript des fichiers modifiés a été vérifiée ; compilation complète et intégration PostgreSQL/PostGIS non exécutées dans cet environnement. Vérifier le déploiement et les performances sur des données réelles avant production.


## Brique 6 — Carte immobilière

### Installation et migration
- Node.js 22+, npm, PostgreSQL/PostGIS. Installer les dépendances à la racine : `npm install`.
- Base neuve : `docker compose up -d` applique les migrations dans l'ordre.
- Base existante à jour jusqu'à 005 : sauvegarder la base puis exécuter `docker compose exec -T db psql -v ON_ERROR_STOP=1 -U loka -d loka < database/init/006_map.sql`.
- Lancer l'API et le web dans deux terminaux : `npm run dev:api` et `npm run dev:web`.
- Ouvrir `http://localhost:3000/carte`. Pour le déploiement, configurer `API_INTERNAL_URL` pour la réécriture Next.js `/api/*`. La carte utilise par défaut le style public `https://tiles.openfreemap.org/styles/liberty` ; `NEXT_PUBLIC_MAP_STYLE_URL` peut pointer vers un style MapLibre compatible. Vérifier disponibilité, conditions, attribution, confidentialité et capacité du fournisseur avant production. Aucun jeton de carte n'est inclus.
- Les variables d'environnement publiques Next.js doivent être définies avant le build.

### API et confidentialité
`GET /api/v1/search/map` accepte les filtres de recherche (sauf page/tri) et les bornes `west,south,east,north` en degrés WGS84. Exemple : `curl 'http://localhost:3001/api/v1/search/map?west=-4.2&south=5.2&east=-3.9&north=5.5'`.
Réponse : `{items:[{id,title,commune,neighborhood,priceXof,transactionType,propertyType,latitude,longitude}],truncated}`. Maximum 300 points, triés par date ; la zone ne peut dépasser 3° dans chaque direction et doit être une boîte non traversante. Les points sont des coordonnées publiques approximatives, arrondies à 3 décimales. Le champ privé `location` n'est jamais renvoyé par la carte. Le propriétaire doit explicitement autoriser la publication et fournir un point approximatif distinct des coordonnées privées ; il ne faut jamais saisir l'adresse exacte d'un logement occupé. Le propriétaire peut retirer son point à tout moment via `DELETE /api/v1/properties/:id/map-location` (jeton Bearer), y compris pour une annonce publiée. La réponse carte est marquée `Cache-Control: no-store` ; les caches externes ne sont pas maîtrisés par LOKA. Les anciennes annonces restent hors carte par défaut.

La carte charge uniquement la zone visible, applique les filtres de recherche, affiche une liste accessible et indique si le plafond est atteint. Pas de géolocalisation automatique, pas de clustering, pas de recherche autour de l'utilisateur, pas de carte sur la fiche détaillée. Les points superposés peuvent masquer des marqueurs : la liste reste la référence. Pas de garantie de disponibilité des tuiles externes. Les prix sont affichés sans présumer une périodicité mensuelle.

### Vérifications et limites
La migration ajoute une colonne séparée et un index spatial partiel ; aucun point public n'est créé automatiquement. Vérifier sur une base réelle : migration 006, consentement, arrondi, absence des coordonnées privées dans la réponse, exclusion des brouillons et biens sans point, bornes invalides, filtre de budget, limite de 300, déplacement/zoom et panne du fournisseur cartographique. La syntaxe TypeScript peut être contrôlée sans dépendances ; la compilation complète et les tests d'intégration nécessitent l'installation des paquets et PostgreSQL/PostGIS. Ne pas déployer en production sans ces tests .
