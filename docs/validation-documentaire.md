# Validation documentaire

Cette page relie les trois critères « Documentation » de la grille aux éléments du dépôt et aux vérifications à reproduire.

| Critère                                                                 | Preuve à consulter                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation technique avec les choix, les composants et la conception | [Architecture](architecture.md), [schéma PostgreSQL](donnees.md) et [intégration de Better Auth](authentification.md). Le pointage illustre le chemin de la requête et la répartition des responsabilités.       |
| README qui présente le projet et explique comment le lancer             | Le `README.md` à la racine contient la commande du site documentaire et le lien vers le [guide de démarrage](demarrage.md). Le guide décrit le lancement et un scénario avec Atelier Aster.                      |
| Diagramme des parties importantes du code                               | Le [diagramme des composants](architecture.md) montre le navigateur, le routage, les traitements métier, l’authentification et l’accès à la base. Les [diagrammes des données](donnees.md) complètent cette vue. |

## Preuves complémentaires pour la défense

1. **Droits en cascade.** Prendre l’exemple de Léa, responsable de Produit. Expliquer pourquoi elle peut gérer une équipe de sa branche et pourquoi la modification de la branche Opérations est refusée. [Cas d’usage et critères](specifications.md#delegation-hierarchique)
2. **Traçabilité des tests.** Montrer un critère d’acceptation, la suite qui l’exerce et le rapport de couverture du commit présenté. [Tests et couverture](contribuer.md#retrouver-les-tests)
3. **Séparation des responsabilités.** Suivre le trajet d’une connexion jusqu’à Better Auth, puis celui d’une opération protégée jusqu’à la décision métier. [Authentification](authentification.md)

## Écarts à présenter avec précision

- **Session et JWT.** La grille mentionne un JWT obligatoire. L’implémentation actuelle vérifie une session Better Auth avec cookie. Présenter le mécanisme utilisé et confirmer l’interprétation du sujet avant de déclarer ce critère satisfait.
- **Création de comptes.** L’API réserve cette opération à l’administrateur. La grille mentionne un manager. [Spécifications des comptes](specifications.md#creer-un-compte)
- **Interface.** La connexion utilise l’API. Les écrans pour les équipes, le pointage et les rapports restent à relier aux données. Les critères correspondants se démontrent aujourd’hui par l’API.
- **Journalisation et livraison.** La présence de journaux consultables, leur conservation après recréation et les règles de fusion sont des vérifications distinctes. [Procédure de contrôle](exploitation.md#verifier-la-livraison)
