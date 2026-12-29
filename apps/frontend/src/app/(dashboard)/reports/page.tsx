import { useTranslations } from 'next-intl';

export default function Reports() {
  const t = useTranslations('Common');
  return <div>{t('comingSoon')}</div>;
}
