---
title: Documentation de Tempoo
---

# Documentation de Tempoo

Tempoo gère le temps de travail. Un salarié peut pointer sur la base de l’horaire qui lui est affecté. Les responsables gèrent les équipes et les affectations dans leur périmètre.

## Lancer

Pour démarrer le projet ou essayer un scénario avec des données fictives, suivre le [guide de démarrage](demarrage.md). Le scénario Atelier Aster comprend des salariés, des responsables, des horaires et des pointages.

## Comprendre

Les [spécifications](specifications.md) décrivent les actions permises pour chaque profil et les résultats attendus. L’[architecture](architecture.md) suit une demande de pointage du navigateur à PostgreSQL. Le [schéma des données](donnees.md) montre comment sont reliés les comptes, les horaires et les pointages.

## Modifier

Le [guide de contribution](contribuer.md) indique où modifier une règle et quels tests relancer. Le [guide d’exploitation](exploitation.md) couvre la configuration de production, les migrations et le diagnostic des journaux.

Le contrat HTTP est publié par Swagger à `/api/docs` sur l’API démarrée. Le site documentaire peut être consulté seul.
