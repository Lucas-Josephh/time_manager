import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ScheduleAssignment } from '@/lib/api';
import { plannedMinutes, toWeek } from '@/lib/schedule';
import { splitMinutes } from '@/lib/timesheet';
import { WeekGrid } from '../WeekGrid/WeekGrid';
import './AssignmentCard.scss';

/** One schedule the user had, has or will have, with its week on demand. */
export function AssignmentCard({
  assignment,
  status,
  endsAt,
}: {
  assignment: ScheduleAssignment;
  status: 'current' | 'upcoming' | 'past';
  /** Start of the next assignment, which ends this one. */
  endsAt?: string;
}) {
  const t = useTranslations('SchedulePage');
  const common = useTranslations('Common');
  const locale = useLocale();
  const weekId = useId();
  const [expanded, setExpanded] = useState(status === 'current');

  const schedule = assignment.workSchedule;
  const week = toWeek(schedule.weeklySchedule);
  const formatDate = (time: number) =>
    new Date(time).toLocaleDateString(locale, { dateStyle: 'long' });
  const from = formatDate(Date.parse(assignment.effectiveFrom));
  // The next assignment starts at `endsAt`: this one's last day is just before.
  const to = endsAt && formatDate(Date.parse(endsAt) - 1);

  let dates: string;
  if (status === 'current') {
    dates = to ? t('mine.sinceUntil', { from, to }) : t('mine.since', { from });
  } else {
    dates = to ? t('mine.range', { from, to }) : t('mine.from', { from });
  }

  return (
    <article className={`card assignment-card assignment-card--${status}`}>
      <header className="assignment-card__head">
        <div className="assignment-card__info">
          <h3 className="assignment-card__name">{schedule.name}</h3>
          <p className="assignment-card__dates">{dates}</p>
        </div>
        <div className="assignment-card__meta">
          <span className="assignment-card__total">
            {t('mine.perWeek', {
              duration: common('duration', splitMinutes(plannedMinutes(week))),
            })}
          </span>
          <span className="assignment-card__timezone">
            {t('detail.timezone', { timezone: schedule.timezone })}
          </span>
        </div>
        <button
          type="button"
          className="assignment-card__toggle"
          aria-expanded={expanded}
          aria-controls={weekId}
          onClick={() => setExpanded((value) => !value)}
        >
          {t(expanded ? 'mine.hideWeek' : 'mine.showWeek')}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </header>
      {expanded && (
        <div id={weekId} className="assignment-card__week">
          <WeekGrid week={week} />
        </div>
      )}
    </article>
  );
}
