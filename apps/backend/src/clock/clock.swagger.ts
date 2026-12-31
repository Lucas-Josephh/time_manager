import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  ApiConflictError,
  ApiErrorResponse,
  ApiNotFoundError,
  ApiServerError,
  ApiUnauthorizedError,
  ApiValidationError,
} from '../common/swagger/api-response.decorator';

export function ApiClockController() {
  return applyDecorators(
    ApiTags('Clock'),
    ApiUnauthorizedError(),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      'password_change_required',
      'Changement de mot de passe requis.',
    ),
    ApiServerError(),
  );
}

export function ApiClockCurrent() {
  return ApiOperation({
    summary: 'Consulter son pointage',
    description:
      'Renvoie la session ouverte, la dernière session terminée ou une session nulle si aucun pointage n’a été enregistré. Une session restée ouverte trop longtemps après la première arrivée du jour (`CLOCK_MAX_DAY_SPAN_HOURS`) est annulée : elle est conservée mais n’est plus comptée.',
  });
}

export function ApiClockSessions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Consulter l’historique paginé de ses sessions',
      description:
        'Renvoie les sessions du compte connecté, de la plus récente à la plus ancienne. Une session sans heure de fin est ouverte, ou annulée si le départ a été oublié.',
    }),
    ApiValidationError(),
  );
}

export function ApiClockSummary() {
  return applyDecorators(
    ApiOperation({
      summary: 'Consulter le résumé de ses journées',
      description:
        'Renvoie un résumé par jour du compte connecté, de `from` à `to` inclus (31 jours maximum), calculé à partir des sessions. La pause est l’intervalle entre deux sessions qui recouvre le plus la pause prévue au planning ; elle reste nulle si aucun ne la recouvre.',
    }),
    ApiValidationError(),
  );
}

export function ApiClockStart() {
  return applyDecorators(
    ApiOperation({
      summary: 'Pointer son arrivée',
      description:
        'Ouvre une session à l’heure du serveur avec le planning en vigueur.',
    }),
    ApiConflictError(
      ['work_schedule_required', 'work_session_already_open'],
      'Aucun planning en vigueur ou une session est déjà ouverte.',
    ),
  );
}

export function ApiClockStop() {
  return applyDecorators(
    ApiOperation({
      summary: 'Pointer son départ',
      description:
        'Clôture une session du compte connecté. Un nouvel appel conserve l’heure de départ initiale.',
    }),
    ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } }),
    ApiErrorResponse(HttpStatus.BAD_REQUEST, 'bad_request', 'UUID invalide.'),
    ApiNotFoundError('work_session_not_found'),
    ApiConflictError(
      ['work_session_cancelled'],
      'Le départ a été oublié : la session est annulée.',
    ),
  );
}
