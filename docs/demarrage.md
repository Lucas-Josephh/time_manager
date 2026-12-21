# Démarrer Tempoo

Pour lancer tous les services, utiliser Docker Compose. Pour essayer les règles métier sur des données déjà préparées, utiliser ensuite [Atelier Aster](#essayer-atelier-aster).

## Lancer les services

**Prérequis.** Docker Engine ou Docker Desktop avec le module Docker Compose v2. Exécuter les commandes à la racine du dépôt.

1. Si le fichier `.env` n’existe pas, le créer depuis le modèle local.

   ```bash
   cp -n .env.example .env
   ```

2. Lancer l’environnement de développement. Le service de migration prépare la base avant le démarrage de l’API.

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build --wait
   ```

3. Ouvrir la [connexion](http://localhost:8080/login) et [Swagger](http://localhost:8080/api/docs). Vérifier que l’[indicateur de santé](http://localhost:8080/api/health) répond avec le statut HTTP 200.

Nginx écoute sur le port **8080** avec le modèle fourni. Si `HTTP_PORT` change, adapter les adresses utilisées dans le navigateur et les origines d’authentification.

Pour arrêter les services en conservant la base, utiliser la commande suivante.

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
```

## Essayer Atelier Aster

Atelier Aster utilise une base de démonstration distincte. Prévoir **Node.js 24.9 ou supérieur dans la série 24** et **pnpm 12.26.0**. Pour lancer ce mode sur l’hôte, arrêter d’abord les conteneurs applicatifs du mode précédent afin de libérer leurs ports.

1. Installer les dépendances et lancer uniquement PostgreSQL.

   ```bash
   pnpm install --frozen-lockfile
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait database
   ```

2. Dans `.env`, utiliser `FRONTEND_URL=http://localhost:3000` et `BETTER_AUTH_URL=http://localhost:3001`. Reprendre l’adresse de `DATABASE_URL` dans `DEMO_DATABASE_URL` en remplaçant le nom de la base par un nom dédié à la démonstration. Le rôle PostgreSQL doit pouvoir créer cette base ou y accéder.

3. Définir `DEMO_PASSWORD` localement. Il doit contenir 12 à 128 caractères, dont une minuscule, une majuscule, un chiffre et un caractère spécial. Lancer la démonstration.

   ```bash
   pnpm dev:demo
   ```

4. Ouvrir la [connexion locale](http://localhost:3000/login). Utiliser un compte ci-dessous avec le mot de passe choisi. Explorer les opérations métier dans [Swagger](http://localhost:3001/api/docs) avec la même session du navigateur. Les interfaces locales utilisent le même nom d’hôte `localhost`.

| Compte fictif                | Ce qu’il permet d’essayer                            |
| ---------------------------- | ---------------------------------------------------- |
| `admin@aster.example.test`   | L’administration des comptes.                        |
| `lea@aster.example.test`     | Les droits d’une responsable du département Produit. |
| `camille@aster.example.test` | L’historique d’un changement d’horaire.              |

Le script applique les migrations, charge les données de démonstration lors du premier passage et lance les deux applications. Pour reprendre le scénario à zéro, choisir un autre nom de base de démonstration. Pour revenir au lancement complet dans Compose, rétablir les origines du modèle `.env.example`.

::: tip Premier essai
Commencer par le [cas d’usage du pointage](specifications.md#pointer-son-arrivee-et-son-depart). La connexion se fait dans l’interface. Le pointage se vérifie actuellement via Swagger.
:::

[Comprendre les règles métier](specifications.md) · [Diagnostiquer un échec de démarrage](exploitation.md)
