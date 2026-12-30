import { Briefcase, Coffee, Utensils } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { PeriodType } from '@/lib/api';

const ICONS = { WORK: Briefcase, LUNCH: Utensils, BREAK: Coffee };

/** Pictogram of a category of period; its name is given on hover and read aloud. */
export function PeriodIcon({ type }: { type: PeriodType }) {
  const t = useTranslations('SchedulePage.periodTypes');
  const Icon = ICONS[type];

  return (
    <span
      className="period-icon"
      role="img"
      aria-label={t(type)}
      title={t(type)}
    >
      <Icon size={14} aria-hidden="true" />
    </span>
  );
}
