import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponse,
  ApiNotFoundError,
  ApiResourceId,
  ApiServerError,
  ApiUnauthorizedError,
  ApiValidationError,
} from '../common/swagger/api-response.decorator';

const timeRules = `- \`start_first\`, \`lunch_first\`, \`back_first\` et \`end_first\` : dates ISO 8601.
- Chaque champ est facultatif et vaut \`null\` tant que l’heure n’a pas été pointée ; il est mis à jour au fil de la journée.`;

export function ApiDailyEntriesController() {
  return applyDecorators(
    ApiTags('Daily entries'),
    ApiUnauthorizedError(),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      'password_change_required',
      'Changement de mot de passe requis.',
    ),
    ApiServerError(),
  );
}

export function ApiDailyEntriesCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Créer une entrée journalière',
      description: `Session requise. L’entrée est rattachée au compte connecté.\n\n${timeRules}`,
    }),
    ApiValidationError(),
  );
}

export function ApiDailyEntriesFindAll() {
  return ApiOperation({
    summary: 'Lister ses entrées journalières',
    description:
      'Session requise. Seules les entrées du compte connecté sont renvoyées, de la plus récente à la plus ancienne, paginées avec `page` et `limit`.',
  });
}

export function ApiDailyEntriesFindOne() {
  return applyDecorators(
    ApiOperation({ summary: 'Consulter une entrée journalière' }),
    ApiResourceId('0b9b3c0e-7a39-4c0a-8d55-2f6f3a7d7a11'),
    ApiNotFoundError('daily_entry_not_found'),
  );
}

export function ApiDailyEntriesUpdate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Modifier une entrée journalière',
      description: `Les champs absents sont conservés.\n\n${timeRules}`,
    }),
    ApiResourceId('0b9b3c0e-7a39-4c0a-8d55-2f6f3a7d7a11'),
    ApiValidationError(),
    ApiNotFoundError('daily_entry_not_found'),
  );
}
