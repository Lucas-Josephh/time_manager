import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

export default withMermaid(
  defineConfig({
    lang: 'fr-FR',
    title: 'Tempoo',
    description: 'Documentation de développement de Tempoo',
    ignoreDeadLinks: 'localhostLinks',
    themeConfig: {
      sidebar: [
        {
          text: 'Prise en main',
          items: [
            { text: 'Accueil', link: '/' },
            { text: 'Démarrage', link: '/demarrage' },
          ],
        },
        {
          text: 'Comprendre le projet',
          items: [
            { text: 'Spécifications', link: '/specifications' },
            { text: 'Architecture', link: '/architecture' },
            { text: 'Schéma de la base de données', link: '/donnees' },
            { text: 'Authentification', link: '/authentification' },
          ],
        },
        {
          text: 'Travailler sur le projet',
          items: [
            { text: 'Contribution', link: '/contribuer' },
            { text: 'Exploitation', link: '/exploitation' },
            {
              text: 'Validation documentaire',
              link: '/validation-documentaire',
            },
          ],
        },
      ],
      outline: { level: [2, 3], label: 'Sur cette page' },
      sidebarMenuLabel: 'Menu',
      returnToTopLabel: 'Retour en haut',
      skipToContentLabel: 'Aller au contenu',
      darkModeSwitchLabel: 'Apparence',
      lightModeSwitchTitle: 'Activer le thème clair',
      darkModeSwitchTitle: 'Activer le thème sombre',
      docFooter: { prev: 'Page précédente', next: 'Page suivante' },
      search: {
        provider: 'local',
        options: {
          translations: {
            button: {
              buttonText: 'Rechercher',
              buttonAriaLabel: 'Rechercher dans la documentation',
            },
            modal: {
              displayDetails: 'Afficher les détails',
              resetButtonTitle: 'Effacer la recherche',
              backButtonTitle: 'Retour',
              noResultsText: 'Aucun résultat pour',
              footer: {
                selectText: 'sélectionner',
                selectKeyAriaLabel: 'Entrée',
                navigateText: 'parcourir',
                navigateUpKeyAriaLabel: 'Flèche vers le haut',
                navigateDownKeyAriaLabel: 'Flèche vers le bas',
                closeText: 'fermer',
                closeKeyAriaLabel: 'Échap',
              },
            },
          },
        },
      },
    },
  }),
);
