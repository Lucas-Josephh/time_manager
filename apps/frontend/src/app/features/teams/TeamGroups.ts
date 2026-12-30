export type Person = {
  id: string;
  firstname: string;
  lastname: string;
  image: string | null;
};

export type Organization = {
  id: string;
  name: string;
};

export type GroupingOrganization = Organization & {
  type: 'department' | 'organization';
};

export type Team = {
  id: string;
  name: string;
  organizationId: string;
  organization: Organization;
  manager: Person | null;
  members: Person[];
  membersCount: number;
  workingNowCount: number;
  workedMinutesThisWeek: number;
};

export type Page<T> = {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type TeamGroup = {
  organization: GroupingOrganization;
  teams: Page<Team>;
};

export type TeamsStatistics = {
  teamCount: number;
  employeesCount: number;
  departmentCount: number;
  workingNowCount: number;
  membersCount: number;
};

export type TeamGroupsPage = Page<TeamGroup> & {
  statistics: TeamsStatistics;
};

export function appendUnique<T>(
  current: T[],
  incoming: T[],
  key: (item: T) => string,
): T[] {
  const existing = new Set(current.map(key));
  return [
    ...current,
    ...incoming.filter((item) => {
      const id = key(item);
      if (existing.has(id)) return false;
      existing.add(id);
      return true;
    }),
  ];
}
