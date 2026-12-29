const offsetFormats = new Map<string, Intl.DateTimeFormat>();

/** Offset from UTC in milliseconds of a time zone at an instant. */
function offsetAt(instant: number, timeZone: string): number {
  let format = offsetFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en', {
      timeZone,
      timeZoneName: 'longOffset',
    });
    offsetFormats.set(timeZone, format);
  }
  const name = format
    .formatToParts(instant)
    .find(({ type }) => type === 'timeZoneName')?.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '');
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return (match[1] === '-' ? -minutes : minutes) * 60_000;
}

/** Instant of a local date (YYYY-MM-DD) and time (H:mm or HH:mm) in a time zone. */
export function toInstant(date: string, time: string, timeZone: string): Date {
  const local = Date.parse(`${date}T${time.padStart(5, '0')}:00Z`);
  const guess = local - offsetAt(local, timeZone);
  // The offset can differ around a daylight-saving change.
  return new Date(local - offsetAt(guess, timeZone));
}

/** The calendar date (YYYY-MM-DD) of an instant in a time zone. */
export const toLocalDate = (instant: Date, timeZone: string) =>
  instant.toLocaleDateString('sv-SE', { timeZone });

/** The calendar date `days` days after a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
