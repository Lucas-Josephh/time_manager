// @vitest-environment jsdom

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderLocalized } from '@/test/utils';
import TeamCard from './TeamCard';
import { makeTeam } from './teams.fixtures';

describe('TeamCard', () => {
  it.each([
    ['fr', '2 h 05', '6 employés · Operations'],
    ['en', '2h 05m', '6 employees · Operations'],
  ] as const)(
    'renders the manager, organization and API hours in %s',
    (locale, duration, subtitle) => {
      renderLocalized(
        <TeamCard {...makeTeam()} organizationName="Operations" />,
        locale,
      );

      expect(screen.getByRole('heading', { name: 'Support' })).toBeTruthy();
      expect(screen.getByText('Alice Martin')).toBeTruthy();
      expect(screen.getByText(subtitle)).toBeTruthy();
      expect(screen.getByRole('heading', { name: duration })).toBeTruthy();
      expect(screen.getByRole('heading', { name: '2' })).toBeTruthy();
    },
  );

  it.each([
    [0, '0 employés'],
    [1, '1 employé'],
    [2, '2 employés'],
  ])(
    'uses the member total rather than the avatar preview (%i members)',
    (membersCount, subtitle) => {
      renderLocalized(
        <TeamCard
          {...makeTeam()}
          membersCount={membersCount}
          members={[]}
          manager={null}
        />,
      );

      expect(screen.getByText(subtitle)).toBeTruthy();
      expect(screen.queryByText('Alice Martin')).toBeNull();
      expect(screen.queryByText('Operations')).toBeNull();
    },
  );

  it('explains the overflow count and identifies members through their tooltip', async () => {
    const user = userEvent.setup();
    renderLocalized(<TeamCard {...makeTeam()} />, 'en');

    await user.hover(screen.getByText('+5'));
    expect((await screen.findByRole('tooltip')).textContent).toBe(
      '5 more members',
    );
    await user.unhover(screen.getByText('+5'));
    await user.hover(screen.getByText('BD'));
    expect(await screen.findByText('Bob Dupont')).toBeTruthy();
  });

  it('omits the overflow avatar when every member is already visible', () => {
    renderLocalized(<TeamCard {...makeTeam()} membersCount={1} />);

    expect(screen.queryByText(/^\+\d+$/)).toBeNull();
  });
});
