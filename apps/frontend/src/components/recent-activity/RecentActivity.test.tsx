// @vitest-environment jsdom

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderLocalized } from '@/test/utils';
import RecentActivity from './RecentActivity';

describe('RecentActivity', () => {
  it('shows each event with its day, and names the lunch', () => {
    renderLocalized(
      <RecentActivity
        events={[
          { type: 'in', at: new Date().toISOString(), isLunch: true },
          { type: 'out', at: '2026-01-05T11:01:00Z', isLunch: true },
          { type: 'in', at: '2026-01-05T07:34:00Z', isLunch: false },
        ]}
      />,
    );

    const [back, lunch, arrival] = screen
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(back).toMatch(/^ArrivéeRetour de pause déjeuner.*Aujourd’hui$/);
    expect(lunch).toMatch(/^DépartPause déjeuner/);
    expect(arrival).toMatch(/^Arrivée\d/);
  });

  it('tells an empty list from a failure', () => {
    const { rerender } = renderLocalized(<RecentActivity events={[]} />);
    expect(screen.getByText('Aucun pointage pour l’instant.')).toBeTruthy();

    rerender(<RecentActivity hasError />);
    expect(
      screen.getByText('Impossible de charger les pointages.'),
    ).toBeTruthy();
  });
});
