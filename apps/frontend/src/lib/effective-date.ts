import { mondayOf, shiftWeeks, toIsoDate } from '@/lib/timesheet';

/** When an assignment starts: at midnight of `date`, or now when it is null. */
export type EffectiveDate = { date: string | null; confirmed?: boolean };

/** Next Monday, so that the change lines up with a whole week. */
export const nextMonday = (): EffectiveDate => ({
  date: toIsoDate(shiftWeeks(1, mondayOf(new Date()))),
});

export const toAssignInput = ({ date, confirmed }: EffectiveDate) => ({
  effectiveFrom: date ? new Date(`${date}T00:00`).toISOString() : undefined,
  confirmRetroactive: confirmed,
});

/** Starting today at midnight is already in the past. */
export const isRetroactive = ({ date }: EffectiveDate) =>
  Boolean(date) && date! <= toIsoDate(new Date());

/** A past date has to be confirmed, which only administrators can do. */
export const isReady = (start: EffectiveDate) =>
  start.date !== '' && (!isRetroactive(start) || Boolean(start.confirmed));
