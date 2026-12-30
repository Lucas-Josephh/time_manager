/** Monday, at local midnight, of the week of `day`. */
export const mondayOf = (day: Date) => {
  const monday = new Date(day);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((day.getDay() + 6) % 7));
  return monday;
};

export const addDays = (day: Date, days: number) => {
  const result = new Date(day);
  result.setDate(day.getDate() + days);
  return result;
};

/** The date `weeks` weeks from `base` (negative: in the past). */
export const shiftWeeks = (weeks: number, base: Date = new Date()) =>
  addDays(base, weeks * 7);

/** The local calendar date, as the API expects it: YYYY-MM-DD. */
export const toIsoDate = (day: Date) => day.toLocaleDateString('sv-SE');

/** Monday of last week and Sunday of this week, as API dates. */
export function lastTwoWeeks(today: Date) {
  const monday = mondayOf(today);
  return {
    from: toIsoDate(addDays(monday, -7)),
    to: toIsoDate(addDays(monday, 6)),
  };
}

/** Monday to Sunday of the week of `weekOf`: "28 déc. – 3 janv. 2027". */
export function formatWeek(weekOf: Date, locale: string) {
  const monday = mondayOf(weekOf);
  const short = { day: 'numeric', month: 'short' } as const;
  const from = monday.toLocaleDateString(locale, short);
  const to = addDays(monday, 6).toLocaleDateString(locale, {
    ...short,
    year: 'numeric',
  });
  return `${from} – ${to}`;
}

/** Labels of an API date: "Mar" and "29 déc.". */
export function formatDay(isoDate: string, locale: string) {
  const day = new Date(`${isoDate}T00:00:00`);
  const name = day.toLocaleDateString(locale, { weekday: 'long' });
  return {
    // First three letters, capitalised: "lundi" gives "Lun".
    weekday: name.charAt(0).toUpperCase() + name.slice(1, 3),
    date: day.toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
  };
}

/** Day of an instant: "lundi 28 décembre". */
export const formatLongDay = (time: string, locale: string) =>
  new Date(time).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

/** Day of a past instant: "Aujourd’hui", "Hier", else "Lundi 5 oct.". */
export function formatRecentDay(time: string, now: Date, locale: string) {
  const day = new Date(time);
  const isDay = (other: Date) => toIsoDate(day) === toIsoDate(other);
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  let label = day.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
  if (isDay(now)) label = relative.format(0, 'day');
  if (isDay(addDays(now, -1))) label = relative.format(-1, 'day');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export const formatTime = (time: string | Date, locale: string) =>
  new Date(time).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

/** Full date, capitalised: "Mardi 29 décembre 2026". */
export function formatFullDate(day: Date, locale: string) {
  const label = day.toLocaleDateString(locale, { dateStyle: 'full' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Hours and two-digit minutes of a duration. */
export const splitMinutes = (total: number) => ({
  hours: String(Math.floor(total / 60)),
  minutes: String(total % 60).padStart(2, '0'),
});
