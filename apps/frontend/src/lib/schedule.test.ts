import { describe, expect, it } from 'vitest';
import type { PeriodType, ScheduleDay, SchedulePeriod } from '@/lib/api';
import { nextPeriod, plannedMinutes } from './schedule';

const period = (
  type: PeriodType,
  startTime: string,
  endTime: string,
): SchedulePeriod => ({ type, startTime, endTime });

const office: ScheduleDay = [
  period('WORK', '09:00', '12:00'),
  period('LUNCH', '12:00', '13:00'),
  period('WORK', '13:00', '17:30'),
];
const morning: ScheduleDay = [period('WORK', '08:00', '12:00')];

describe('plannedMinutes', () => {
  it('only counts work, over any number of periods', () => {
    const split = [
      ...office,
      period('BREAK', '17:30', '17:45'),
      period('WORK', '17:45', '18:00'),
    ];
    expect(plannedMinutes([office, morning, []])).toBe(450 + 240);
    expect(plannedMinutes([split])).toBe(450 + 15);
  });

  it('ignores a period whose times are being typed', () => {
    const typed = [
      period('WORK', '13:00', ''),
      period('WORK', '14:00', '13:00'),
    ];
    expect(plannedMinutes([[...morning, ...typed]])).toBe(240);
  });
});

describe('nextPeriod', () => {
  it('follows the end of the day, alternating work and breaks', () => {
    expect(nextPeriod(morning)).toEqual(period('LUNCH', '12:00', '13:00'));
    expect(nextPeriod(office)).toEqual(period('BREAK', '17:30', '18:30'));
    expect(nextPeriod(office.slice(0, 2))).toEqual(
      period('WORK', '13:00', '14:00'),
    );
  });

  it('stays within the day and waits for a missing time', () => {
    expect(nextPeriod([period('BREAK', '22:00', '23:30')]).endTime).toBe(
      '23:59',
    );
    expect(nextPeriod([period('WORK', '09:00', '')])).toMatchObject({
      startTime: '',
      endTime: '',
    });
  });
});
