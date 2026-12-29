import { getWeekStart } from './week-start';

describe('getWeekStart', () => {
  it.each([
    ['midweek in winter', '2026-12-23T10:00:00Z', '2026-12-20T23:00:00Z'],
    ['midweek in summer', '2026-07-15T10:00:00Z', '2026-07-12T22:00:00Z'],
    ['exactly Monday midnight', '2026-12-20T23:00:00Z', '2026-12-20T23:00:00Z'],
    ['just before Monday', '2026-12-20T22:59:59.999Z', '2026-12-13T23:00:00Z'],
    ['after the spring change', '2026-03-29T12:00:00Z', '2026-03-22T23:00:00Z'],
    ['after the autumn change', '2026-10-25T12:00:00Z', '2026-10-18T22:00:00Z'],
    ['across a year change', '2027-01-01T12:00:00Z', '2026-12-27T23:00:00Z'],
  ])('returns Monday midnight in Paris: %s', (_case, now, expected) => {
    expect(getWeekStart(new Date(now))).toEqual(new Date(expected));
  });
});
