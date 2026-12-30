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

export function ApiClockSummary() {
  return applyDecorators(
    ApiOperation({
      summary: 'Consulter le résumé de ses journées',
      description:
        'Renvoie un résumé par jour du compte connecté, de `from` à `to` inclus (31 jours maximum), calculé à partir des sessions. Les heures d’arrivée, de pause, de retour et de départ viennent des colonnes de la session ; la pause reste nulle tant qu’elle n’est pas pointée.',
    }),
    ApiValidationError(),
  );
}

export function ApiClockStart() {
  return applyDecorators(
    ApiOperation({
      summary: 'Pointer son arrivée',
      description:
        'Ouvre une session à l’heure du serveur avec le planning en vigueur. Pendant la pause déjeuner (départ pointé pendant la pause prévue), le pointage enregistre le retour (`backToWorkAt`) sur la session ouverte au lieu d’en créer une.',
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
        'Pointe un départ sur une session du compte connecté. Pendant la pause déjeuner prévue au planning, et si la pause n’est pas déjà pointée, il enregistre le début de pause (`lunchAt`) et la session reste ouverte ; sinon il clôture la session (`endedAt`). Un nouvel appel sur une session clôturée conserve l’heure de départ initiale.',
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
