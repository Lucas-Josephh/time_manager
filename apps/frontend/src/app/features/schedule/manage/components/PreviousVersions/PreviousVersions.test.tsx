// @vitest-environment jsdom

import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { scheduleApi, type Schedule } from '@/lib/api';
import { renderLocalized } from '@/test/utils';
import { PreviousVersions } from './PreviousVersions';

const version = (id: string, sourceWorkScheduleId: string | null) =>
  ({
    id,
    name: `Bureau ${id}`,
    createdAt: '2026-11-08T12:00:00Z',
    archivedAt: null,
    sourceWorkScheduleId,
    weeklySchedule: {
      MONDAY: [{ type: 'WORK', startTime: '09:00', endTime: '17:00' }],
      TUESDAY: [],
      WEDNESDAY: [],
      THURSDAY: [],
      FRIDAY: [],
      SATURDAY: [],
      SUNDAY: [],
    },
  }) as unknown as Schedule;

describe('PreviousVersions', () => {
  it('goes back up to the first version, latest first', async () => {
    vi.spyOn(scheduleApi, 'get').mockImplementation(async (id) =>
      id === 'v2' ? version('v2', 'v1') : version('v1', null),
    );
    renderLocalized(<PreviousVersions sourceId="v2" />);

    const links = await screen.findAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/schedules/v2',
      '/schedules/v1',
    ]);
    expect(screen.getAllByText(/8 h 00 \/ semaine$/)).toHaveLength(2);
  });

  it('says when it is the first version, without asking the API', () => {
    const get = vi.spyOn(scheduleApi, 'get');
    renderLocalized(<PreviousVersions sourceId={null} />);

    expect(screen.getByText('Aucune version précédente.')).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
  });

  it('reports a failure', async () => {
    vi.spyOn(scheduleApi, 'get').mockRejectedValue(new Error('offline'));
    renderLocalized(<PreviousVersions sourceId="v1" />);

    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
