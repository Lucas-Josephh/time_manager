import { useState, type FormEvent, type ReactNode } from 'react';
import { Input, Select, Switch } from 'antd';
import { Copy } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Button from '@/components/button/Button';
import {
  ApiError,
  DAYS_OF_WEEK,
  type DayOfWeek,
  type FieldErrors,
  type ScheduleDay,
  type ScheduleInput,
  type WeeklySchedule,
} from '@/lib/api';
import { plannedMinutes, toWeek, workedDays, type Week } from '@/lib/schedule';
import { addDays, mondayOf, splitMinutes } from '@/lib/timesheet';
import { DayHours } from '../DayHours/DayHours';
import { useScheduleNotify } from '@/hooks/useScheduleNotify';
import { DayTimeline } from '../DayTimeline/DayTimeline';
import './ScheduleEditor.scss';

const OFFICE_DAY: ScheduleDay = [
  { type: 'WORK', startTime: '09:00', endTime: '12:00' },
  { type: 'LUNCH', startTime: '12:00', endTime: '13:00' },
  { type: 'WORK', startTime: '13:00', endTime: '17:00' },
];
/** Messages of the errors of a day; the others are missing times. */
const ERROR_MESSAGES = {
  schedule_time_out_of_order: 'outOfOrder',
  schedule_slot_overlap: 'overlap',
  schedule_lunch_already_set: 'singleLunch',
  schedule_work_required: 'workRequired',
} as const;
const EMPTY: ScheduleInput = {
  name: '',
  timezone: 'Europe/Paris',
  weeklySchedule: Object.fromEntries(
    DAYS_OF_WEEK.map((day) => [day, []]),
  ) as unknown as WeeklySchedule,
};
const TIMEZONES = Intl.supportedValuesOf('timeZone').map((value) => ({
  value,
}));

/** Name, time zone and weekly hours of a schedule; the backend validates them. */
export function ScheduleEditor({
  initial = EMPTY,
  submitLabel,
  disabled = false,
  onCancel,
  onSubmit,
  children,
}: {
  initial?: ScheduleInput;
  submitLabel: string;
  disabled?: boolean;
  onCancel: () => void;
  onSubmit: (input: ScheduleInput) => Promise<void>;
  /** Extra fields, under the time zone. */
  children?: ReactNode;
}) {
  const t = useTranslations('SchedulePage.editor');
  const locale = useLocale();
  const notify = useScheduleNotify();
  const common = useTranslations('Common');
  const [input, setInput] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  /** Hours of the days switched off, given back if they are switched on. */
  const [lastHours, setLastHours] = useState<Partial<WeeklySchedule>>({});
  const { name, timezone, weeklySchedule } = input;
  const week = toWeek(weeklySchedule);
  const duration = (days: Week) =>
    common('duration', splitMinutes(plannedMinutes(days)));

  const update = (change: Partial<ScheduleInput>) => {
    setInput({ ...input, ...change });
    setErrors({});
  };
  const updateDays = (days: readonly DayOfWeek[], value: ScheduleDay) =>
    update({
      weeklySchedule: {
        ...weeklySchedule,
        ...Object.fromEntries(days.map((day) => [day, value])),
      },
    });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await onSubmit(input);
    } catch (error) {
      // Field errors are shown next to the fields.
      if (error instanceof ApiError && error.fieldErrors)
        setErrors(error.fieldErrors);
      else notify.error(t('saveError'), error);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleDay = (day: DayOfWeek, isWorked: boolean) => {
    if (!isWorked) setLastHours({ ...lastHours, [day]: weeklySchedule[day] });
    const { MONDAY: monday } = weeklySchedule;
    const hours = lastHours[day] ?? (monday.length > 0 ? monday : OFFICE_DAY);
    updateDays([day], isWorked ? hours : []);
  };

  return (
    <form className="schedule-editor" onSubmit={handleSubmit} noValidate>
      <section className="card schedule-editor-week">
        <header className="schedule-editor-week__head">
          <h2>{t('week')}</h2>
          <Button
            variant="secondary"
            icon={Copy}
            className="schedule-editor__small-button"
            onClick={() =>
              updateDays(DAYS_OF_WEEK.slice(0, 5), weeklySchedule.MONDAY)
            }
          >
            {t('copyMonday')}
          </Button>
        </header>

        <ul className="schedule-editor-days">
          {DAYS_OF_WEEK.map((day, index) => {
            const hours = week[index];
            const isWorked = hours.length > 0;
            const label = addDays(
              mondayOf(new Date()),
              index,
            ).toLocaleDateString(locale, { weekday: 'long' });
            const field = `weeklySchedule[${day}]`;
            const error = Object.entries(errors).find(([key]) =>
              key.startsWith(field),
            )?.[1].messages[0];

            return (
              <li
                key={day}
                className={`schedule-editor-day${isWorked ? '' : ' schedule-editor-day--off'}`}
              >
                <label className="schedule-editor-day__name">
                  <Switch
                    size="small"
                    checked={isWorked}
                    onChange={(checked) => toggleDay(day, checked)}
                  />
                  {label}
                </label>
                <div className="schedule-editor-day__slots">
                  {isWorked ? (
                    <DayHours
                      label={label}
                      day={hours}
                      hasError={(position, input) =>
                        Object.keys(errors).some((key) =>
                          key.startsWith(
                            `${field}[${position}]${input ? `[${input}]` : ''}`,
                          ),
                        )
                      }
                      onChange={(value) => updateDays([day], value)}
                    />
                  ) : (
                    <span className="schedule-editor-day__off">
                      {t('dayOff')}
                    </span>
                  )}
                </div>
                <div className="schedule-editor-day__summary">
                  <DayTimeline day={hours} />
                  <span className="schedule-editor-day__total">
                    {isWorked ? duration([hours]) : '—'}
                  </span>
                </div>
                {error && (
                  <p className="schedule-editor-day__error" role="alert">
                    {t(
                      ERROR_MESSAGES[error as keyof typeof ERROR_MESSAGES] ??
                        'incomplete',
                    )}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <aside className="schedule-editor-side">
        <section className="card schedule-editor-panel">
          <label className="schedule-editor-field">
            <span className="schedule-editor-field__label">{t('name')}</span>
            <Input
              value={name}
              maxLength={255}
              placeholder={t('namePlaceholder')}
              status={errors.name ? 'error' : undefined}
              onChange={(event) => update({ name: event.target.value })}
            />
            {errors.name && (
              <span className="schedule-editor__error">
                {t('nameRequired')}
              </span>
            )}
          </label>
          <label className="schedule-editor-field">
            <span className="schedule-editor-field__label">
              {t('timezone')}
            </span>
            <Select
              showSearch
              options={TIMEZONES}
              value={timezone}
              onChange={(value) => update({ timezone: value })}
            />
          </label>

          {children}

          <dl className="schedule-editor-summary">
            <div>
              <dt>{t('totalLabel')}</dt>
              <dd className="schedule-editor-summary__total">
                {duration(week)}
              </dd>
            </div>
            <div>
              <dt>{t('workedDaysLabel')}</dt>
              <dd>{workedDays(week)} / 7</dd>
            </div>
          </dl>

          {Object.keys(errors).length > 0 && (
            <p className="schedule-editor__error" role="alert">
              {t('invalid')}
            </p>
          )}
          <div className="schedule-editor-panel__actions">
            <Button type="submit" disabled={isSaving || disabled}>
              {submitLabel}
            </Button>
            <Button variant="secondary" onClick={onCancel}>
              {t('cancel')}
            </Button>
          </div>
        </section>
      </aside>
    </form>
  );
}
