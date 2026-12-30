import type { Team, TeamGroup, TeamGroupsPage } from './TeamGroups';

export const organization = { id: 'department-operations', name: 'Operations' };
export const employees = [
  { id: 'alice', firstname: 'Alice', lastname: 'Martin', image: null },
  { id: 'bob', firstname: 'Bob', lastname: 'Dupont', image: null },
  { id: 'chloe', firstname: 'Chloé', lastname: 'Bernard', image: null },
];

export function makeTeam(id = 'support', overrides: Partial<Team> = {}): Team {
  return {
    id,
    name: id === 'support' ? 'Support' : id,
    organizationId: organization.id,
    organization,
    manager: employees[0],
    members: [employees[1]],
    membersCount: 6,
    workingNowCount: 2,
    workedMinutesThisWeek: 125,
    ...overrides,
  };
}

export function makeGroup(id = organization.id): TeamGroup {
  return {
    organization: {
      id,
      name: id === organization.id ? organization.name : id,
      type: 'department',
    },
    teams: {
      items: [makeTeam()],
      meta: { total: 6, page: 1, limit: 4, totalPages: 2 },
    },
  };
}

export function makePage(items = [makeGroup()]): TeamGroupsPage {
  return {
    items,
    meta: { total: 7, page: 1, limit: 5, totalPages: 2 },
    statistics: {
      teamCount: 12,
      employeesCount: 30,
      departmentCount: 7,
      workingNowCount: 5,
      membersCount: 40,
    },
  };
}
