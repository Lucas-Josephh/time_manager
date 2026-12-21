# Architecture de Tempoo

Next.js sert l’interface, NestJS exécute les opérations métier et Prisma accède à PostgreSQL. Dans Docker Compose, Nginx offre au navigateur une adresse commune pour l’interface et l’API.

```mermaid
flowchart LR
    Navigateur["Navigateur"] --> Proxy["Nginx"]
    Proxy -->|Pages| Web["Next.js"]
    Proxy -->|"/api/auth/*"| Identite["Better Auth"]
    Proxy -->|"Autres appels /api/*"| Api["Contrôleurs et services NestJS"]
    Api -->|Vérification de session| Identite
    Api --> Prisma["Prisma"]
    Identite --> Prisma
    Prisma --> Base[("PostgreSQL")]
    Migration["Conteneur de migration"] --> Base
```

Le conteneur de migration applique le schéma avant le démarrage de l’API. Sur l’hôte, la configuration `rewrites()` de Next.js relaie les appels `/api/*` quand le navigateur utilise le port de l’interface.

## Suivre un pointage

1. **Identifier le salarié.** Le guard d’authentification NestJS (`AuthGuard`) passe les en-têtes de la requête à Better Auth. Il transmet la session valide au contrôleur. Le contrôleur utilise l’identifiant du salarié connecté.
2. **Choisir l’horaire.** Le service de pointage fixe l’heure d’arrivée côté serveur et recherche la dernière affectation qui a pris effet à cet instant.
3. **Enregistrer le pointage.** Le service conserve à la fois l’identifiant du salarié et celui de l’horaire. Un index unique partiel dans PostgreSQL garantit au plus une session ouverte par salarié.
4. **Renvoyer le résultat.** Le contrôleur définit les données exposées. Le mécanisme commun de NestJS s’occupe de la sérialisation des réponses métier.

Le flux d’identité est détaillé dans [Authentification](authentification.md). Les règles de pointage et les refus attendus sont décrits dans les [spécifications](specifications.md#pointer-son-arrivee-et-son-depart).

## Calcul des droits

Le serveur combine l’action demandée, le profil de l’auteur et le lien entre cet auteur et la ressource. L’identifiant transmis par la session indique **qui agit**. Les données du serveur déterminent **quel est son périmètre**.

- Pour **modifier une organisation**, le service remonte les parents de l’unité ciblée. Le responsable de l’unité ou d’un de ses ancêtres peut la gérer. Le statut d’administrateur est vérifié indépendamment.
- Pour **lister les équipes visibles**, le serveur peut partir des organisations dirigées, parcourir leurs descendantes et ajouter les équipes dirigées directement. Ce filtre s’applique avant la pagination et le comptage des équipes.
- Pour **déplacer une organisation ou transférer un membre**, l’opération touche deux périmètres. Le service vérifie la source et la destination. Pour un déplacement d’organisation, la vérification des droits, celle des cycles et la modification ont lieu dans la même transaction, avec un niveau d’isolation sérialisable.

Cette organisation du code laisse la navigation au navigateur et la décision d’autorisation au serveur. Lorsqu’une branche change de parent, les appartenances des salariés restent attachées à leurs unités ou équipes. Leur position dans l’organigramme permet de recalculer le périmètre des responsables.

**Où lire cette logique.** `organization-hierarchy.service.ts` parcourt la hiérarchie. `organization-authorization.service.ts` décide qui peut gérer une unité. `team-authorization.service.ts` et le service d’autorisation des affectations appliquent les règles propres à leurs ressources. Voir le [use case de délégation](specifications.md#delegation-hierarchique).

**Coût des parcours.** La recherche des parents dépend de la profondeur de l’organigramme. La recherche des descendants interroge la base par niveau et déduplique les unités déjà trouvées. Les index sur le parent et le responsable aident à retrouver les unités. La pagination limite le nombre de résultats renvoyés, tandis que le calcul d’un total peut parcourir une branche entière. La capacité sur de grands organigrammes reste à mesurer.

## Pourquoi ces choix

- **Nginx et Docker Compose** donnent une entrée commune aux appels et rendent explicites les dépendances entre l’interface, l’API, les migrations et la base.
- **NestJS** distingue validation des requêtes, traitement métier et accès aux données. Le même contrôle d’autorisation peut ainsi servir à plusieurs opérations d’une ressource.
- **PostgreSQL** garantit les règles qui doivent rester vraies sous concurrence, comme l’unicité d’un pointage ouvert. **Prisma** décrit les relations et versionne les migrations.
- **Better Auth** gère la connexion et les sessions. Tempoo garde la responsabilité des droits métier et de la création des comptes par un administrateur.

[Schéma de la base de données](donnees.md) · [Repères et tests pour modifier le code](contribuer.md)
