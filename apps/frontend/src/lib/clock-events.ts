import type { ClockDay, ClockSession } from '@/lib/api';

export type ClockEvent = {
  type: 'in' | 'out';
  /** ISO 8601 instant. */
  at: string;
  /** Leaving for lunch, or coming back from it. */
  isLunch: boolean;
};

/**
 * The clock-ins and clock-outs of the sessions, in the same order: latest
 * first. The lunch of each day is the one found by the server.
 */
export function toClockEvents(
  sessions: ClockSession[],
  days: ClockDay[],
): ClockEvent[] {
  const lunchTimes = new Set(
    days.flatMap(({ lunchStart, lunchEnd }) => [lunchStart, lunchEnd]),
  );
  const toEvent = (type: ClockEvent['type'], at: string) => ({
    type,
    at,
    isLunch: lunchTimes.has(at),
  });

  return sessions.flatMap(({ startedAt, endedAt }) => [
    ...(endedAt ? [toEvent('out', endedAt)] : []),
    toEvent('in', startedAt),
  ]);
}
