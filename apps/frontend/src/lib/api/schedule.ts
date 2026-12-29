import { request } from './client';

/** Monday to Sunday: iterate this to display a week in order. */
export const DAYS_OF_WEEK = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

/** A working day, times as "HH:mm" in the schedule's timezone. */
export type ScheduleDay = {
  startTime: string;
  /** Start of the break; null together with backToWorkTime when there is none. */
  lunchTime: string | null;
  backToWorkTime: string | null;
  endTime: string;
};

/** Every day is present; an empty array is a day off, otherwise one entry. */
export type WeeklySchedule = Record<DayOfWeek, ScheduleDay[]>;

/** The user who created a schedule. */
export type ScheduleAuthor = {
  id: string;
  firstname: string;
  lastname: string;
};

export type Schedule = {
  id: string;
  name: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
  createdBy: ScheduleAuthor;
  weeklySchedule: WeeklySchedule;
  sourceWorkScheduleId: string | null;
};

export type ScheduleAssignment = {
  id: string;
  userId: string;
  workScheduleId: string;
  effectiveFrom: string;
  workSchedule: Schedule;
};

export type UserSchedule = { assignment: ScheduleAssignment | null };

export const ScheduleApi = {
  get: (userId: string) =>
    request<UserSchedule>({
      url: `/schedule/users/${userId}`,
    }),
};
