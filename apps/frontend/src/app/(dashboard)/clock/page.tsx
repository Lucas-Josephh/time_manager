import { useTranslations } from 'next-intl';

export default function TimeClock() {
  const t = useTranslations('Common');
  return <div>{t('comingSoon')}</div>;
}
