import { request } from './client';

/** Dates are ISO 8601 strings. */
export type UserSummary = {
  id: string;
  firstname: string;
  lastname: string;
};

export type User = UserSummary & {
  /** Display name built from the first and the last name. */
  name: string;
  email: string;
  job: string | null;
  phone: string | null;
  image: string | null;
  teamId: string | null;
  organizationId: string | null;
  isAdmin: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
};

export const UserApi = {
  /** Reserved to administrators: any other account gets a 403. */
  getUser: (id: string) =>
    request<User>({ url: `/users/${encodeURIComponent(id)}` }),
};
