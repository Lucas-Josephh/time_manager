// @vitest-environment jsdom

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderLocalized } from '@/test/utils';
import TeamsStatistics from './TeamsStatistics';

const statistics = {
  teamCount: 12,
  employeesCount: 30,
  departmentCount: 7,
  workingNowCount: 5,
  membersCount: 40,
  isAdmin: true,
};

describe('TeamsStatistics', () => {
  it.each([
    ['fr', true, /13\s?% de l’entreprise/],
    ['en', true, '13% of the company'],
    ['fr', false, /13\s?% des membres de vos équipes/],
    ['en', false, '13% of your teams’ members'],
  ] as const)(
    'uses the API denominator and localized scope (%s, admin=%s)',
    (locale, isAdmin, percentage) => {
      renderLocalized(
        <TeamsStatistics {...statistics} isAdmin={isAdmin} />,
        locale,
      );

      expect(screen.getByText(percentage)).toBeTruthy();
      for (const count of [12, 30, 5])
        expect(screen.getByText(String(count))).toBeTruthy();
    },
  );

  it('shows zero percent instead of an invalid ratio when there are no users', () => {
    renderLocalized(
      <TeamsStatistics {...statistics} membersCount={0} workingNowCount={0} />,
      'en',
    );

    expect(screen.getByText('0% of the company')).toBeTruthy();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it.each([
    [0, 'Across 0 departments'],
    [1, 'Across 1 department'],
    [2, 'Across 2 departments'],
  ])('pluralizes a department count of %i', (departmentCount, label) => {
    renderLocalized(
      <TeamsStatistics {...statistics} departmentCount={departmentCount} />,
      'en',
    );

    expect(screen.getByText(label)).toBeTruthy();
  });
});
