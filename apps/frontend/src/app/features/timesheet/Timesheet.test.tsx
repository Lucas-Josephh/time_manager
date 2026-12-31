// @vitest-environment jsdom

import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clockApi, type ClockDay } from '@/lib/api';
import { addDays, lastTwoWeeks, mondayOf, toIsoDate } from '@/lib/timesheet';
import { renderLocalized } from '@/test/utils';
import Timesheet from './Timesheet';

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: () => ({ data: null }) },
}));

const HOUR = 60;
const monday = addDays(mondayOf(new Date()), -7);

/** Last week then this week, with the hours worked by index of day. */
const twoWeeks = (worked: Record<number, number>): ClockDay[] =>
  Array.from({ length: 14 }, (_, index) => ({
    date: toIsoDate(addDays(monday, index)),
    clockIn: worked[index] ? addDays(monday, index).toISOString() : null,
    lunchStart: null,
    lunchEnd: null,
    clockOut: null,
    workedMinutes: (worked[index] ?? 0) * HOUR,
    plannedMinutes: index % 7 < 5 ? 8 * HOUR : 0,
    status: null,
  }));

const mockSummary = (days: ClockDay[]) =>
  vi.spyOn(clockApi, 'summary').mockResolvedValue({ days });

/** Text of the card with this title. */
const card = async (title: string, value: string) => {
  const element = (await screen.findByText(title)).closest<HTMLElement>(
    '.card',
  )!;
  await within(element).findByText((_, node) =>
    Boolean(
      node?.className === 'extranet-card-body' &&
      node.textContent?.startsWith(value),
    ),
  );
  return element.textContent;
};

describe('Timesheet', () => {
  beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));

  it('shows the figures of the week, compared with the previous one', async () => {
    // 8.5 hours this Monday, 8 hours the Monday before.
    const summary = mockSummary(twoWeeks({ 0: 8, 7: 8.5 }));
    renderLocalized(<Timesheet />);

    expect(await card('Heures travaillées', '8 h 30')).toMatch(
      /\+6\s%\spar rapport à la semaine précédente/,
    );
    expect(await card('Heures supplémentaires', '0 h 30')).toContain(
      'Pas de comparaison',
    );
    expect(await card('Heures prévues', '40 h 00')).toContain(
      '5 jours travaillés · 8 h 00',
    );
    const { from, to } = lastTwoWeeks(new Date());
    expect(summary).toHaveBeenCalledExactlyOnceWith(from, to);
  });

  it('lists this week only, with a weekend day when it was worked', async () => {
    mockSummary(twoWeeks({ 5: 3, 12: 2 }));
    renderLocalized(<Timesheet />);
    await screen.findByText('Sam');

    const [, ...rows] = screen.getAllByRole('row');
    expect(rows.map((row) => row.textContent?.slice(0, 3))).toEqual([
      'Lun',
      'Mar',
      'Mer',
      'Jeu',
      'Ven',
      'Sam',
    ]);
  });
});
