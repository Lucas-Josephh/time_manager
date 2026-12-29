import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { getWeekStart } from '../week-start';

const MINUTE_IN_MS = 60_000;

export type TeamStatistics = {
  workingNowCount: number;
  workedMinutesThisWeek: number;
};

@Injectable()
export class TeamStatisticsService {
  /**
   * Compute the statistics of each given team from its current members' sessions.
   * Sessions started before this week only count from Monday, and open sessions
   * count until now.
   *
   * @param tx
   * @param teamIds
   * @param now
   */
  async getByTeam(
    tx: Prisma.TransactionClient,
    teamIds: string[],
    now: Date,
  ): Promise<Map<string, TeamStatistics>> {
    const totals = new Map(
      teamIds.map((id) => [id, { workingNowCount: 0, workedMs: 0 }]),
    );
    const weekStart = getWeekStart(now);
    const sessions = teamIds.length
      ? await tx.workSession.findMany({
          where: {
            cancelledAt: null,
            user: { teamId: { in: teamIds } },
            OR: [{ endedAt: null }, { endedAt: { gt: weekStart } }],
          },
          select: {
            startedAt: true,
            endedAt: true,
            user: { select: { teamId: true } },
          },
        })
      : [];

    for (const { startedAt, endedAt, user } of sessions) {
      const total = user.teamId && totals.get(user.teamId);
      if (!total) continue;
      if (!endedAt) total.workingNowCount += 1;
      const start = Math.max(startedAt.getTime(), weekStart.getTime());
      total.workedMs += Math.max(0, (endedAt ?? now).getTime() - start);
    }

    return new Map(
      [...totals].map(([id, { workingNowCount, workedMs }]) => [
        id,
        {
          workingNowCount,
          workedMinutesThisWeek: Math.floor(workedMs / MINUTE_IN_MS),
        },
      ]),
    );
  }

  /**
   * Count the members currently working across all teams in the given scope.
   *
   * @param tx
   * @param scope
   */
  countWorkingNow(
    tx: Prisma.TransactionClient,
    scope: Prisma.TeamWhereInput,
  ): Promise<number> {
    return tx.workSession.count({
      where: {
        endedAt: null,
        cancelledAt: null,
        user: { teamId: { not: null }, team: scope },
      },
    });
  }
}
