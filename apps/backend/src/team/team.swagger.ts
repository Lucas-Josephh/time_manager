import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiConflictError,
  ApiErrorResponse,
  ApiResourceId,
  ApiNotFoundError,
  ApiServerError,
  ApiUnauthorizedError,
  ApiWriteErrors,
  ApiValidationError,
} from '../common/swagger/api-response.decorator';

const memberRules = `- Un utilisateur appartient à une seule équipe au maximum et ne peut pas être membre de l’équipe qu’il manage.
- Les ajouts concernent les utilisateurs sans équipe dans les organisations gérées ou celles des équipes managées, descendants inclus. L’admin n’a pas cette restriction.
- Un transfert exige les droits de gestion des membres des deux équipes. À la création, l’équipe source est déduite automatiquement de chaque utilisateur de memberIds ; la route dédiée de transfert exige un teamId source explicite.
- Les appartenances et les responsabilités sont indépendantes. Aucun changement de membre ne modifie son organisation ou ses responsabilités.
- Les écritures sont atomiques. Les candidats indisponibles provoquent 409 team_members_unavailable.`;

export function ApiTeamController() {
  return applyDecorators(
    ApiTags('Team'),
    ApiServerError(),
    ApiUnauthorizedError(),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      ['forbidden', 'password_change_required'],
      'Droits de gestion requis pour les écritures ; mot de passe temporaire à changer si nécessaire.',
    ),
  );
}

export function ApiTeamCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Créer une équipe',
      description: `### Accès
Session requise. Réservé aux **administrateurs** et aux **managers de l’organisation choisie ou de l’une de ses organisations parentes**.

### Champs
- **Nom** : doit être unique.
- **Organisation** : doit exister.
- **Responsable** et **\`memberIds\`** : optionnels.

### Membres
${memberRules}

### Résultat
Les utilisateurs de \`memberIds\` déjà affectés à une équipe sont transférés automatiquement après vérification des droits sur leur équipe source.
La création et les affectations sont **atomiques**.`,
    }),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      'forbidden',
      'Administrateur ou manager de cette organisation ou d’une organisation parente requis.',
    ),

    ApiWriteErrors(),
  );
}

export function ApiTeamUpdate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Modifier partiellement une équipe',
      description: `### Accès
Session requise. Réservé aux administrateurs, au responsable actuel de cette équipe et aux managers de son organisation ou d’un de ses ancêtres. Un changement d’organisation exige aussi ces droits sur la destination. Les utilisateurs déjà membres conservent leur organisation et leur appartenance lors du déplacement de l’équipe.

### Champs
Seuls name et organizationId sont acceptés. Un déplacement exige les droits de gestion des organisations source et destination et conserve membres et manager.
Utiliser PATCH /team/:id/manager pour le responsable, POST /team/:id/members pour les ajouts, DELETE /team/:id/members/:userId pour les retraits, POST /team/:id/transfers pour les transferts.`,
    }),
    ApiResourceId('team-administration'),
    ApiWriteErrors(),
    ApiNotFoundError('not_found'),
  );
}

export function ApiTeamDelete() {
  return applyDecorators(
    ApiOperation({
      summary: 'Supprimer une équipe',
      description: `### Accès
Session requise. Réservé aux administrateurs et aux managers de son organisation ou d’un de ses ancêtres.

### Conditions
Réaffecter les membres avant la suppression.

### Résultat
La suppression est exécutée **avant** l\'envoi de la réponse **200**.`,
    }),
    ApiResourceId('team-administration'),
    ApiNotFoundError('not_found'),
    ApiConflictError(),
  );
}

export function ApiTeamFindAll() {
  return applyDecorators(
    ApiOperation({
      summary: 'Lister les équipes',
      description: `### Accès
Session requise. Admin : toutes les équipes. Manager d’organisation : ses organisations et descendants. Responsable : ses équipes. Simple membre : accès refusé.

### Résultat
- Tri par **nom**, puis par **identifiant**, croissants.
- Pagination : \`page\` (défaut 1), \`limit\` (défaut 10, maximum 100).
- Résultats dans \`data.items\` ; \`data.meta\` contient total, page, limit et totalPages.
- Les filtres se cumulent et s’appliquent aussi au total.
- Organisation, responsable et membres inclus.
- \`all=true\` renvoie toutes les équipes accessibles sur une seule page ; \`page\` et \`limit\` sont ignorés (pagination habituelle sinon).
- \`groupingOrganization\` : département le plus proche dans la chaîne de rattachement, organisation directe incluse ; sans département, organisation directe de l’équipe. Chaque équipe appartient à un seul groupe.

### Statistiques
- \`workingNowCount\` : membres de l’équipe dont une session est en cours. Le responsable n’est pas compté.
- \`workedMinutesThisWeek\` : minutes travaillées par les membres actuels depuis lundi à minuit (Europe/Paris), sessions en cours incluses. Une session commencée avant lundi compte à partir de lundi.
- \`data.statistics.workingNowCount\` : utilisateurs avec une session ouverte non annulée dans le périmètre global.
- \`data.statistics.membersCount\` : nombre total d’utilisateurs du même périmètre, pour calculer le pourcentage de présence (0 % si aucun utilisateur).
- Périmètre global : tous les utilisateurs de l’entreprise pour un admin, y compris sans équipe ; membres des équipes accessibles pour un manager. Ces deux compteurs sont indépendants des filtres et de la page.`,
    }),
    ApiValidationError(),
  );
}

export function ApiTeamFindAvailableUsers() {
  return applyDecorators(
    ApiOperation({
      summary: 'Lister les utilisateurs accessibles pour constituer une équipe',
      description: `- **member** liste les utilisateurs sans équipe. À la création, fournir \`organizationId\` : droits de création requis dans cette organisation ; candidats dans le périmètre d’affectation du demandeur. Sans \`teamId\` ni \`organizationId\`, seuls les administrateurs ont accès à la liste, toutes organisations confondues. Avec \`teamId\`, les droits sur l’équipe cible et le périmètre des candidats sont vérifiés. Le manager de la cible est exclu. Les deux identifiants sont mutuellement exclusifs.
- **transfer** liste les membres des autres équipes accessibles. \`teamId\` est requis.
- **manager** liste les utilisateurs qui ne sont pas membres de l’équipe cible. \`teamId\` est requis.`,
    }),
    ApiValidationError(),
    ApiNotFoundError('not_found'),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      'forbidden',
      'Administrateur requis sans cible, ou droits de création ou de gestion insuffisants sur la cible.',
    ),
  );
}

export function ApiTeamFindOne() {
  return applyDecorators(
    ApiOperation({
      summary: 'Consulter une équipe',
      description: `### Accès
Session requise. Admin : toutes les équipes. Manager d’organisation : ses organisations et descendants. Responsable : ses équipes. Simple membre : accès refusé.

### Résultat
- Organisation, responsable et membres inclus.
- Une équipe inexistante renvoie **404**.`,
    }),
    ApiResourceId('team-administration'),
    ApiNotFoundError('not_found'),
  );
}

export function ApiTeamSetManager() {
  return applyDecorators(
    ApiOperation({
      summary: 'Nommer ou retirer le manager',
      description: 'Admin ou manager d’organisation requis. Un membre de cette équipe doit être retiré explicitement avant sa nomination.',
    }),
    ApiWriteErrors(),
    ApiNotFoundError('not_found'),
  );
}

export function ApiTeamAddMembers() {
  return applyDecorators(
    ApiOperation({ summary: 'Ajouter des utilisateurs sans équipe' }),
    ApiWriteErrors(),
    ApiNotFoundError('not_found'),
  );
}

export function ApiTeamRemoveMember() {
  return applyDecorators(
    ApiOperation({ summary: 'Retirer un membre' }),
    ApiWriteErrors(),
    ApiNotFoundError('not_found'),
  );
}

export function ApiTeamTransferMember() {
  return applyDecorators(
    ApiOperation({ summary: 'Transférer un membre depuis une équipe explicite' }),
    ApiWriteErrors(),
    ApiNotFoundError('not_found'),
  );
}
