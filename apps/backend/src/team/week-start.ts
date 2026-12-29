export const STATISTICS_TIMEZONE = 'Europe/Paris';

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: STATISTICS_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/** Read the local wall-clock time of an instant as if it were UTC. */
function toLocalTime(instant: Date): Date {
  const parts = Object.fromEntries(
    formatter.formatToParts(instant).map(({ type, value }) => [type, +value]),
  );
  return new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    ),
  );
}

/** Return the instant of the latest Monday at midnight, Paris time. */
export function getWeekStart(now: Date): Date {
  const monday = toLocalTime(now);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  monday.setUTCHours(0, 0, 0, 0);

  // Use Monday's own offset: it differs from today's after a clock change.
  const offset = toLocalTime(monday).getTime() - monday.getTime();
  return new Date(monday.getTime() - offset);
}
