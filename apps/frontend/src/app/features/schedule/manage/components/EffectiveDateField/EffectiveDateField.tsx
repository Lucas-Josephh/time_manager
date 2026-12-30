import { Alert, Checkbox, Input, Radio } from 'antd';
import { useTranslations } from 'next-intl';
import { authClient } from '@/lib/auth-client';
import { addDays, toIsoDate } from '@/lib/timesheet';
import {
  isRetroactive,
  nextMonday,
  type EffectiveDate,
} from '@/lib/effective-date';
import './EffectiveDateField.scss';

/** "Immediately" or "From <date>", with the retroactive rules of the backend. */
export function EffectiveDateField({
  value,
  onChange,
}: {
  value: EffectiveDate;
  onChange: (value: EffectiveDate) => void;
}) {
  const t = useTranslations('SchedulePage.assign');
  const { date, confirmed } = value;
  const isAdmin = authClient.useSession().data?.user.isAdmin;

  return (
    <div className="effective-date">
      <span className="effective-date__label">{t('start')}</span>
      <Radio.Group
        value={date === null}
        onChange={(event) =>
          onChange(event.target.value ? { date: null } : nextMonday())
        }
        options={[
          { value: true, label: t('now') },
          { value: false, label: t('from') },
        ]}
      />
      {date !== null && (
        <Input
          type="date"
          aria-label={t('from')}
          value={date}
          min={isAdmin ? undefined : toIsoDate(addDays(new Date(), 1))}
          onChange={(event) => onChange({ date: event.target.value })}
        />
      )}
      {isRetroactive(value) &&
        (isAdmin ? (
          <Checkbox
            checked={confirmed}
            onChange={(event) =>
              onChange({ date, confirmed: event.target.checked || undefined })
            }
          >
            {t('retroactive')}
          </Checkbox>
        ) : (
          <Alert type="warning" showIcon title={t('retroactiveForbidden')} />
        ))}
    </div>
  );
}
