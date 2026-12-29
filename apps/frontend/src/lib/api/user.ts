import { requestResult } from './client';

/** Minimal user shape embedded in other resources. */
export type UserSummary = { id: string; firstname: string; lastname: string };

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

export const userApi = {
  create: (payload: CreateUserPayload) =>
    requestResult({ method: 'post', url: '/users', data: payload }),
};
