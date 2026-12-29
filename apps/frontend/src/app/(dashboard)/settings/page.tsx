import { useTranslations } from 'next-intl';

export default function Settings() {
  const t = useTranslations('Common');
  return <div>{t('comingSoon')}</div>;
}
