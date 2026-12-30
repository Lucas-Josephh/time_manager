import { request, type Page } from './client';

/** Dates are ISO 8601 strings. */
export type ClockSession = {
  id: string;
  startedAt: string;
  endedAt: string | null;
};

export type ClockState = { session: ClockSession | null };

/** `cancelledSession` is the last session when its clock-out was forgotten. */
export type CurrentClockState = ClockState & {
  cancelledSession: ClockSession | null;
};

/** A calendar day (YYYY-MM-DD), computed by the server from its sessions. */
export type ClockDay = {
  date: string;
  clockIn: string | null;
  lunchStart: string | null;
  lunchEnd: string | null;
  clockOut: string | null;
  workedMinutes: number;
  /** From the schedule, without the break; 0 on a day off. */
  plannedMinutes: number;
  /**
   * "review" above the daily limit. Null until the day ends, and for a day off
   * left unworked.
   */
  status: 'completed' | 'missing' | 'review' | null;
};

export type ClockSummary = { days: ClockDay[] };

export const clockApi = {
  current: () => request<CurrentClockState>({ url: '/clock' }),
  /** One entry per day, both dates (YYYY-MM-DD) included. */
  summary: (from: string, to: string) =>
    request<ClockSummary>({ url: '/clock/summary', params: { from, to } }),
  /** Latest first; a session without an end is open or was cancelled. */
  sessions: (query: { page?: number; limit?: number }) =>
    request<Page<ClockSession>>({ url: '/clock/sessions', params: query }),
  start: () => request<ClockState>({ method: 'post', url: '/clock/sessions' }),
  stop: (sessionId: string) =>
    request<ClockState>({
      method: 'put',
      url: `/clock/sessions/${encodeURIComponent(sessionId)}/end`,
    }),
};
