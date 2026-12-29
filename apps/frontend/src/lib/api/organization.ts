import { request, type Page, type PaginationQuery } from './client';
import type { UserSummary } from './user';

export type OrganizationType = 'department' | 'organization';

export type OrganizationSummary = {
  id: string;
  name: string;
  type: OrganizationType;
  parentId: string | null;
};

export type OrganizationTeamPreview = { id: string; name: string };

export type OrganizationListItem = OrganizationSummary & {
  manager: UserSummary | null;
  parent: OrganizationSummary | null;
  children: OrganizationSummary[];
  preview: {
    teams: OrganizationTeamPreview[];
    total: number;
  };
};

export type OrganizationListKpis = {
  totalTeams: number;
  totalDepartments: number;
  totalEmployees: number;
};

export type OrganizationList = Page<
  OrganizationListItem,
  { kpis: OrganizationListKpis }
>;

export type OrganizationQuery = PaginationQuery & {
  type?: OrganizationType;
  name?: string;
  parentId?: string;
  managerId?: string;
};

export const organizationApi = {
  /** One page, optionally filtered. */
  getPage: (query?: OrganizationQuery) =>
    request<OrganizationList>({ url: '/organizations', params: query }),

  /** Every organization, without filter, in a single call. */
  getAll: () =>
    request<OrganizationList>({
      url: '/organizations',
      params: { all: true },
    }),
};
