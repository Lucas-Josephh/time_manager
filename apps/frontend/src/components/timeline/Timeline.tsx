import { useLocale, useTranslations } from 'next-intl';
import { formatTime } from '@/lib/timesheet';
import { Card } from '../card/Card';
import './Timeline.scss';

export default function TimeLine({
  title,
  subtitle,
  element,
  emptyText,
}: {
  title: string;
  subtitle: string;
  element: {
    formatDate: Date;
    title: string;
    description: string;
    current: boolean;
  }[];
  /** Shown when there is nothing to list. */
  emptyText?: string;
}) {
  const t = useTranslations('ClockCard');
  const locale = useLocale();
  const currentTime: Date = new Date();
  currentTime.setHours(currentTime.getHours(), currentTime.getMinutes(), 0, 0);

  return (
    <Card
      className="extranet-timeline"
      title={title}
      subtitle={subtitle}
      type="table"
    >
      <div className="extranet-timeline-container">
        {element.length === 0 && emptyText && (
          <p className="extranet-timeline-container-content__description">
            {emptyText}
          </p>
        )}
        {element.map((item, index) => (
          <div
            className={`extranet-timeline-container-content ${item.current ? 'extranet-timeline-container-content__selected' : ''}`}
            key={index}
          >
            <span className="extranet-timeline-container-content__hour">
              {formatTime(item.formatDate, locale)}
            </span>
            <div>
              <div className="extranet-timeline-container-content-title">
                <div
                  className={
                    item.current
                      ? 'extranet-timeline-container-content-title__current'
                      : currentTime > item.formatDate
                        ? 'extranet-timeline-container-content-title__passed'
                        : currentTime < item.formatDate
                          ? 'extranet-timeline-container-content-title__waiting'
                          : ''
                  }
                ></div>
                <h3>{item.title}</h3>
              </div>
              <p className="extranet-timeline-container-content__description">
                {item.current ? t('currentSession') : item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
