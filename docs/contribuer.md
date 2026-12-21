# Modifier et vérifier le projet

Pour modifier une règle, partir du cas d’usage concerné, suivre le service qui l’applique, puis rejouer les critères d’acceptation. Le parcours de pointage ci-dessous donne un exemple complet.

## Ouvrir une pull request

Les branches de travail ciblent `dev`. Une mise en production passe par une pull request de `dev` vers `main`.

Le modèle général se remplit automatiquement dans GitHub une fois les modèles disponibles sur la branche par défaut. Pour utiliser un modèle spécialisé, ajouter le paramètre correspondant à l’adresse de création de la pull request.

| Type de pull request    | Paramètre              |
| ----------------------- | ---------------------- |
| Nouvelle fonctionnalité | `&template=feature.md` |
| Correction de bug       | `&template=bugfix.md`  |
| Mise en production      | `&template=release.md` |

Par exemple, une fois la branche de travail créée, ouvrir `https://github.com/Lucas-Josephh/time_manager/compare/dev...feature/ma-fonctionnalite?quick_pull=1&template=feature.md`. Pour une livraison, ouvrir la [pull request de dev vers main](https://github.com/Lucas-Josephh/time_manager/compare/main...dev?quick_pull=1&template=release.md).

Renseigner les résultats réellement observés et signaler les vérifications non effectuées dans la section de validation. Les fichiers sources des modèles se trouvent dans `.github/`.

## Modifier une règle de pointage

1. Lire [Pointer son arrivée et son départ](specifications.md#pointer-son-arrivee-et-son-depart). Noter le résultat attendu pour le salarié et pour la session existante.
2. Repérer l’opération dans Swagger sur l’API démarrée. Le contrôleur dans `apps/backend/src/clock/controllers/` reçoit la requête. Le service dans `apps/backend/src/clock/services/` applique la règle.
3. Déterminer ce qui relève du service et ce qui doit rester garanti par PostgreSQL. Pour l’ouverture, la règle de choix de l’horaire relève du service et l’unicité d’une session ouverte relève de l’index en base. [Schéma de données](donnees.md)
4. Rejouer les tests ciblés. Vérifier également l’accès avec un compte de démonstration et le refus attendu. Si le contrat HTTP change, mettre à jour les décorateurs Swagger du contrôleur et les tests associés.
5. Mettre à jour le cas d’usage si le comportement attendu évolue.

## Où intervenir

| Travail                                  | Point de départ dans le dépôt                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Modifier une page ou un formulaire       | `apps/frontend/src/app/`. Les composants réutilisables sont dans `apps/frontend/src/components/`. Les libellés traduits sont dans `apps/frontend/messages/`. |
| Modifier une connexion ou une session    | [Authentification](authentification.md) pour le trajet complet et les fichiers concernés.                                                                    |
| Modifier les droits sur une organisation | `apps/backend/src/organization/services/` pour le calcul de la hiérarchie et des autorisations, puis le service du domaine concerné.                         |
| Modifier un modèle persistant            | `apps/backend/prisma/schema.prisma` et les migrations versionnées dans `apps/backend/prisma/migrations/`.                                                    |

Lors d’une modification du schéma, créer une migration en développement et versionner la migration avec le schéma. Appliquer et tester la migration sur une base dédiée avant de l’utiliser sur des données existantes. [Procédure d’exploitation](exploitation.md#migrations)

## Retrouver les tests

Depuis la racine du dépôt, après installation des dépendances :

```bash
pnpm --filter backend test clock.service.spec.ts
pnpm --filter frontend test
pnpm test:cov
pnpm ci:verify
```

| Comportement                                               | Tests à consulter                                                                                                       |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Connexion, expiration, déconnexion                         | `apps/backend/test/ai-generated/auth/session.spec.ts`                                                                   |
| Changement de mot de passe demandé                         | `apps/backend/test/user/password-change.spec.ts`                                                                        |
| Création, modification et suppression d’un compte          | `apps/backend/test/user/user-http.spec.ts`                                                                              |
| Droits directs et hérités, changement de parent            | `apps/backend/test/ai-generated/organization/manage-permissions.spec.ts`                                                |
| Candidats, membres et transferts                           | `apps/backend/test/team-membership-policy.spec.ts` et `apps/backend/test/ai-generated/team/available-users.spec.ts`     |
| Création d’un horaire dérivé                               | `apps/backend/src/schedule/services/schedule.service.spec.ts`                                                           |
| Affectation, historique et changement d’horaire            | `apps/backend/test/ai-generated/schedule/schedule-assignment-http.spec.ts` et `apps/backend/test/demo-scenario.spec.ts` |
| Consultation, ouverture concurrente et clôture du pointage | `apps/backend/src/clock/services/clock.service.spec.ts`                                                                 |
| Indicateurs selon les filtres et les droits                | `apps/backend/test/ai-generated/organization/feature.spec.ts`                                                           |
| Contrat OpenAPI                                            | `apps/backend/test/api-documentation.spec.ts`                                                                           |

La couverture indique quelles instructions, lignes ou branches ont été exercées par les tests. Le rapport local est généré dans `apps/backend/coverage/` et `apps/frontend/coverage/`. GitHub Actions publie l’artefact `test-coverage` lorsque les fichiers sont disponibles. Pour évaluer la couverture des opérations HTTP, partir de l’export Swagger et associer chaque opération à un test ou à une vérification encore à effectuer.

## Vérifier l’interface

Sur un parcours modifié, vérifier le résultat visible et la console du navigateur. Sur la connexion, les champs sont associés à leurs libellés et les boutons partagés définissent un style de sélection clavier. Vérifier ces deux points dans le navigateur : cliquer sur un libellé pour atteindre son champ, puis parcourir tout le formulaire avec Tab et Maj+Tab en contrôlant l’indicateur de sélection. Consigner ce qui a été réellement observé.

## Modifier la documentation

Ouvrir les sources Markdown dans `docs/`. Pour relire la modification dans le navigateur, lancer `pnpm docs:dev` depuis la racine. Avant la revue, exécuter `pnpm docs:build` puis `pnpm docs:preview` pour contrôler le site construit et les liens internes. Chaque règle métier importante doit renvoyer à un résultat que l’on peut vérifier.
