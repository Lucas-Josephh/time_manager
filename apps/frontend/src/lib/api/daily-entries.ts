import { request } from './client';

/** Dates are ISO 8601 strings; a time is null until it has been clocked. */
export type DailyEntry = {
  id: string;
  start_first: string | null;
  lunch_first: string | null;
  back_first: string | null;
  end_first: string | null;
  createdAt: string;
  updatedAt: string;
};

/** The four clock times of a day, all optional. */
export type DailyEntryInput = Partial<
  Record<
    'start_first' | 'lunch_first' | 'back_first' | 'end_first',
    string
  >
>;

export type DailyEntriesPage = {
  items: DailyEntry[];
  meta: { total: number; page: number; limit: number; totalPages: number };
};

export type DailyEntriesQuery = { page?: number; limit?: number };

const entryUrl = (id: string) => `/daily-entries/${encodeURIComponent(id)}`;

export const DailyEntriesApi = {
  findAll: (params?: DailyEntriesQuery) =>
    request<DailyEntriesPage>({ url: '/daily-entries', params }),
  get: (id: string) => request<DailyEntry>({ url: entryUrl(id) }),
  create: (data: DailyEntryInput) =>
    request<DailyEntry>({ method: 'post', url: '/daily-entries', data }),
  update: (id: string, data: DailyEntryInput) =>
    request<DailyEntry>({ method: 'patch', url: entryUrl(id), data }),
};
