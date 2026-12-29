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

/** Sessions started in [from, to), oldest first. */
export type ClockSessions = { sessions: ClockSession[] };

export const clockApi = {
  current: () => request<ClockState>({ url: '/clock' }),
  sessions: (from: Date, to: Date) =>
    request<ClockSessions>({
      url: '/clock/sessions',
      params: { from: from.toISOString(), to: to.toISOString() },
    }),
  start: () => request<ClockState>({ method: 'post', url: '/clock/sessions' }),
  stop: (sessionId: string) =>
    request<ClockState>({
      method: 'put',
      url: `/clock/sessions/${encodeURIComponent(sessionId)}/end`,
    }),
};
