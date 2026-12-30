'use client';

import { Card } from '@/components/card/Card';
import { Clock, Target, TrendingUp } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

type TeamsStatisticsProps = {
  teamCount: number;
  employeesCount: number;
  departmentCount: number;
  workingNowCount: number;
  membersCount: number;
  isAdmin: boolean;
};

export default function TeamsStatistics({
  teamCount,
  employeesCount,
  departmentCount,
  workingNowCount,
  membersCount,
  isAdmin,
}: TeamsStatisticsProps) {
  const t = useTranslations('TeamsPage');
  const navigation = useTranslations('Navigation');
  const format = useFormatter();
  const workingNowRatio = membersCount > 0 ? workingNowCount / membersCount : 0;

  return (
    <div className="teams-view_statistics">
      <Card
        type="statistics"
        subtitle={navigation('teams')}
        icon={Target}
        iconColor="var(--color-primary)"
        footer={t('acrossDepartments', { count: departmentCount })}
      >
        {teamCount}
      </Card>
      <Card
        type="statistics"
        subtitle={navigation('employees')}
        icon={Clock}
        iconColor="var(--color-ink-soft)"
        footer={t('activeContracts')}
      >
        {employeesCount}
      </Card>
      <Card
        type="statistics"
        subtitle={t('workingNow')}
        icon={TrendingUp}
        iconColor="var(--color-success)"
        footer={t(isAdmin ? 'companyPercentage' : 'teamsPercentage', {
          percentage: format.number(workingNowRatio, {
            style: 'percent',
            maximumFractionDigits: 0,
          }),
        })}
      >
        {workingNowCount}
      </Card>
    </div>
  );
}
