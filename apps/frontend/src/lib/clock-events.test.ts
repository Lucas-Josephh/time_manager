import { describe, expect, it } from 'vitest';
import type { ClockDay } from '@/lib/api';
import { toClockEvents } from './clock-events';

const session = (id: string, startedAt: string, endedAt: string | null) => ({
  id,
  startedAt,
  endedAt,
});

describe('toClockEvents', () => {
  const morning = session('1', '2026-12-29T07:34:00Z', '2026-12-29T11:01:00Z');
  const afternoon = session(
    '2',
    '2026-12-29T12:02:00Z',
    '2026-12-29T16:36:00Z',
  );
  const day = {
    lunchStart: morning.endedAt,
    lunchEnd: afternoon.startedAt,
  } as ClockDay;

  it('lists each arrival and departure, latest first, and names the lunch', () => {
    expect(toClockEvents([afternoon, morning], [day])).toEqual([
      { type: 'out', at: afternoon.endedAt, isLunch: false },
      { type: 'in', at: afternoon.startedAt, isLunch: true },
      { type: 'out', at: morning.endedAt, isLunch: true },
      { type: 'in', at: morning.startedAt, isLunch: false },
    ]);
  });

  it('only gives the arrival of a session without an end', () => {
    const open = session('3', '2026-12-30T07:42:00Z', null);
    const noLunch = { lunchStart: null, lunchEnd: null } as ClockDay;
    expect(toClockEvents([open], [noLunch])).toEqual([
      { type: 'in', at: open.startedAt, isLunch: false },
    ]);
  });
});
