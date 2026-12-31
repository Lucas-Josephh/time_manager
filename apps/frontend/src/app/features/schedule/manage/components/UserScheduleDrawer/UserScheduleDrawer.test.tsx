// @vitest-environment jsdom

import { App } from 'antd';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scheduleApi, type Schedule, type UserSummary } from '@/lib/api';
import { renderLocalized } from '@/test/utils';
import { UserScheduleDrawer } from './UserScheduleDrawer';

const user = {
  id: 'hugo',
  firstname: 'Hugo',
  lastname: 'Bernard',
} as UserSummary;
const schedule = (id: string, name: string) =>
  ({
    id,
    name,
    timezone: 'Europe/Paris',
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
const current = schedule('current', 'Bureau');
const onSaved = vi.fn();
beforeEach(() => onSaved.mockReset());

const renderDrawer = () =>
  renderLocalized(
    <App>
      <UserScheduleDrawer
        user={user}
        schedule={current}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    </App>,
  );

describe('UserScheduleDrawer', () => {
  it('saves a version for this employee only', async () => {
    const update = vi
      .spyOn(scheduleApi, 'update')
      .mockResolvedValue(schedule('own', 'Bureau – Hugo Bernard'));
    const assign = vi.spyOn(scheduleApi, 'assign').mockResolvedValue([]);
    renderDrawer();
    await userEvent.click(
      screen.getByRole('button', { name: 'Enregistrer et affecter' }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(update).toHaveBeenCalledWith(
      'current',
      expect.objectContaining({ name: 'Bureau – Hugo Bernard' }),
    );
    expect(assign).toHaveBeenCalledWith(
      'own',
      expect.objectContaining({ userIds: ['hugo'] }),
    );
  });
});
