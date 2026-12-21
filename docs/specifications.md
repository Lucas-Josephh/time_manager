# Spécifications fonctionnelles

Cette page décrit les comportements attendus de Tempoo et comment les vérifier. Un cas d’usage peut être réalisé depuis l’interface ou par l’API. Les détails de chaque opération HTTP sont décrits dans Swagger à `/api/docs`.

## Vocabulaire et profils

- Une **organisation** est une unité de l’organigramme. Elle peut avoir un parent, des unités descendantes, des équipes et un responsable. Un département est un type d’organisation.
- Une **équipe** est rattachée à une organisation. Un salarié peut avoir un rattachement direct à une organisation et appartenir à une équipe. Ces deux liens ont des usages distincts.
- Un **horaire de travail** décrit des créneaux par jour. Une **affectation** associe un horaire à un salarié à partir d’un instant donné. Un **pointage** conserve les instants d’arrivée et de départ ainsi que l’horaire applicable à son ouverture.

| Profil                     | Responsabilité                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Salarié                    | Pointer pour son compte et consulter son propre historique d’affectation.                                                  |
| Responsable d’équipe       | Gérer les membres des équipes qu’il dirige et leur affecter des horaires.                                                  |
| Responsable d’organisation | Gérer son unité, les unités descendantes et les équipes de cette branche.                                                  |
| Administrateur             | Administrer les comptes et les structures. Il peut créer une organisation racine et confirmer une affectation rétroactive. |

Un utilisateur peut cumuler ces responsabilités. L’action demandée et la ressource concernée déterminent les droits à vérifier.

## Se connecter

**Histoire utilisateur.** En tant que salarié, je veux me connecter pour accéder à mon espace de travail.

**Scénario.** Un utilisateur possède un compte actif. Il s’identifie avec son adresse électronique et son mot de passe, ou avec Microsoft si un annuaire est configuré. Le serveur ouvre une session et les opérations protégées vérifient sa validité.

**Critères d’acceptation**

- Étant donné des identifiants valides, quand le salarié se connecte, alors une session lui permet d’accéder aux opérations pour lesquelles il est autorisé.
- Étant donné une session expirée ou révoquée par une déconnexion, quand le salarié demande une opération protégée, alors l’accès est refusé.
- Étant donné un compte qui doit changer son mot de passe, quand le salarié tente d’accéder à une opération métier avant ce changement, alors l’accès reste bloqué.

**État et vérification.** Connexion disponible dans l’interface. Les tests de session et de mot de passe sont indiqués dans [Contribuer](contribuer.md#retrouver-les-tests). Vérifier Microsoft avec un compte de test de l’annuaire visé avant de présenter cette connexion comme opérationnelle dans un environnement donné.

## Créer un compte

**Histoire utilisateur.** En tant qu’administrateur, je veux préparer le compte d’une nouvelle personne pour qu’elle puisse se connecter.

**Scénario.** L’administrateur renseigne le profil et un mot de passe initial. Tempoo crée le compte et impose le changement de mot de passe avant l’accès aux opérations métier.

**Critères d’acceptation**

- Étant donné un administrateur et une adresse encore disponible, quand il soumet un profil valide, alors le nouveau compte est créé avec un mot de passe à changer.
- Étant donné un responsable sans droits administrateur ou une adresse déjà utilisée, quand la création est demandée, alors aucun compte supplémentaire n’est créé.
- Étant donné un compte Microsoft sans profil local correspondant, quand la personne se connecte pour la première fois, alors la connexion ne crée aucun compte dans Tempoo.

**État et vérification.** Création disponible dans l’API. Le formulaire de création de l’interface affiche une confirmation locale et reste à relier au serveur. Voir les [tests de comptes](contribuer.md#retrouver-les-tests).

## Mettre à jour ou supprimer un compte

**Histoire utilisateur.** En tant qu’administrateur, je veux tenir les profils à jour et retirer les comptes inutilisés tout en préservant l’organisation et l’historique de travail.

**Scénario.** L’administrateur consulte le profil, puis corrige ses informations ou demande la suppression du compte. Les changements d’appartenance passent par la gestion d’équipe. Le changement de mot de passe passe par [Better Auth](authentification.md).

**Critères d’acceptation**

- Étant donné un profil existant, quand l’administrateur modifie le prénom ou le nom, alors le nom affiché est recalculé. Les autres informations omises sont conservées.
- Étant donné une adresse électronique vérifiée, quand l’administrateur renseigne l’adresse dans une modification, alors son statut redevient « à vérifier », même si la valeur est identique.
- Étant donné un compte pouvant être supprimé, quand l’administrateur le supprime, alors ses identifiants de connexion et ses sessions sont supprimés. Les équipes et organisations qu’il dirigeait sont conservées et leur responsabilité devient vacante.
- Étant donné un utilisateur encore référencé par un pointage, une affectation ou un horaire qu’il a créé, quand sa suppression est demandée, alors elle est refusée et ces données sont préservées.

**État et vérification.** Gestion disponible via l’API. Voir les [tests de comptes](contribuer.md#retrouver-les-tests) et les [relations en base](donnees.md).

## Délégation hiérarchique

**Histoire utilisateur.** En tant que responsable d’une organisation, je veux gérer les unités qui dépendent de moi pour pouvoir faire évoluer mon service sans obtenir de droits sur les autres branches.

### Pourquoi l’organigramme porte les autorisations

Tempoo applique un **contrôle d’accès fondé sur les rôles, avec délégation hiérarchique**. Le rôle indique quelles actions une personne peut réaliser. L’organigramme définit **où** elle peut les réaliser. La nomination à la tête d’une unité accorde un périmètre qui couvre cette unité et ses descendantes, même si d’autres responsables dirigent certaines de ces descendantes. Les droits restent attachés au périmètre de la personne qui agit.

Ce modèle permet de confier la gestion d’une branche à un responsable et de déléguer des responsabilités plus ciblées dans cette branche. Si une nouvelle unité est rattachée à cette branche, sa gestion entre dans le périmètre du responsable de la branche. Une nomination à la tête d’une seule équipe donne les droits de gestion de cette équipe. Elle n’ouvre pas la gestion de l’organisation qui la contient.

### Exemple avec Atelier Aster

Léa dirige le département **Produit**. Yannis dirige **Plateforme**, une équipe de Produit. Nora dirige **Opérations**.

| Demande                                        | Décision attendue | Raisonnement                                                                      |
| ---------------------------------------------- | ----------------- | --------------------------------------------------------------------------------- |
| Léa gère Plateforme.                           | Autorisée.        | L’équipe est rattachée à Produit, qu’elle dirige.                                 |
| Yannis gère les membres de Plateforme.         | Autorisée.        | Il dirige directement cette équipe.                                               |
| Yannis modifie le département Produit.         | Refusée.          | La responsabilité d’équipe ne remonte pas dans l’organigramme.                    |
| Léa modifie Opérations.                        | Refusée.          | Opérations est une autre branche dirigée par Nora.                                |
| Léa tente de déplacer Produit sous Opérations. | Refusée.          | Le déplacement exige des droits sur la branche déplacée et sur le nouveau parent. |

Si l’on ajoute une unité **Expérience** sous Produit dans la base de démonstration, Léa peut la gérer du fait de sa position dans l’organigramme. Une personne désignée responsable d’Expérience reçoit le périmètre de cette unité. Léa conserve ses droits sur l’ensemble de la branche Produit.

### Cas limite lors d’un déplacement

Déplacer une unité peut changer qui a le droit de la gérer. Le serveur vérifie donc les droits de l’auteur sur la branche actuelle et sur la destination. Il refuse aussi de placer une unité sous elle-même ou sous l’une de ses descendantes. Un refus laisse le rattachement initial intact. Après un déplacement accepté, les utilisateurs et les équipes restent rattachés à leurs unités, et les autorisations sont déterminées à partir de la nouvelle hiérarchie. Créer une racine ou détacher une branche pour en faire une racine relève de l’administrateur.

**Critères d’acceptation**

- Étant donné une unité descendante de Produit, quand Léa en modifie un attribut, alors la modification est autorisée au titre de sa responsabilité sur Produit.
- Étant donné une destination hors de son périmètre, quand Léa demande un déplacement vers cette destination, alors la branche conserve son parent.
- Étant donné une tentative de placer un parent sous l’une de ses descendantes, quand la demande est vérifiée, alors aucun cycle n’est créé.

**État et vérification.** Gestion accessible dans l’API. Voir le [calcul du périmètre dans l’architecture](architecture.md#calcul-des-droits) et les [tests d’organisations](contribuer.md#retrouver-les-tests).

## Constituer et dissoudre une équipe

**Histoire utilisateur.** En tant que responsable, je veux savoir qui peut rejoindre une équipe, gérer ses membres et préparer sa fermeture.

**Scénario.** Le responsable consulte les candidats pour l’équipe qu’il peut gérer. Les personnes proposées dépendent de l’action. Un ajout concerne une personne sans équipe. Un transfert concerne une personne rattachée à une autre équipe accessible. Pour nommer le responsable, la personne choisie doit être extérieure à l’équipe cible et l’auteur doit pouvoir gérer son organisation.

**Critères d’acceptation**

- Étant donné un salarié disponible dans le périmètre de l’auteur, quand il est ajouté à l’équipe, alors il devient membre et conserve son organisation. Le responsable de cette équipe est exclu des ajouts.
- Étant donné une demande d’ajout comprenant une personne déjà affectée ou hors périmètre, quand la sélection est validée, alors aucun ajout n’est effectué. La création d’une équipe avec ses membres initiaux forme aussi une seule opération. Elle vérifie les droits sur les équipes sources avant tout transfert.
- Étant donné un salarié membre, quand il est retiré par un responsable habilité, alors il se retrouve sans équipe et conserve son organisation. Un retrait visant une personne extérieure à l’équipe est refusé.
- Étant donné une équipe qui compte encore des membres, quand un administrateur ou un responsable d’organisation habilité demande sa suppression, alors elle est conservée. Une fois les membres retirés ou transférés, la suppression peut aboutir.

**État et vérification.** Gestion disponible via l’API. Voir les [tests des candidats et des opérations d’équipe](contribuer.md#retrouver-les-tests).

## Transférer un membre d’équipe

**Histoire utilisateur.** En tant que responsable, je veux transférer un salarié vers une autre équipe sans modifier son rattachement à une organisation.

**Scénario.** Le salarié appartient à l’équipe source. La personne qui demande le transfert dispose de droits sur les deux équipes. Le salarié rejoint la destination et son organisation reste identique.

**Critères d’acceptation**

- Étant donné des droits sur les deux équipes et un salarié membre de la source, quand le transfert est accepté, alors le salarié appartient uniquement à l’équipe cible et conserve son organisation.
- Étant donné une équipe hors du périmètre de l’auteur, quand il demande le transfert, alors l’appartenance initiale est conservée.
- Étant donné un membre qui doit devenir responsable de sa propre équipe, quand sa nomination est demandée avant son retrait, alors la nomination est refusée.

**État et vérification.** Gestion disponible via l’API. La page Équipes est encore à relier aux données. Voir les [tests d’équipes](contribuer.md#retrouver-les-tests).

## Créer ou faire évoluer un horaire

**Histoire utilisateur.** En tant que responsable, je veux préparer une nouvelle version d’un horaire pour faire évoluer les créneaux futurs tout en conservant la référence utilisée jusque-là.

**Scénario.** Un administrateur, un responsable d’équipe ou un responsable d’organisation prépare un horaire hebdomadaire. Les créneaux suivent le fuseau de cet horaire. Une modification crée un nouvel horaire lié à sa source, y compris si seul le nom change.

**Critères d’acceptation**

- Étant donné une semaine valide, quand l’horaire est créé, alors ses jours et ses créneaux sont enregistrés ensemble. Un jour sans travail peut rester vide.
- Étant donné une semaine dont des créneaux se chevauchent ou franchissent minuit, quand l’horaire est soumis, alors il est refusé. Deux créneaux qui se touchent restent autorisés.
- Étant donné un horaire déjà affecté, quand une modification crée un horaire dérivé, alors la source, ses affectations et ses pointages restent inchangés. Pour appliquer le nouvel horaire à un salarié, le responsable crée une affectation.

**État et vérification.** Disponible via l’API. Voir le [test de création d’un horaire dérivé](contribuer.md#retrouver-les-tests).

## Affecter un horaire

**Histoire utilisateur.** En tant que responsable, je veux choisir à partir de quand un nouvel horaire s’applique à mes salariés pour préparer un changement sans perdre leur historique.

**Scénario.** Le responsable sélectionne un horaire, des salariés dans son périmètre et un instant d’effet. À une date donnée, Tempoo applique la dernière affectation entrée en vigueur. Les pointages déjà enregistrés conservent leur propre horaire de référence.

**Critères d’acceptation**

- Étant donné deux affectations successives, quand on consulte le temps de travail avant et après le changement, alors chaque période conserve sa référence. Le scénario de Camille dans Atelier Aster fournit ces deux périodes.
- Étant donné une sélection qui comprend un salarié hors périmètre ou un salarié qui a déjà un changement prévu après la date demandée, quand l’affectation est tentée, alors aucune personne de la sélection n’est affectée.
- Étant donné une date passée, quand un responsable demande l’affectation, alors seul un administrateur peut la confirmer explicitement.

**État et vérification.** Disponible via l’API. Voir les [tests d’affectation et le scénario de Camille](contribuer.md#retrouver-les-tests).

## Pointer son arrivée et son départ

**Histoire utilisateur.** En tant que salarié, je veux enregistrer mon arrivée et mon départ pour conserver une trace de ma période de travail.

**Scénario.** Le salarié se connecte et dispose d’un horaire applicable. À l’arrivée, Tempoo ouvre une session à l’heure du serveur et mémorise l’horaire en vigueur. Au départ, Tempoo clôture cette session à l’heure du serveur.

**Critères d’acceptation**

- Étant donné un horaire applicable et aucune session ouverte, quand le salarié pointe son arrivée, alors une session est ouverte avec cet horaire.
- Étant donné une session ouverte, quand le salarié tente d’en ouvrir une seconde, alors la demande est refusée et la première reste ouverte. Deux ouvertures concurrentes doivent aussi laisser une seule session ouverte.
- Étant donné un salarié sans horaire applicable, quand il tente de pointer son arrivée, alors aucune session n’est créée.
- Étant donné une session appartenant au salarié, quand il clôture le pointage deux fois, alors l’heure de départ initiale est conservée. Un autre salarié ne peut pas clôturer cette session.

**État et vérification.** Le pointage est disponible via l’API. La page Pointage reste à intégrer. Pour reproduire le refus dans Swagger, se connecter comme Lina à partir d’une base de démonstration fraîche. Son jeu de données contient déjà une session ouverte. Le compte de Samir permet de vérifier le refus sans horaire. Voir les [tests du pointage](contribuer.md#retrouver-les-tests).

## Consulter son pointage courant

**Histoire utilisateur.** En tant que salarié, je veux savoir si mon pointage est ouvert ou quand mon dernier pointage s’est terminé.

**Critères d’acceptation**

- Étant donné une session ouverte et des sessions clôturées, quand le salarié consulte son pointage, alors la session ouverte est présentée.
- Étant donné uniquement des sessions clôturées, quand le salarié consulte son pointage, alors la session clôturée le plus récemment est présentée.
- Étant donné un salarié qui n’a jamais pointé, quand il consulte son pointage, alors le résultat indique qu’il n’a aucune session. La consultation se limite à ses propres pointages.

**État et vérification.** Disponible via l’API. Les [tests du pointage](contribuer.md#retrouver-les-tests) vérifient la priorité et les droits de lecture. Pour observer l’état sans session sur une base de démonstration fraîche, utiliser le compte de Samir.

## Consulter les indicateurs d’une organisation

**Histoire utilisateur.** En tant qu’utilisateur connecté, je veux comprendre la taille d’une branche de l’organisation afin de situer les équipes et les effectifs.

**Scénario.** Tempoo calcule le nombre d’équipes visibles, le nombre de départements avec au moins une équipe visible directement rattachée et le nombre de salariés rattachés aux organisations concernées. Le détail couvre l’organisation sélectionnée et ses descendantes.

**Critères d’acceptation**

- Étant donné un filtre qui sélectionne une organisation et l’une de ses descendantes, quand les totaux sont calculés, alors cette descendante est comptée une seule fois.
- Étant donné les mêmes filtres, quand l’utilisateur change de page, alors les totaux continuent de couvrir toutes les organisations correspondantes et leurs descendantes.
- Étant donné un utilisateur qui ne peut lire que certaines équipes, quand il consulte les indicateurs, alors les compteurs d’équipes et de départements reflètent les équipes visibles.

**État et vérification.** Les comptages sont disponibles dans l’API des organisations. La page Rapports reste à intégrer. Voir les [tests des indicateurs](contribuer.md#retrouver-les-tests).
