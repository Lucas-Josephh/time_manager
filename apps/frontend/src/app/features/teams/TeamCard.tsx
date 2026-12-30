import { Avatar, Divider, Tooltip } from 'antd';
import { Card } from '@/components/card/Card';
import type { Person } from './TeamsView';
import { useTranslations } from 'next-intl';
import { splitMinutes } from '@/lib/timesheet';

const avatarBackgrounds = [
  'var(--color-warning)',
  'var(--color-success)',
  'var(--color-info)',
  'var(--color-ink-soft)',
  'var(--color-navy)',
  'var(--color-primary)',
];

type TeamCardProps = {
  name: string;
  organizationName?: string;
  membersCount: number;
  members: Person[];
  manager: Person | null;
  workingNowCount: number;
  workedMinutesThisWeek: number;
};

export default function TeamCard({
  name,
  organizationName,
  membersCount,
  members,
  manager,
  workingNowCount,
  workedMinutesThisWeek,
}: TeamCardProps) {
  const t = useTranslations('TeamsPage');
  const common = useTranslations('Common');

  return (
    <Card
      title={name}
      subtitle={
        organizationName
          ? t('teamCard.subtitleWithOrganization', {
              membersCount,
              organizationName,
            })
          : t('teamCard.subtitle', { membersCount })
      }
    >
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
          <h4>{workingNowCount}</h4>
        </div>
        <div>
          <p>{t('teamCard.hoursThisWeek')}</p>
          <h4>{common('duration', splitMinutes(workedMinutesThisWeek))}</h4>
        </div>
      </div>
      <Divider />
      <div className="team-card_members">
        <Avatar.Group size={32}>
          {members.map((member, index) => (
            <Tooltip
              key={member.id}
              title={`${member.firstname} ${member.lastname}`}
            >
              <Avatar
                src={member.image || undefined}
                alt={`${member.firstname} ${member.lastname}`}
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--color-card-background)',
                  backgroundColor:
                    avatarBackgrounds[index % avatarBackgrounds.length],
                }}
              >
                {`${member.firstname.charAt(0)}${member.lastname.charAt(0)}`.toUpperCase()}
              </Avatar>
            </Tooltip>
          ))}
          {membersCount > members.length && (
            <Tooltip
              title={t('teamCard.moreMembers', {
                count: membersCount - members.length,
              })}
            >
              <Avatar
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--color-ink-soft)',
                  backgroundColor: 'var(--color-background)',
                }}
              >
                +{membersCount - members.length}
              </Avatar>
            </Tooltip>
          )}
        </Avatar.Group>
      </div>
    </Card>
  );
}
