import { describe, expect, it } from 'vitest';
import { slotFor } from './daily-entry';

const at = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2026, 11, 29, hours, minutes);
};

const workDay = {
  lunchTime: '12:30',
  backToWorkTime: '13:30',
  endTime: '17:00',
};
const saved = '2026-12-29T07:00:00.000Z';

describe('slotFor', () => {
  it('saves a clock in before the lunch start as the clock in', () => {
    expect(slotFor('in', at('09:05'), workDay)).toBe('start_first');
    // Arriving before the scheduled start still counts.
    expect(slotFor('in', at('08:40'), workDay)).toBe('start_first');
  });

  it('does not replace a clock in that is already saved', () => {
    expect(
      slotFor('in', at('09:45'), workDay, { start_first: saved }),
    ).toBeNull();
  });

  it('saves a clock out between the lunch start and end as the lunch start', () => {
    expect(slotFor('out', at('12:35'), workDay)).toBe('lunch_first');
    expect(slotFor('out', at('13:29'), workDay)).toBe('lunch_first');
  });

  it('does not replace a lunch start that is already saved', () => {
    expect(
      slotFor('out', at('12:50'), workDay, { lunch_first: saved }),
    ).toBeNull();
  });

  it('saves a clock in between the lunch end and the end as the lunch end', () => {
    expect(slotFor('in', at('13:35'), workDay)).toBe('back_first');
    expect(
      slotFor('in', at('14:00'), workDay, { back_first: saved }),
    ).toBeNull();
  });

  it('saves a clock out from the end of the day as the clock out', () => {
    expect(slotFor('out', at('17:00'), workDay)).toBe('end_first');
    expect(
      slotFor('out', at('18:10'), workDay, { end_first: saved }),
    ).toBe('end_first');
  });

  it('ignores a clock out in the morning or the afternoon', () => {
    expect(slotFor('out', at('11:00'), workDay)).toBeNull();
    expect(slotFor('out', at('15:00'), workDay)).toBeNull();
  });

  it('ignores a clock in once the day is over', () => {
    expect(slotFor('in', at('17:30'), workDay)).toBeNull();
  });

  it('only has a clock in and a clock out without a lunch break', () => {
    const noBreak = { lunchTime: null, backToWorkTime: null, endTime: '17:00' };

    expect(slotFor('in', at('10:00'), noBreak)).toBe('start_first');
    expect(slotFor('out', at('12:40'), noBreak)).toBeNull();
    expect(slotFor('out', at('17:20'), noBreak)).toBe('end_first');
  });
});
