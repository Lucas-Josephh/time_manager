'use client';

import { MapPin } from 'lucide-react';
import Button from '../button/Button';
import { useEffect, useState } from 'react';
import './Recording.scss';
import { ApiError, clockApi, type ClockSession } from '@/lib/api';
import { recordDailyEntry } from '@/lib/daily-entry';
import { authClient } from '@/lib/auth-client';
import useAppNotification from '@/hooks/useAppNotification';

const formatTime = (date: string) =>
  new Date(date).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0));

/** The day's running total, or midnight today when it comes from another day. */
const totalOfToday = (globalInDay?: string) => {
  const total = globalInDay ? new Date(globalInDay) : null;
  return total && total.toDateString() === new Date().toDateString()
    ? total
    : startOfToday();
};

export default function Recording() {
  const userId = authClient.useSession().data?.user.id;
  const { notify } = useAppNotification();
  const [session, setSession] = useState<ClockSession | null>(null);
  const [now, setNow] = useState(0);
  const [isPending, setIsPending] = useState(true);
  // Midnight today plus the time worked today; it is saved by the server.
  const [globalInDay, setGlobalInDay] = useState(startOfToday);

  const clockInStart = session !== null && session.endedAt === null;
  const startedAt = clockInStart ? session.startedAt : null;

  // The timer is derived from the server start date, so it survives a reload.
  const elapsed = startedAt
    ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000))
    : 0;
  const hour = Math.floor(elapsed / 3600);
  const minute = Math.floor(elapsed / 60) % 60;
  const second = elapsed % 60;

  const clockOutAt = session?.endedAt ? formatTime(session.endedAt) : '00:00';
  const totalSeconds = Math.max(
    0,
    Math.floor((globalInDay.getTime() - startOfToday().getTime()) / 1000),
  );
  const clockedTotal = [totalSeconds / 3600, (totalSeconds / 60) % 60]
    .map((value) => String(Math.floor(value)).padStart(2, '0'))
    .join(':');

  const showError = (error: unknown) => {
    notify('error', {
      title: 'Clocking failed',
      description: error instanceof ApiError ? error.message : 'unknown_error',
    });
  };

  const handleClockIn = async () => {
    setIsPending(true);
    try {
      const result = await clockApi.start();
      setNow(Date.now());
      setSession(result.session);
      setGlobalInDay(totalOfToday(result.session?.globalInDay));
      if (userId) await recordDailyEntry(userId, 'in');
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
      setGlobalInDay(totalOfToday(ended?.globalInDay));
      if (userId) await recordDailyEntry(userId, 'out');
    } catch (error) {
      showError(error);
    } finally {
      setIsPending(false);
    }
  };

  useEffect(() => {
    clockApi
      .current()
      .then((result) => {
        setNow(Date.now());
        setSession(result.session);
        setGlobalInDay(totalOfToday(result.session?.globalInDay));
      })
      .catch((error) => console.warn('Unable to load the clock state', error))
      .finally(() => setIsPending(false));
  }, []);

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
            You are currently clocked out
          </div>
          <div
            className="extranet-recording-container-header-title"
            style={{ fontWeight: '500' }}
          >
            <MapPin size={14} />
            Office · Montpellier
          </div>
        </div>
        <div className="extranet-recording-container-session text-uppercase">
          Last session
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
                Clocked out at
              </div>
              <div className="extranet-recording-container-children-details-content__value">
                {clockOutAt}
              </div>
            </div>
            <div className="extranet-recording-container-children-details-content">
              <div className="extranet-recording-container-children-details-content__label">
                Total today
              </div>
              <div className="extranet-recording-container-children-details-content__value">
                {clockedTotal}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="extranet-recording-container-footer">
        {!clockInStart ? (
          <Button
            variant="clock_in"
            onClick={handleClockIn}
            disabled={isPending}
          >
            Clock In
          </Button>
        ) : (
          <Button
            variant="clock_out"
            onClick={handleClockOut}
            disabled={isPending}
          >
            Clock Out
          </Button>
        )}

        <Button variant="timesheet">View timesheet</Button>
      </div>
    </div>
  );
}
