import { useTranslations } from 'next-intl';

export default function Employees() {
  const t = useTranslations('Common');
  return <div>{t('comingSoon')}</div>;
}
