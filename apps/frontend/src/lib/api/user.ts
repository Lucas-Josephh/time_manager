import { request, requestResult } from './client';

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

export type CreateUserPayload = {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  phone?: string;
  job?: string;
  isAdmin?: boolean;
  teamId?: string;
};

export const fullName = ({ firstname, lastname }: UserSummary) =>
  `${firstname} ${lastname}`;

export const userApi = {
  create: (payload: CreateUserPayload) =>
    requestResult({ method: 'post', url: '/users', data: payload }),
  /** Reserved to administrators: any other account gets a 403. */
  getUser: (id: string) =>
    request<User>({ url: `/users/${encodeURIComponent(id)}` }),
};
