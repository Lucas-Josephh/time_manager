import { request, type Page, type PaginationQuery } from './client';
import type { UserSummary } from './user';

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

/** Only WORK counts as planned time; a day has at most one LUNCH. */
export const PERIOD_TYPES = ['WORK', 'LUNCH', 'BREAK'] as const;

export type PeriodType = (typeof PERIOD_TYPES)[number];

/** Times as "HH:mm", in the schedule's timezone. */
export type SchedulePeriod = {
  type: PeriodType;
  startTime: string;
  endTime: string;
};

/** Periods in chronological order; an empty array is a day off. */
export type ScheduleDay = SchedulePeriod[];

/** Every day is present. */
export type WeeklySchedule = Record<DayOfWeek, ScheduleDay>;

export type Schedule = {
  id: string;
  name: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
  /** Set once archived: the schedule can no longer be assigned. */
  archivedAt: string | null;
  /** False once it was assigned, clocked on or derived: archive it instead. */
  canDelete: boolean;
  createdBy: UserSummary;
  weeklySchedule: WeeklySchedule;
  /** The schedule this version was derived from, if any. */
  sourceWorkScheduleId: string | null;
};

export type ScheduleStatus = 'active' | 'archived';

/** Body of a create or update request. */
export type ScheduleInput = Pick<
  Schedule,
  'name' | 'timezone' | 'weeklySchedule'
>;

export type AssignScheduleInput = {
  userIds: string[];
  /** ISO instant; omitted for an immediate start. */
  effectiveFrom?: string;
  /** Required for a past date, which only administrators may pick. */
  confirmRetroactive?: boolean;
};

export type ScheduleAssignment = {
  id: string;
  userId: string;
  workScheduleId: string;
  effectiveFrom: string;
  workSchedule: Schedule;
};

export type UserSchedule = { assignment: ScheduleAssignment | null };

const scheduleUrl = (id: string) => `/schedule/${encodeURIComponent(id)}`;
const userUrl = (userId: string) =>
  `/schedule/users/${encodeURIComponent(userId)}`;

export const scheduleApi = {
  list: (
    query: PaginationQuery & { name?: string; status?: ScheduleStatus } = {},
  ) => request<Page<Schedule>>({ url: '/schedule', params: query }),
  get: (id: string) => request<Schedule>({ url: scheduleUrl(id) }),
  create: (input: ScheduleInput) =>
    request<Schedule>({ method: 'post', url: '/schedule', data: input }),
  /** Creates a new version derived from `id`; existing assignments are kept. */
  update: (id: string, input: ScheduleInput) =>
    request<Schedule>({ method: 'patch', url: scheduleUrl(id), data: input }),
  archive: (id: string) =>
    request<Schedule>({ method: 'patch', url: `${scheduleUrl(id)}/archive` }),
  restore: (id: string) =>
    request<Schedule>({ method: 'patch', url: `${scheduleUrl(id)}/restore` }),
  delete: (id: string) =>
    request<unknown>({ method: 'delete', url: scheduleUrl(id) }),
  assign: (id: string, input: AssignScheduleInput) =>
    request<ScheduleAssignment[]>({
      method: 'post',
      url: `${scheduleUrl(id)}/assignments`,
      data: input,
    }),
  /** Users the signed-in manager may assign a schedule to. */
  assignableUsers: (query: PaginationQuery & { name?: string } = {}) =>
    request<Page<UserSummary>>({ url: '/schedule/users', params: query }),
  /** Users whose current assignment is this exact schedule. */
  assignedUsers: (id: string, query: PaginationQuery = {}) =>
    request<Page<UserSummary>>({
      url: `${scheduleUrl(id)}/users`,
      params: query,
    }),
  /** The schedule a user has at an instant, now by default. */
  forUser: (userId: string, at?: Date) =>
    request<UserSchedule>({ url: userUrl(userId), params: { at } }),
  /** A user's assignments, past and upcoming, latest start first. */
  history: (userId: string, query: PaginationQuery = {}) =>
    request<Page<ScheduleAssignment>>({
      url: `${userUrl(userId)}/assignments`,
      params: query,
    }),
};
