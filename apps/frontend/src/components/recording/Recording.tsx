'use client';

import { MapPin } from 'lucide-react';
import Button from '../button/Button';
import MessageCard from '../message-card/MessageCard';
import { useCallback, useEffect, useState } from 'react';
import './Recording.scss';
import { useLocale, useTranslations } from 'next-intl';
import {
  ApiError,
  clockApi,
  type ClockDay,
  type ClockSession,
} from '@/lib/api';
import {
  formatLongDay,
  formatTime,
  splitMinutes,
  toIsoDate,
} from '@/lib/timesheet';
import useAppNotification from '@/hooks/useAppNotification';

/** Today's summary, or null when it cannot be loaded. */
async function loadToday(): Promise<ClockDay | null> {
  const date = toIsoDate(new Date());
  try {
    const { days } = await clockApi.summary(date, date);
    return days[0] ?? null;
  } catch (error) {
    console.warn('Unable to load the summary of the day', error);
    return null;
  }
}

export default function Recording({ onClockOut }: { onClockOut?: () => void }) {
  const t = useTranslations('ClockCard');
  const common = useTranslations('Common');
  const locale = useLocale();
  const { notify } = useAppNotification();
  const [session, setSession] = useState<ClockSession | null>(null);
  const [now, setNow] = useState(0);
  const [isPending, setIsPending] = useState(true);
  const [today, setToday] = useState<ClockDay | null>(null);
  const [cancelled, setCancelled] = useState<ClockSession | null>(null);

  const isOpen = session !== null && session.endedAt === null;
  // On the lunch break the session stays open: the next clock in is the return.
  const onLunch =
    isOpen && session.lunchAt !== null && session.backToWorkAt === null;
  const clockInStart = isOpen && !onLunch;
  // The timer counts the time since the arrival, or since the return from lunch.
  const startedAt = clockInStart
    ? (session.backToWorkAt ?? session.startedAt)
    : null;

  // The timer is derived from the server start date, so it survives a reload.
  const elapsed = startedAt
    ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000))
    : 0;
  const hour = Math.floor(elapsed / 3600);
  const minute = Math.floor(elapsed / 60) % 60;
  const second = elapsed % 60;

  // A page left open overnight restarts from zero.
  const isUpToDate = today?.date === toIsoDate(new Date());
  // The arrival of the day stays shown after the clock out.
  const arrivedToday =
    session !== null &&
    toIsoDate(new Date(session.startedAt)) === toIsoDate(new Date());
  const arrival =
    (isUpToDate ? today.clockIn : null) ??
    (arrivedToday ? session.startedAt : null);
  const clockInAt = arrival ? formatTime(arrival, locale) : '--:--';
  // The summary only counts what is over: the running part is added live.
  const running = clockInStart ? Math.floor(elapsed / 60) : 0;
  const total = splitMinutes(
    (isUpToDate ? today.workedMinutes : 0) + running,
  );
  const clockedTotal = `${total.hours.padStart(2, '0')}:${total.minutes}`;

  const showError = (error: unknown) => {
    // The API answers with a code, such as "work_schedule_required".
    const key = error instanceof ApiError ? `errors.${error.message}` : null;
    notify('error', {
      title: t('failed'),
      description:
        key && t.has(key as 'errors.work_schedule_required')
          ? t(key as 'errors.work_schedule_required')
          : common('unexpectedError'),
    });
  };

  const loadClock = useCallback(
    () =>
      clockApi
        .current()
        .then((result) => {
          setNow(Date.now());
          setSession(result.session);
          setCancelled(result.cancelledSession);
        })
        .catch((error) =>
          console.warn('Unable to load the clock state', error),
        ),
    [],
  );

  const handleClockIn = async () => {
    setIsPending(true);
    try {
      const result = await clockApi.start();
      setNow(Date.now());
      setSession(result.session);
      setCancelled(null);
      setToday(await loadToday());
    } catch (error) {
      showError(error);
    } finally {
      setIsPending(false);
    }
  };

  const handleClockOut = async () => {
    console.log(session);

    if (!session) return;

    setIsPending(true);
    try {
      const { session: ended } = await clockApi.stop(session.id);
      setSession(ended);
      setToday(await loadToday());
      onClockOut?.();
    } catch (error) {
      showError(error);
      // The session may have been cancelled meanwhile.
      await loadClock();
    } finally {
      setIsPending(false);
    }
  };

  useEffect(() => {
    loadClock().finally(() => setIsPending(false));
    loadToday().then(setToday);
  }, [loadClock]);

  useEffect(() => {
    if (!startedAt) return;

    const interval = setInterval(() => setNow(Date.now()), 1000);

    return () => clearInterval(interval);
  }, [startedAt]);

  return (
    <div className="extranet-recording">
      <div className="extranet-recording-container">
        <div className="extranet-recording-container-header">
          <div
            className={`extranet-recording-container-header-title ${clockInStart ? 'extranet-recording-container-header-title__clocked' : ''}`}
          >
            <div
              className={`extranet-recording-container-header-title-point ${clockInStart ? 'extranet-recording-container-header-title-point__clocked' : ''}`}
            ></div>
            {t(clockInStart ? 'clockedIn' : 'clockedOut')}
          </div>
          <div
            className="extranet-recording-container-header-title"
            style={{ fontWeight: '500' }}
          >
            <MapPin size={14} />
            {t('office')} · Montpellier
          </div>
        </div>
        <div className="extranet-recording-container-session text-uppercase">
          {t(clockInStart ? 'currentSession' : 'lastSession')}
        </div>
        <div className="extranet-recording-container-children">
          <div className="extranet-recording-container-children__time">
            {hour < 10 && 0}
            {hour}:{minute < 10 && 0}
            {minute}:{second < 10 && 0}
            {second}
          </div>
          <div className="extranet-recording-container-children-details">
            <div className="extranet-recording-container-children-details-content">
              <div className="extranet-recording-container-children-details-content__label">
                {t('clockedInAt')}
              </div>
              <div className="extranet-recording-container-children-details-content__value">
                {clockInAt}
              </div>
            </div>
            <div className="extranet-recording-container-children-details-content">
              <div className="extranet-recording-container-children-details-content__label">
                {t('totalToday')}
              </div>
              <div className="extranet-recording-container-children-details-content__value">
                {clockedTotal}
              </div>
            </div>
          </div>
        </div>
        {cancelled && (
          <MessageCard
            type="warning"
            title={t('forgotten.title')}
            message={t('forgotten.message', {
              day: formatLongDay(cancelled.startedAt, locale),
              time: formatTime(cancelled.startedAt, locale),
            })}
          />
        )}
      </div>
      <div className="extranet-recording-container-footer">
        {!clockInStart ? (
          <Button
            variant="clock_in"
            onClick={handleClockIn}
            disabled={isPending}
          >
            {t('clockIn')}
          </Button>
        ) : (
          <Button
            variant="clock_out"
            onClick={handleClockOut}
            disabled={isPending}
          >
            {t('clockOut')}
          </Button>
        )}

        <Button variant="timesheet">{t('viewTimesheet')}</Button>
      </div>
    </div>
  );
}
