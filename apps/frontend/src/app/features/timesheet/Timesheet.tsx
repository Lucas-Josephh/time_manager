'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from '@/components/card/Card';
import { useEffect, useState } from 'react';
import {
  clockApi,
  DailyEntriesApi,
  UserApi,
  type ClockSession,
  type DailyEntry,
} from '@/lib/api';
import {
  buildWeek,
  formatWeek,
  shiftWeeks,
  weekRange,
  type TimesheetRow,
} from '@/lib/timesheet';
import { authClient } from '@/lib/auth-client';
import './Timesheet.scss';

type Status = NonNullable<TimesheetRow['status']>;

const STATUS_LABELS: Record<Status, string> = {
  completed: 'Completed',
  approved: 'Approved',
  missing: 'Missing entry',
  pending: 'Pending correction',
};

const COLUMNS = [
  'Date',
  'Clock in',
  'Lunch start',
  'Lunch end',
  'Clock out',
  'Worked',
  'Status',
];

function DailyEntries({ rows }: { rows: TimesheetRow[] }) {
  return (
    <Card
      className="timesheet-entries"
      title="Daily entries"
      subtitle="Click a day to review the full breakdown or request a correction."
      type="table"
    >
      <table className="timesheet-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column}>{column}</th>
            ))}
            <th aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => (
            <tr
              key={entry.date}
              className={
                entry.isToday ? 'timesheet-table__row--today' : undefined
              }
            >
              <td>
                <div className="timesheet-table__weekday">{entry.weekday}</div>
                <div className="timesheet-table__date">{entry.date}</div>
              </td>
              <td className="timesheet-table__strong">
                {entry.clockIn ?? '—'}
              </td>
              <td>{entry.lunchStart ?? '—'}</td>
              <td>{entry.lunchEnd ?? '—'}</td>
              <td>{entry.clockOut ?? '—'}</td>
              <td className="timesheet-table__strong">{entry.worked ?? '—'}</td>
              <td>
                {entry.status && (
                  <span
                    className={`timesheet-status timesheet-status--${entry.status}`}
                  >
                    {STATUS_LABELS[entry.status]}
                  </span>
                )}
              </td>
              <td className="timesheet-table__chevron">
                <ChevronRight size={16} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function WeekNavigator({
  label,
  canGoNext,
  onPrevious,
  onNext,
}: {
  label: string;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="timesheet-week">
      <button
        type="button"
        className="timesheet-week__button"
        aria-label="Previous week"
        onClick={onPrevious}
      >
        <ChevronLeft size={16} />
      </button>
      <span className="timesheet-week__label">{label}</span>
      <button
        type="button"
        className="timesheet-week__button"
        aria-label="Next week"
        disabled={!canGoNext}
        onClick={onNext}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export default function TimeSheetFeature() {
  const userId = authClient.useSession().data?.user.id;
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [sessions, setSessions] = useState<ClockSession[]>([]);
  // 0 is the current week, -1 the previous one, and so on.
  const [weekOffset, setWeekOffset] = useState(0);

  const [user, setUser] = useState({ firstName: '', lastName: '', job: '' });

  useEffect(() => {
    if (!userId) return;

    UserApi.getUser(userId).then((result) =>
      setUser({
        firstName: result.firstname,
        lastName: result.lastname,
        job: result.job ?? '—',
      }),
    );
    DailyEntriesApi.findAll({ limit: 100 })
      .then((result) => setEntries(result.items))
      .catch((error) =>
        console.warn('Unable to load the daily entries', error),
      );
  }, [userId]);

  useEffect(() => {
    const { from, to } = weekRange(shiftWeeks(weekOffset));

    clockApi
      .sessions(from, to)
      .then((result) => setSessions(result.sessions))
      .catch((error) => console.warn('Unable to load the sessions', error));
  }, [weekOffset]);

  const weekOf = shiftWeeks(weekOffset);

  return (
    <main className="app-dashboard">
      <div className="global-head">
        <h1 className="global-head__title">My Timesheet</h1>
        <div className="timesheet-head">
          <p className="global-head__subtitle">
            {user.firstName} {user.lastName} · {user.job} · working week
          </p>
          <WeekNavigator
            label={formatWeek(weekOf)}
            canGoNext={weekOffset < 0}
            onPrevious={() => setWeekOffset((offset) => offset - 1)}
            onNext={() => setWeekOffset((offset) => Math.min(0, offset + 1))}
          />
        </div>
      </div>
      <DailyEntries rows={buildWeek(entries, sessions, weekOf, new Date())} />
    </main>
  );
}
