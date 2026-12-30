import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import './WeekNavigator.scss';

export default function WeekNavigator({
  label,
  canGoNext = true,
  onPrevious,
  onNext,
}: {
  label: string;
  canGoNext?: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const t = useTranslations('TimesheetPage');

  return (
    <div className="week-navigator">
      <button
        type="button"
        className="week-navigator__button"
        aria-label={t('previousWeek')}
        onClick={onPrevious}
      >
        <ChevronLeft size={16} />
      </button>
      <span className="week-navigator__label">{label}</span>
      <button
        type="button"
        className="week-navigator__button"
        aria-label={t('nextWeek')}
        disabled={!canGoNext}
        onClick={onNext}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
