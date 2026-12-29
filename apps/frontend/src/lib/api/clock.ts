import { request } from './client';

/** Dates are ISO 8601 strings. */
export type ClockSession = {
  id: string;
  startedAt: string;
  endedAt: string | null;
  /** Midnight of the day plus the time worked so far that day. */
  globalInDay: string;
};

export type ClockState = { session: ClockSession | null };

export const clockApi = {
  current: () => request<ClockState>({ url: '/clock' }),
  start: () => request<ClockState>({ method: 'post', url: '/clock/sessions' }),
  stop: (sessionId: string) =>
    request<ClockState>({
      method: 'put',
      url: `/clock/sessions/${encodeURIComponent(sessionId)}/end`,
    }),
};
