// @vitest-environment jsdom

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ClockDay } from '@/lib/api';
import { renderLocalized } from '@/test/utils';
import WeeklyActivity, { ActivityTooltip } from './WeeklyActivity';

const day = {
  date: '2026-12-28',
  plannedMinutes: 420,
  workedMinutes: 455,
} as ClockDay;

describe('WeeklyActivity', () => {
  it('names both series, even while loading', () => {
    renderLocalized(<WeeklyActivity />);
    expect(screen.getByText('Prévues')).toBeTruthy();
    expect(screen.getByText('Travaillées')).toBeTruthy();
  });

  it('gives the exact durations of the day under the pointer', () => {
    const { container, rerender } = renderLocalized(
      <ActivityTooltip active payload={[{ payload: day }]} />,
    );
    expect(container.textContent).toBe(
      'Lun 28 déc.Prévues7 h 00Travaillées7 h 35',
    );

    rerender(<ActivityTooltip active={false} payload={[{ payload: day }]} />);
    expect(container.textContent).toBe('');
  });
});
