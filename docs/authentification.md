# Communiquer avec Better Auth

Dans Tempoo, **Better Auth établit l’identité**, puis les services NestJS autorisent l’action selon le profil et la ressource. Le trajet d’une connexion et celui d’une opération métier partagent la session, avec deux traitements côté serveur.

## Depuis le navigateur

`apps/frontend/src/lib/auth-client.ts` crée le client React avec `createAuthClient` et le chemin relatif `/api/auth`. Le navigateur utilise la même origine pour la page et pour les appels d’authentification. En développement sur l’hôte, Next.js relaie ces appels. Avec Compose, Nginx les transmet à NestJS.

- Le formulaire de connexion utilise `authClient.signIn.email`. L’option Microsoft passe par `authClient.signIn.social`.
- Le navigateur reçoit et renvoie le cookie de session. Le client React expose `useSession` pour savoir si l’interface doit afficher un parcours protégé.
- Le composant `AuthGuard.tsx` contrôle la navigation dans le navigateur. Les décisions d’accès aux données restent dans NestJS.

Pour les signatures, options, erreurs et méthodes disponibles, consulter le [client Better Auth](https://better-auth.com/docs/concepts/client), la [connexion par mot de passe](https://better-auth.com/docs/authentication/email-password) et la [connexion Microsoft](https://better-auth.com/docs/authentication/microsoft).

## À l’arrivée dans NestJS

| Requête                        | Traitement dans Tempoo                                                                                                                                                                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Une demande sous `/api/auth/*` | `configure-app.ts` délègue à Better Auth via `toNodeHandler`. Le client React utilise sa réponse native.                                                                                                                                                                         |
| Une opération métier protégée  | Le guard d’authentification NestJS (`AuthGuard`) appelle `AuthService.getSession`, qui transmet les en-têtes de la requête à `auth.api.getSession` via `fromNodeHeaders`. Le contrôleur reçoit la session dans `request.session`. Le service applique ensuite les droits métier. |

Une session absente ou expirée bloque l’accès. Si le profil exige un changement de mot de passe, le guard bloque les opérations métier jusqu’au changement. Les droits d’administration et de gestion sont vérifiés côté serveur, notamment selon le [périmètre organisationnel](specifications.md#delegation-hierarchique).

Better Auth utilise Prisma pour persister les sessions dans PostgreSQL. La configuration Tempoo est dans `apps/backend/src/lib/auth.ts`. Elle prévoit un cookie `HttpOnly` et `SameSite=Lax`, avec `Secure` quand l’URL d’authentification est en HTTPS. Les protections d’origine et contre les requêtes intersites de Better Auth sont actives dans ce circuit. [Intégration Express de Better Auth](https://better-auth.com/docs/integrations/express) · [Gestion des sessions](https://better-auth.com/docs/concepts/session-management) · [Cookies](https://better-auth.com/docs/concepts/cookies)

## Configurer une origine ou Microsoft

- `FRONTEND_URL` est l’origine exacte de l’interface ouverte dans le navigateur. Tempoo l’utilise pour CORS et comme origine de confiance Better Auth.
- `BETTER_AUTH_URL` est l’adresse publique utilisée par Better Auth pour construire ses URL, y compris l’URI de redirection utilisée pour la connexion Microsoft. En Compose, les deux adresses utilisent normalement le point d’entrée Nginx.
- `BETTER_AUTH_SECRET` reste côté serveur. Les trois paramètres Microsoft sont `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` et `MICROSOFT_TENANT_ID`. Renseigner les trois pour activer le fournisseur et utiliser l’identifiant d’un annuaire précis.

Pour configurer l’application Entra et son URI de redirection, suivre le [guide Microsoft de Better Auth](https://better-auth.com/docs/authentication/microsoft). Dans Tempoo, préparer d’abord le profil local avec la même adresse professionnelle. La connexion Microsoft rapproche ce profil et le compte du fournisseur. Elle ne sert pas à inscrire de nouveaux utilisateurs.

## Vérifier une modification

Dans un navigateur, se connecter, demander une opération métier autorisée, se déconnecter et vérifier que cette opération exige à nouveau une session. Comparer ensuite deux comptes de périmètres différents pour vérifier le contrôle métier. Les [tests du projet](contribuer.md#retrouver-les-tests) couvrent notamment la création, l’expiration et la révocation de session. La connexion Microsoft doit aussi être vérifiée avec un compte du véritable annuaire prévu.
