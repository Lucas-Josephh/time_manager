import { isUUID } from 'class-validator';
import { buildDemoScenario } from '../prisma/demo/scenario';

const referenceDate = new Date('2026-04-04T10:00:00Z');

describe('demo seed scenario', () => {
  const scenario = buildDemoScenario(referenceDate);

  it('keeps office hours in Paris local time across the switch to summer time', () => {
    const gabrielSessions = scenario.sessions.filter(
      ({ userId }) => userId === 'demo-aster-gabriel',
    );
    const startOn = (date: string) =>
      gabrielSessions
        .find(({ startedAt }) => startedAt.toISOString().startsWith(date))
        ?.startedAt.toISOString();

    expect(startOn('2026-03-27')).toBe('2026-03-27T08:00:00.000Z');
    expect(startOn('2026-03-30')).toBe('2026-03-30T07:00:00.000Z');
  });

  it('keeps historical sessions tied to the schedule effective at the time', () => {
    const camilleId = 'demo-aster-camille';
    const assignments = scenario.assignments.filter(
      ({ userId }) => userId === camilleId,
    );
    const sessions = scenario.sessions.filter(
      ({ userId }) => userId === camilleId,
    );

    expect(assignments).toHaveLength(2);
    expect(
      new Set(sessions.map(({ workScheduleId }) => workScheduleId)),
    ).toEqual(new Set(assignments.map(({ workScheduleId }) => workScheduleId)));
    for (const session of sessions) {
      const current = assignments.findLast(
        ({ effectiveFrom }) => effectiveFrom <= session.startedAt,
      );
      expect(session.workScheduleId).toBe(current?.workScheduleId);
    }
  });

  it('provides one open, API-addressable and reproducible session', () => {
    const openSessions = scenario.sessions.filter(
      ({ endedAt }) => endedAt === null,
    );

    expect(openSessions).toHaveLength(1);
    expect(openSessions[0].userId).toBe('demo-aster-lina');
    expect(isUUID(openSessions[0].id, '5')).toBe(true);
    expect(buildDemoScenario(referenceDate)).toEqual(scenario);
  });
});
