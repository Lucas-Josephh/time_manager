import { createHash } from 'node:crypto';
import { startOfDay } from '../../src/clock/work-day';
import { SCHEDULE_DAYS } from '../../src/schedule/schedule-week';
import { buildDemoCompany } from './company';
import {
  buildScheduleAssignment,
  buildWorkSchedule,
  buildWorkSession,
} from './factories';

const timezone = 'Europe/Paris';
const parisCalendar = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone });
const parisOffset = new Intl.DateTimeFormat('en', {
  timeZone: timezone,
  timeZoneName: 'longOffset',
});

function calendarDate(date: Date, daysLater = 0) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + daysLater);
  return result;
}

function parisInstant(date: Date, time: string) {
  const localTime = `${date.toISOString().slice(0, 10)}T${time}:00`;
  // All demo times are outside the hours that repeat or disappear on DST changes.
  const offset = parisOffset
    .formatToParts(new Date(`${localTime}Z`))
    .find(({ type }) => type === 'timeZoneName')!
    .value.slice(3);
  return new Date(`${localTime}${offset}`);
}

function sessionId(key: string) {
  // UUID v5 keeps seeded sessions addressable through the clock API.
  const namespace = Buffer.from('4d1f6b3ee6054bef8426ae767903b815', 'hex');
  const bytes = createHash('sha1')
    .update(namespace)
    .update(key)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const officeHours = [
  { startTime: '09:00', endTime: '12:30' },
  { startTime: '13:30', endTime: '17:00' },
];
const earlyHours = [
  { startTime: '08:00', endTime: '12:00' },
  { startTime: '13:00', endTime: '16:00' },
];

export function buildDemoScenario(now: Date) {
  const today = new Date(`${parisCalendar.format(now)}T00:00:00Z`);
  const daysSinceMonday = (today.getUTCDay() + 6) % 7;
  const firstMonday = calendarDate(today, -daysSinceMonday - 28);
  const startedOn = parisInstant(firstMonday, '00:00');
  const changeOn = parisInstant(calendarDate(firstMonday, 14), '00:00');
  const nextMonday = parisInstant(
    calendarDate(today, 7 - daysSinceMonday),
    '00:00',
  );
  const { company, departments, teams, users } = buildDemoCompany(startedOn);

  const scheduleFields = {
    createdByUserId: 'demo-aster-admin',
    createdAt: startedOn,
    timezone,
  };
  const fullTime = buildWorkSchedule(
    {
      ...scheduleFields,
      id: 'demo-aster-full-time',
      name: 'Aster · Bureau 35 h',
    },
    {
      MONDAY: officeHours,
      TUESDAY: officeHours,
      WEDNESDAY: officeHours,
      THURSDAY: officeHours,
      FRIDAY: officeHours,
    },
  );
  const partTime = buildWorkSchedule(
    {
      ...scheduleFields,
      id: 'demo-aster-part-time',
      name: 'Aster · Temps partiel 28 h',
      sourceWorkScheduleId: fullTime.id,
      createdAt: changeOn,
    },
    {
      MONDAY: officeHours,
      TUESDAY: officeHours,
      WEDNESDAY: officeHours,
      THURSDAY: officeHours,
    },
  );
  const earlyShift = buildWorkSchedule(
    {
      ...scheduleFields,
      id: 'demo-aster-early-shift',
      name: 'Aster · Équipe du matin 35 h',
    },
    {
      MONDAY: earlyHours,
      TUESDAY: earlyHours,
      WEDNESDAY: earlyHours,
      THURSDAY: earlyHours,
      FRIDAY: earlyHours,
    },
  );

  const assignments: ReturnType<typeof buildScheduleAssignment>[] = [];
  const sessions: ReturnType<typeof buildWorkSession>[] = [];

  for (const user of users) {
    // Samir has no schedule and Lucie is a new arrival awaiting her first assignment.
    if (user.id === 'demo-aster-samir' || user.id === 'demo-aster-lucie')
      continue;

    const initialSchedule =
      user.organizationId === 'demo-aster-operations' ? earlyShift : fullTime;
    assignments.push(
      buildScheduleAssignment(user.id, initialSchedule.id, startedOn),
    );
    if (user.id === 'demo-aster-camille')
      assignments.push(buildScheduleAssignment(user.id, partTime.id, changeOn));
    if (user.id === 'demo-aster-zoe')
      assignments.push(
        buildScheduleAssignment(user.id, fullTime.id, nextMonday),
      );

    for (let day = 0; day < 28 + daysSinceMonday; day += 1) {
      const date = calendarDate(firstMonday, day);
      if (user.id === 'demo-aster-hugo' && day === 9) continue;

      const schedule =
        user.id === 'demo-aster-camille' && day >= 14
          ? partTime
          : initialSchedule;
      const weekday = SCHEDULE_DAYS[day % 7];
      const slots = schedule.days.create.find(
        (entry) => entry.dayOfWeek === weekday,
      )!.timeSlots.create;
      for (const [index, slot] of slots.entries()) {
        const lateArrival =
          user.id === 'demo-aster-gabriel' && day === 8 && index === 0;
        const overtime =
          user.id === 'demo-aster-emma' && day === 16 && index === 1;
        sessions.push(
          buildWorkSession({
            id: sessionId(
              `${user.id}-${date.toISOString().slice(0, 10)}-${index + 1}`,
            ),
            userId: user.id,
            workScheduleId: schedule.id,
            startedAt: parisInstant(
              date,
              lateArrival ? '09:25' : slot.startTime,
            ),
            endedAt: parisInstant(date, overtime ? '18:15' : slot.endTime),
          }),
        );
      }
    }
  }

  sessions.push(
    buildWorkSession({
      id: sessionId('demo-aster-lina-open'),
      userId: 'demo-aster-lina',
      workScheduleId: earlyShift.id,
      startedAt: new Date(now.getTime() - 45 * 60_000),
    }),
  );

  // Sessions were created in chronological order for each person and day.
  const workedToday = new Map<string, number>();
  for (const session of sessions) {
    const day = `${session.userId}|${parisCalendar.format(session.startedAt)}`;
    const end = session.endedAt ?? session.startedAt;
    const worked =
      (workedToday.get(day) ?? 0) + end.getTime() - session.startedAt.getTime();
    workedToday.set(day, worked);
    session.globalInDay = new Date(
      startOfDay(session.startedAt, timezone).getTime() + worked,
    );
  }

  return {
    company,
    departments,
    teams,
    users,
    schedules: [fullTime, partTime, earlyShift],
    assignments,
    sessions,
  };
}
