# Schéma de la base de données

Le schéma de référence est `apps/backend/prisma/schema.prisma`. Les diagrammes ci-dessous utilisent les noms des tables PostgreSQL. Les relations indiquent combien d’éléments de chaque type peuvent être rattachés.

## Organisations, horaires et pointages

```mermaid
erDiagram
    organization |o--o{ organization : "est le parent de"
    organization ||--o{ team : "contient"
    organization |o--o{ user : "rattache"
    team |o--o{ user : "accueille"
    user |o--o{ organization : "dirige"
    user |o--o{ team : "dirige"
    user ||--o{ work_schedule : "crée"
    work_schedule |o--o{ work_schedule : "sert de source à"
    work_schedule ||--o{ schedule_day : "définit"
    schedule_day ||--o{ time_slot : "contient"
    user ||--o{ user_work_schedule_assignment : "reçoit"
    work_schedule ||--o{ user_work_schedule_assignment : "est affecté par"
    user ||--o{ work_session : "effectue"
    work_schedule ||--o{ work_session : "sert de référence à"
```

| Table                           | Données qui structurent la relation                                                                                                                                                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organization`                  | `parentId` rattache une unité à sa parente. `managerId` désigne son responsable. Les deux liens sont facultatifs. `type` distingue une organisation d’un département.                                                                                                                    |
| `team`                          | `organizationId` est obligatoire. `managerId` peut être vide. Le nom de l’équipe est unique.                                                                                                                                                                                             |
| `user`                          | L’adresse électronique est unique. `organizationId` et `teamId` sont des rattachements facultatifs. Le rôle d’administrateur est porté par `isAdmin`.                                                                                                                                    |
| `work_schedule`                 | Référence son créateur et son fuseau horaire. Une évolution peut référencer un horaire source via `sourceWorkScheduleId`.                                                                                                                                                                |
| `schedule_day` et `time_slot`   | Un jour est identifié dans un horaire par le couple horaire et jour de la semaine. Chaque créneau porte une heure de début et une heure de fin locales, et un `type` : `WORK` (travail), `LUNCH` (pause repas) ou `BREAK` (autre pause). Un jour peut en contenir autant que nécessaire. |
| `user_work_schedule_assignment` | Relie un salarié et un horaire à partir de `effectiveFrom`, un instant de type `timestamptz`. Ce couple salarié et instant d’effet est unique. Le fuseau des créneaux reste défini par l’horaire.                                                                                        |
| `work_session`                  | Relie un salarié à l’horaire en vigueur lors de son arrivée. `startedAt` indique l’ouverture. `endedAt` est vide tant que le pointage est ouvert.                                                                                                                                        |

### Contraintes importantes

- **Un pointage ouvert par salarié.** L’index unique partiel `work_session_one_open_per_user_idx` couvre les pointages qui n’ont pas d’heure de départ. Le salarié peut conserver plusieurs pointages clôturés.
- **Historique des horaires.** L’affectation en vigueur est choisie au moment de l’ouverture. Le pointage conserve sa référence à l’horaire même si une nouvelle affectation entre en vigueur.
- **Rattachements distincts.** Le transfert entre équipes change `teamId`. Le rattachement direct à une organisation reste porté par `organizationId`.
- **Organigramme sans cycle.** Le lien parent est une clé étrangère. Lors d’un déplacement, le service contrôle en plus la hiérarchie avant d’écrire. [Délégation hiérarchique](specifications.md#delegation-hierarchique)

## Identité et sessions

```mermaid
erDiagram
    user ||--o{ session : "ouvre"
    user ||--o{ account : "utilise"
    verification {
        String id PK
        String identifier
        DateTime expiresAt
    }
```

- `account` relie le profil `user` à un fournisseur de connexion. Il peut porter le mot de passe haché du compte local ou les données d’association d’un fournisseur externe.
- `session` est rattachée à `user` et conserve un jeton unique et une expiration. La suppression d’un utilisateur entraîne celle de ses comptes d’authentification et de ses sessions dans le schéma.
- `verification` conserve les données temporaires de vérification de Better Auth. Cette table a son propre identifiant et aucune clé étrangère vers `user`.

Voir [Authentification](authentification.md) pour comprendre comment ces tables interviennent dans une connexion.
