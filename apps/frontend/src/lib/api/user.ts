import { requestResult } from './client';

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
