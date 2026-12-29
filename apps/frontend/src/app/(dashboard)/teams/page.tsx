import { useTranslations } from 'next-intl';

export default function Teams() {
  const t = useTranslations('Common');
  return <div>{t('comingSoon')}</div>;
}
