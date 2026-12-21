import { Divider } from 'antd';
import { Card } from '@/components/card/card';
import type { Person } from './TeamsView';
import { useTranslations } from 'next-intl';

type TeamCardProps = {
  name: string;
  membersCount: number;
  manager: Person | null;
};

export default function TeamCard({
  name,
  membersCount,
  manager,
}: TeamCardProps) {
  const t = useTranslations('TeamsPage');

  return (
    <Card title={name} subtitle={t('teamCard.subtitle', { membersCount })}>
      {manager && (
        <p>
          {t('createTeam.managerLabel')}{' '}
          <b>
            {manager.firstname} {manager.lastname}
          </b>
        </p>
      )}
      <Divider />
      <div className="team-card_statistics">
        <div>
          <p>{t('workingNow')}</p>
          <h4>workingNowCount</h4>
        </div>
        <div>
          <p>{t('teamCard.hoursThisWeek')}</p>
          <h4>workedMinutesThisWeek</h4>
        </div>
      </div>
      <Divider />
      <div className="team-card_members">
        <p>Avatars</p>
      </div>
    </Card>
  );
}
