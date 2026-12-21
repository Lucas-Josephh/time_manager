import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from 'better-auth/crypto';
import { config } from 'dotenv';
import { PASSWORD_REQUIREMENTS_REGEX } from '../src/common/validation/password.decorator';
import { PrismaClient } from '../src/generated/prisma/client';
import { buildCredential } from './demo/factories';
import { buildDemoScenario } from './demo/scenario';

config({ path: resolve(__dirname, '../../../.env'), quiet: true });

async function main() {
  const { DEMO_DATABASE_URL, DEMO_PASSWORD } = process.env;
  if (!DEMO_DATABASE_URL)
    throw new Error(
      'DEMO_DATABASE_URL doit désigner la base PostgreSQL de démonstration.',
    );
  if (!DEMO_PASSWORD || !PASSWORD_REQUIREMENTS_REGEX.test(DEMO_PASSWORD))
    throw new Error(
      'DEMO_PASSWORD doit respecter les règles de mot de passe de Time Manager.',
    );

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: DEMO_DATABASE_URL }),
  });

  try {
    const {
      company,
      departments,
      teams,
      users,
      schedules,
      assignments,
      sessions,
    } = buildDemoScenario(new Date());
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const created = await prisma.$transaction(async (tx) => {
      // The company ID also makes concurrent installations wait for the first transaction.
      const root = await tx.organization.createMany({
        data: company,
        skipDuplicates: true,
      });
      if (root.count === 0) return false;

      // Memberships depend on teams and departments, whose managers are users.
      await tx.organization.createMany({
        data: departments.map((department) => ({
          ...department,
          managerId: null,
        })),
      });
      await tx.team.createMany({
        data: teams.map((team) => ({ ...team, managerId: null })),
      });
      await tx.user.createMany({ data: users });
      await tx.account.createMany({
        data: users.map(({ id }) => buildCredential(id, passwordHash)),
      });

      for (const { id, managerId } of departments)
        await tx.organization.update({ where: { id }, data: { managerId } });

      for (const { id, managerId } of teams) {
        if (managerId)
          await tx.team.update({ where: { id }, data: { managerId } });
      }

      for (const data of schedules) await tx.workSchedule.create({ data });

      await tx.userWorkScheduleAssignment.createMany({ data: assignments });
      await tx.workSession.createMany({ data: sessions });
      return true;
    });

    console.log(
      created
        ? `${company.name} installé : ${users.length} comptes, ${teams.length} équipes, ${schedules.length} horaires et ${sessions.length} pointages.`
        : `${company.name} est déjà installé. Les données existantes sont conservées.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
