# LOKA — socle initial
Prérequis : Node.js 22+, npm, Docker Desktop ou Docker Engine + Compose.
1. Copier .env.example vers .env et choisir un mot de passe local.
2. docker compose up -d
3. npm install
4. npm run dev:api
5. Dans un autre terminal : npm run dev:web
Site : http://localhost:3000
API : http://localhost:3001/api/v1/health
Vérification PostGIS : docker compose exec db psql -U loka -d loka -c 'SELECT PostGIS_Full_Version();'
Les scripts SQL ne s'exécutent automatiquement qu'à l'initialisation d'un volume neuf.
Le mot de passe et l'utilisateur dans les commandes correspondent aux valeurs par défaut de l'exemple.
