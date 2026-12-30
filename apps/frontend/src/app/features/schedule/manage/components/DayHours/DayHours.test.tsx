// @vitest-environment jsdom

import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScheduleDay } from '@/lib/api';
import { renderLocalized } from '@/test/utils';
import { DayHours } from './DayHours';

const onChange = vi.fn<(day: ScheduleDay) => void>();
beforeEach(() => onChange.mockReset());

function Harness({ errorAt }: { errorAt?: number }) {
  const [day, setDay] = useState<ScheduleDay>([
    { type: 'WORK', startTime: '08:00', endTime: '10:00' },
  ]);
  return (
    <DayHours
      label="lundi"
      day={day}
      hasError={(index) => index === errorAt}
      onChange={(value) => {
        onChange(value);
        setDay(value);
      }}
    />
  );
}

async function addPeriods(count: number) {
  const user = userEvent.setup();
  const add = screen.getByRole('button', {
    name: 'Ajouter une période, lundi',
  });
  for (let index = 0; index < count; index++) await user.click(add);
  return user;
}

describe('DayHours', () => {
  it('adds as many periods as wanted, one after the other', async () => {
    renderLocalized(<Harness />);
    await addPeriods(6);

    const day = onChange.mock.lastCall![0];
    expect(day.map(({ type }) => type)).toEqual([
      'WORK',
      'LUNCH',
      'WORK',
      'BREAK',
      'WORK',
      'BREAK',
      'WORK',
    ]);
    expect(day.at(-1)).toMatchObject({ startTime: '15:00', endTime: '16:00' });
  });

  it('changes the category and times of one period only', async () => {
    renderLocalized(<Harness />);
    const user = await addPeriods(1);
    await user.selectOptions(
      screen.getByLabelText('lundi, période 2, Catégorie'),
      'Pause',
    );
    fireEvent.change(screen.getByLabelText('lundi, période 2, Fin'), {
      target: { value: '10:15' },
    });

    expect(onChange).toHaveBeenLastCalledWith([
      { type: 'WORK', startTime: '08:00', endTime: '10:00' },
      { type: 'BREAK', startTime: '10:00', endTime: '10:15' },
    ]);
    const pictograms = screen.getAllByRole('img');
    expect(pictograms.map((icon) => icon.title)).toEqual(['Travail', 'Pause']);
  });

  it('offers a single lunch', async () => {
    renderLocalized(<Harness />);
    await addPeriods(1);

    const lunches = screen.getAllByRole<HTMLOptionElement>('option', {
      name: 'Pause repas',
    });
    expect(lunches.map(({ disabled }) => disabled)).toEqual([true, false]);
  });

  it('removes a period, but not the only one left', async () => {
    renderLocalized(<Harness />);
    const user = await addPeriods(1);
    await user.click(
      screen.getByRole('button', {
        name: 'Supprimer la période, lundi, période 1',
      }),
    );

    expect(onChange.mock.lastCall![0]).toEqual([
      { type: 'LUNCH', startTime: '10:00', endTime: '11:00' },
    ]);
    expect(screen.queryByRole('button', { name: /^Supprimer/ })).toBeNull();
  });

  it('highlights the refused period', async () => {
    renderLocalized(<Harness errorAt={1} />);
    await addPeriods(1);

    const [first, second] = screen.getAllByRole('group');
    expect(first.className).not.toContain('--error');
    expect(second.className).toContain('--error');
  });
});
