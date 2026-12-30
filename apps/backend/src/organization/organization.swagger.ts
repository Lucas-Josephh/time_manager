import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiConflictError,
  ApiErrorResponse,
  ApiNotFoundError,
  ApiResourceId,
  ApiServerError,
  ApiUnauthorizedError,
  ApiValidationError,
  ApiWriteErrors,
} from '../common/swagger/api-response.decorator';

export function ApiOrganizationController() {
  return applyDecorators(
    ApiTags('Organization'),
    ApiServerError(),
    ApiUnauthorizedError(),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      ['forbidden', 'password_change_required'],
      'Droits de gestion insuffisants ou mot de passe temporaire à changer.',
    ),
  );
}

export function ApiOrganizationCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Créer une organisation',
      description: `### Accès
Session requise. Administrateur ou manager du parent choisi ou de l’un de ses ancêtres. La création d’une racine est réservée aux administrateurs.

### Champs
- **\`name\`** : obligatoire.
- **Parent et responsable** : optionnels.

### Résultat
Sans parent, l\'organisation créée est une **racine**.`,
    }),
    ApiWriteErrors(),
  );
}

export function ApiOrganizationFindAll() {
  return applyDecorators(
    ApiOperation({
      summary: 'Lister les organisations',
      description: `### Accès
Session requise. Les organisations sont accessibles à toute session. Le total et l’aperçu suivent les droits de lecture des équipes.

### Filtres
- Nom.
- Type.
- Parent direct.
- Responsable.
- Avec \`manageable=true\`, limiter aux organisations où le demandeur peut créer une équipe : toutes pour un administrateur, organisations gérées et descendants pour un responsable, aucune pour un simple membre ou responsable d’équipe sans organisation gérée.

### Résultat
- Tri par **nom**, puis par **identifiant**.
- Pagination : \`page\` (défaut 1), \`limit\` (défaut 10, maximum 100). Avec \`all=true\`, toutes les organisations sont renvoyées sur une seule page (\`page\` et \`limit\` ignorés).
- Résultats dans \`data.items\` ; \`data.meta\` contient total, page, limit et totalPages.
- Chaque élément inclut le résumé du parent (ou \`null\`), les résumés des enfants directs et \`preview\`. Dans \`preview.teams\`, les équipes de l’organisation passent avant celles des descendants. \`preview.total\` compte toutes les équipes visibles de l’organisation et de ses descendants.
- Les filtres de la liste se cumulent et s’appliquent aussi à \`data.meta.total\`.
- \`data.meta.kpis\` compte les équipes visibles, leurs départements de rattachement et les utilisateurs des organisations filtrées et de leurs descendants, sur toutes les pages.`,
    }),
    ApiValidationError(),
  );
}

export function ApiOrganizationFindOne() {
  return applyDecorators(
    ApiOperation({
      summary: 'Consulter une organisation',
      description: `### Accès
Session requise. L’aperçu et le nombre d’équipes suivent les droits de lecture des équipes.

### Résultat
Retourne les champs de l’organisation, le résumé du responsable, les résumés des parents du plus proche au plus éloigné et les résumés des enfants directs. L’aperçu et les KPI couvrent l’organisation et ses descendants.`,
    }),
    ApiResourceId('department-it'),
    ApiNotFoundError('not_found'),
  );
}

export function ApiOrganizationUpdate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Modifier une organisation',
      description: `### Accès
Session requise. Administrateur ou manager de cette organisation ou de l’un de ses ancêtres. Un changement de parent exige aussi les droits sur la destination ; transformer une organisation en racine est réservé aux administrateurs.

### Champs
- Les champs omis sont conservés.
- \`null\` retire le parent ou le responsable.
- \`null\` est interdit pour le nom.

### Conflits
Les appartenances aux équipes sont indépendantes de la hiérarchie : un déplacement conserve les équipes des utilisateurs, même si leur organisation sort du périmètre de leur équipe.
- **Cycle** : contrôlé dans la transaction et refusé avec le code de champ \`organization_cycle\` (**400**). Un conflit concurrent de transaction renvoie **409**.
- **Modification concurrente** : peut produire \`concurrent_modification\` (**409**). Réessayer la requête.`,
    }),
    ApiResourceId('department-it'),
    ApiNotFoundError('not_found'),
    ApiWriteErrors(
      ['already_exists', 'reference_conflict', 'concurrent_modification'],
      'Conflit de contrainte ou modification concurrente.',
    ),
  );
}

export function ApiOrganizationDelete() {
  return applyDecorators(
    ApiOperation({
      summary: 'Supprimer une organisation',
      description: `### Accès
Session requise. Administrateur ou manager de cette organisation ou de l’un de ses ancêtres.

### Conditions
La suppression est refusée si des équipes ou des organisations enfants existent.

### Résultat
Les utilisateurs directement rattachés sont **détachés et conservés**.`,
    }),
    ApiResourceId('department-it'),
    ApiNotFoundError('not_found'),
    ApiConflictError(),
  );
}
