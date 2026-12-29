const dayFormats = new Map<string, Intl.DateTimeFormat>();
const offsetFormats = new Map<string, Intl.DateTimeFormat>();

function format(cache: Map<string, Intl.DateTimeFormat>, timeZone: string) {
  let formatter = cache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      'en-CA',
      cache === offsetFormats
        ? { timeZone, timeZoneName: 'longOffset' }
        : { timeZone },
    );
    cache.set(timeZone, formatter);
  }
  return formatter;
}

/** Calendar day (YYYY-MM-DD) of an instant in a time zone. */
export function calendarDay(date: Date, timeZone: string): string {
  return format(dayFormats, timeZone).format(date);
}

/** Offset from UTC in minutes of a time zone at an instant. */
function offsetMinutes(date: Date, timeZone: string): number {
  const name = format(offsetFormats, timeZone)
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = /GMT(?:([+-])(\d{2}):(\d{2}))?/.exec(name ?? '');
  if (!match?.[1]) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
}

/** Midnight (00:00) of the calendar day of an instant, in a time zone. */
export function startOfDay(date: Date, timeZone: string): Date {
  const midnightUtc = Date.parse(`${calendarDay(date, timeZone)}T00:00:00Z`);
  const guess =
    midnightUtc - offsetMinutes(new Date(midnightUtc), timeZone) * 60_000;
  // The offset can differ at midnight itself on a daylight-saving change day.
  return new Date(
    midnightUtc - offsetMinutes(new Date(guess), timeZone) * 60_000,
  );
}

export function isSameDay(first: Date, second: Date, timeZone: string) {
  return calendarDay(first, timeZone) === calendarDay(second, timeZone);
}
