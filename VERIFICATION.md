# Rapport de vérification — Brique 6

## Contrôles effectués
- `npm run check:syntax` : 16 fichiers TypeScript/TSX analysés, aucune erreur de syntaxe détectée. Il s'agit d'une transpilation syntaxique, pas d'une compilation typée.
- Contrôles statiques des contrats : migration transactionnelle et index GiST partiel, filtre `status='published'`, limite de 300 points, bornes de recherche, consentement explicite, séparation coordonnées privées/publiques, retrait propriétaire, rendu popup via `textContent`, liste accessible et absence de géolocalisation navigateur.
- `npm install --offline --ignore-scripts` : impossible, dépendances non présentes dans le cache npm. Une tentative en ligne n'a pas abouti dans le délai disponible.
- `npm run build` : non exécuté avec succès ; `nest` et `next` absents faute d'installation des dépendances.
- PostgreSQL/PostGIS et Docker indisponibles dans cet environnement : migration, requêtes SQL, plan d'exécution et API non testés en intégration.
- MapLibre et fournisseur de tuiles non testés en navigateur réel. Aucune garantie de compatibilité de version ni de disponibilité du style distant.

## Avant production
1. Installer les dépendances (`npm install`) et générer/committer un fichier de verrouillage après validation.
2. Compiler API et web (`npm run build`).
3. Tester migration 006 sur base neuve et base 005 existante ; tester retour arrière à partir d'une sauvegarde.
4. Tester publication, retrait, filtres, bornes, plafonnement, superposition des points et confidentialité avec données réelles.
5. Tester carte mobile, clavier, lecteur d'écran, réseau faible et panne du fournisseur.
6. Vérifier la licence, l'attribution, les conditions d'utilisation, la disponibilité et la politique de confidentialité du fournisseur de tuiles. Choisir un fournisseur contractuellement adapté au trafic attendu.
7. Mettre en place une procédure de modération des coordonnées publiques et des signalements. Un point arrondi à 3 décimales reste potentiellement sensible : demander un point de quartier, jamais une adresse exacte.
