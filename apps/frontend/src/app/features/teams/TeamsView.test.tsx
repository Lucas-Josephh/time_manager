// @vitest-environment jsdom

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiResponse, deferred, renderLocalized } from '@/test/utils';
import type { Organization, TeamGroupsPage } from './TeamGroups';
import {
  employees,
  makeGroup,
  makePage,
  makeTeam,
  organization,
} from './teams.fixtures';
import TeamsView from './TeamsView';

const { useSession } = vi.hoisted(() => ({ useSession: vi.fn() }));
vi.mock('@/lib/auth-client', () => ({ authClient: { useSession } }));

const organizationsUrl = '/api/organizations?all=true&manageable=true';
const routes = new Map<string, () => Response | Promise<Response>>();
const fetchMock = vi.fn<typeof fetch>();
let page: TeamGroupsPage;
let organizations: Organization[];

function setRole(
  role: 'admin' | 'organizationManager' | 'teamManager' | 'employee',
) {
  useSession.mockReturnValue({
    isPending: false,
    data: {
      user: {
        id: 'user',
        isAdmin: role === 'admin',
        isOrganizationManager: role === 'organizationManager',
        isTeamManager: role === 'teamManager',
      },
    },
  });
}

function emptyPage() {
  page = makePage([]);
  page.meta = { total: 0, page: 1, limit: 5, totalPages: 0 };
  page.statistics = {
    teamCount: 0,
    employeesCount: 0,
    departmentCount: 0,
    workingNowCount: 0,
    membersCount: 0,
  };
}

beforeEach(() => {
  setRole('teamManager');
  page = makePage();
  organizations = [organization];
  routes.clear();
  routes.set('/api/team/groups', () => apiResponse(page));
  routes.set(organizationsUrl, () => apiResponse({ items: organizations }));
  routes.set(
    `/api/team/available-users?usage=member&organizationId=${organization.id}`,
    () => apiResponse(employees),
  );
  fetchMock.mockReset().mockImplementation(async (url) => {
    const handler = routes.get(String(url));
    if (!handler) throw new Error(`Unexpected request: ${url}`);
    return handler();
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('TeamsView', () => {
  it('shows loading until the groups arrive and hides creation actions', async () => {
    setRole('admin');
    const pending = deferred<Response>();
    routes.set('/api/team/groups', () => pending.promise);
    renderLocalized(<TeamsView />);

    expect(screen.getByRole('status').textContent).toContain(
      'Chargement des équipes',
    );
    expect(
      screen.queryByRole('button', { name: 'Créer une équipe' }),
    ).toBeNull();

    await act(async () => pending.resolve(apiResponse(page)));
    expect(
      await screen.findByRole('heading', { name: 'Support' }),
    ).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('waits for the session before requesting manageable organizations', async () => {
    useSession.mockReturnValue({ data: null, isPending: true });
    const { rerender } = renderLocalized(<TeamsView />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(fetchMock.mock.calls[0][0]).toBe('/api/team/groups');
    expect(screen.getByRole('status')).toBeTruthy();

    setRole('admin');
    rerender(<TeamsView />);
    expect(
      await screen.findByRole('button', { name: 'Créer une équipe' }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(organizationsUrl, {
      signal: expect.any(AbortSignal),
    });
  });

  it.each(['admin', 'organizationManager', 'teamManager', 'employee'] as const)(
    'limits creation actions and organization loading for %s',
    async (role) => {
      setRole(role);
      renderLocalized(<TeamsView />);
      await screen.findByRole('heading', { name: 'Support' });
      const canCreate = role === 'admin' || role === 'organizationManager';

      expect(
        Boolean(screen.queryByRole('button', { name: 'Créer une équipe' })),
      ).toBe(canCreate);
      expect(
        fetchMock.mock.calls.some(([url]) => url === organizationsUrl),
      ).toBe(canCreate);
      expect(screen.getByRole('heading', { name: /Operations/ })).toBeTruthy();
      expect(screen.getByText('12')).toBeTruthy();
    },
  );

  it.each(['/api/team/groups', organizationsUrl])(
    'shows an error when %s fails',
    async (url) => {
      setRole('admin');
      routes.set(url, () => apiResponse(null, 500));
      renderLocalized(<TeamsView />);

      expect(await screen.findByRole('alert')).toHaveProperty(
        'textContent',
        'Impossible de charger les équipes',
      );
      expect(
        screen.queryByRole('button', { name: 'Créer une équipe' }),
      ).toBeNull();
    },
  );

  it('guides an admin without organizations through creating one, then offers team creation', async () => {
    const user = userEvent.setup();
    setRole('admin');
    emptyPage();
    organizations = [];
    routes.set('/api/organizations', () => {
      organizations = [organization];
      return apiResponse({});
    });
    renderLocalized(<TeamsView />);
    await user.click(
      await screen.findByRole('button', { name: 'Créer une organisation' }),
    );
    const dialog = within(screen.getByRole('dialog'));
    await user.type(
      dialog.getByRole('textbox', { name: 'Nom de l’organisation' }),
      'Operations',
    );
    await user.click(dialog.getByRole('button', { name: 'Créer' }));

    expect(
      await screen.findByRole('button', { name: 'Créer une équipe' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Créer une organisation' }),
    ).toBeNull();
    expect(
      fetchMock.mock.calls.filter(([url]) => url === organizationsUrl),
    ).toHaveLength(2);
  });

  it('does not offer organization creation to an organization manager without eligible organizations', async () => {
    setRole('organizationManager');
    emptyPage();
    organizations = [];
    renderLocalized(<TeamsView />);

    expect(
      await screen.findByText('Les équipes que vous managez apparaîtront ici.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Créer/ })).toBeNull();
  });

  it('refreshes the grouped list after creating the first team', async () => {
    const user = userEvent.setup();
    setRole('organizationManager');
    emptyPage();
    routes.set('/api/team', () => {
      page = makePage();
      return apiResponse({});
    });
    renderLocalized(<TeamsView />);
    await user.click(
      await screen.findByRole('button', { name: 'Créer une équipe' }),
    );
    const dialog = within(screen.getByRole('dialog'));
    await user.type(
      dialog.getByRole('textbox', { name: "Nom de l'équipe" }),
      'Support',
    );
    await user.click(dialog.getByRole('button', { name: 'Créer' }));

    expect(
      await screen.findByRole('heading', { name: 'Support' }),
    ).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      fetchMock.mock.calls.filter(([url]) => url === '/api/team/groups'),
    ).toHaveLength(2);
  });

  it('shows the managed-team empty state to a team manager', async () => {
    emptyPage();
    renderLocalized(<TeamsView />);

    expect(
      await screen.findByRole('heading', {
        name: 'Aucune équipe pour le moment',
      }),
    ).toBeTruthy();
    expect(
      screen.getByText('Les équipes que vous managez apparaîtront ici.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('loads more teams and groups through the visible buttons and removes completed pagination', async () => {
    const user = userEvent.setup();
    routes.set(`/api/team/groups/${organization.id}/teams?page=2`, () =>
      apiResponse({
        items: [makeTeam('Next team')],
        meta: { total: 2, page: 2, limit: 4, totalPages: 2 },
      }),
    );
    routes.set('/api/team/groups?page=2', () =>
      apiResponse({
        ...makePage([makeGroup('Engineering')]),
        meta: { total: 2, page: 2, limit: 5, totalPages: 2 },
      }),
    );
    renderLocalized(<TeamsView />);
    await user.click(
      await screen.findByRole('button', {
        name: 'Afficher 4 équipes supplémentaires',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Next team' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Support' })).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: 'Afficher 4 équipes supplémentaires',
      }),
    ).toBeNull();
    await user.click(
      screen.getByRole('button', {
        name: 'Afficher 5 sections supplémentaires',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: /Engineering/ }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Next team' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /sections supplémentaires/ }),
    ).toBeNull();
  });

  it.each(['teams', 'groups'])(
    'shows a local error for more %s and lets the user retry',
    async (kind) => {
      const user = userEvent.setup();
      const url =
        kind === 'teams'
          ? `/api/team/groups/${organization.id}/teams?page=2`
          : '/api/team/groups?page=2';
      const buttonName =
        kind === 'teams'
          ? 'Afficher 4 équipes supplémentaires'
          : 'Afficher 5 sections supplémentaires';
      let failed = false;
      routes.set(url, () => {
        if (!failed) {
          failed = true;
          return apiResponse(null, 503);
        }
        return apiResponse(
          kind === 'teams'
            ? {
                items: [makeTeam('Recovered')],
                meta: { total: 2, page: 2, limit: 4, totalPages: 2 },
              }
            : {
                ...makePage([makeGroup('Recovered')]),
                meta: { total: 2, page: 2, limit: 5, totalPages: 2 },
              },
        );
      });
      renderLocalized(<TeamsView />);
      await user.click(await screen.findByRole('button', { name: buttonName }));

      expect(await screen.findByRole('alert')).toHaveProperty(
        'textContent',
        kind === 'teams'
          ? 'Impossible de charger les équipes suivantes. Vous pouvez réessayer.'
          : 'Impossible de charger les sections suivantes. Vous pouvez réessayer.',
      );
      expect(screen.getByRole('heading', { name: 'Support' })).toBeTruthy();
      await user.click(screen.getByRole('button', { name: 'Réessayer' }));

      expect(
        await screen.findByRole('heading', { name: /Recovered/ }),
      ).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(
        fetchMock.mock.calls.filter(([requestUrl]) => requestUrl === url),
      ).toHaveLength(2);
    },
  );
});
