// @vitest-environment jsdom

import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiResponse, deferred, renderLocalized } from '@/test/utils';
import CreateTeamModal from './CreateTeamModal';
import { employees, organization } from './teams.fixtures';

const fetchMock = vi.fn<typeof fetch>();
const onClose = vi.fn();
const onCreated = vi.fn();

beforeEach(() => {
  onClose.mockReset();
  onCreated.mockReset();
  fetchMock
    .mockReset()
    .mockImplementation(async (_url, options) =>
      apiResponse(options?.method === 'POST' ? {} : employees),
    );
  vi.stubGlobal('fetch', fetchMock);
});

function renderTeam(
  organizations = [organization],
  open = true,
  locale: 'fr' | 'en' = 'fr',
) {
  return renderLocalized(
    <CreateTeamModal
      open={open}
      organizations={organizations}
      onClose={onClose}
      onCreated={onCreated}
    />,
    locale,
  );
}

async function selectOption(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  option: string,
) {
  const select = screen.getByRole('combobox', { name: label });
  await waitFor(() =>
    expect((select as HTMLInputElement).disabled).toBe(false),
  );
  await user.click(select);
  await user.click(await screen.findByRole('option', { name: option }));
}

const postCalls = () =>
  fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST');

describe('CreateTeamModal', () => {
  it('clears the name and manager when cancelled without creating a team', async () => {
    const user = userEvent.setup();
    renderTeam();
    await selectOption(user, 'Manager', 'Alice Martin');
    const input = screen.getByRole('textbox', { name: "Nom de l'équipe" });
    await user.type(input, 'Support');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect((input as HTMLInputElement).value).toBe('');
    expect(
      screen.queryByRole('button', { name: 'Retirer le manager' }),
    ).toBeNull();
    expect(postCalls()).toHaveLength(0);
    expect(onCreated).not.toHaveBeenCalled();
  });

  it.each([
    [
      'fr',
      'Créer une équipe',
      'Renseignez les informations de l’équipe pour la créer.',
    ],
    ['en', 'Create team', "Enter the team's details to create one."],
  ] as const)(
    'renders the title and description in %s',
    (locale, title, description) => {
      renderTeam([], true, locale);

      expect(screen.getByRole('heading', { name: title })).toBeTruthy();
      expect(screen.getByText(description)).toBeTruthy();
    },
  );

  it.each([false, true])(
    'does not request employees without an organization (open=%s)',
    (open) => {
      renderTeam([], open);

      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('does not request employees while the modal is closed', () => {
    renderTeam([organization], false);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('automatically uses the sole organization to load eligible employees', async () => {
    renderTeam();

    await waitFor(() =>
      expect(
        (screen.getByRole('combobox', { name: 'Manager' }) as HTMLInputElement)
          .disabled,
      ).toBe(false),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/team/available-users?usage=member&organizationId=${organization.id}`,
      { signal: expect.any(AbortSignal) },
    );
  });

  it.each([
    ['', [organization], "Veuillez saisir un nom d'équipe."],
    [
      'x'.repeat(256),
      [organization],
      "Le nom de l'équipe ne doit pas dépasser 255 caractères.",
    ],
    ['Support', [], 'Veuillez sélectionner une organisation.'],
  ])(
    'rejects invalid creation data %# without posting',
    async (name, organizations, expectedError) => {
      const user = userEvent.setup();
      renderTeam(organizations);
      fireEvent.change(
        screen.getByRole('textbox', { name: "Nom de l'équipe" }),
        { target: { value: name } },
      );

      await user.click(screen.getByRole('button', { name: 'Créer' }));

      expect(screen.getByRole('alert').textContent).toBe(expectedError);
      expect(postCalls()).toHaveLength(0);
      expect(onCreated).not.toHaveBeenCalled();
    },
  );

  it('keeps the manager and members exclusive and posts their IDs with a trimmed name', async () => {
    const user = userEvent.setup();
    renderTeam();
    await selectOption(user, 'Manager', 'Alice Martin');
    await user.click(
      screen.getByRole('button', { name: 'Ajouter un employé' }),
    );
    await user.click(screen.getByRole('combobox', { name: '' }));
    expect(screen.queryByRole('option', { name: 'Alice Martin' })).toBeNull();
    await user.click(await screen.findByRole('option', { name: 'Bob Dupont' }));
    await user.click(
      screen.getByRole('button', { name: 'Retirer le manager' }),
    );
    await user.click(screen.getByRole('combobox', { name: 'Manager' }));
    expect(screen.queryByRole('option', { name: 'Bob Dupont' })).toBeNull();
    await user.click(
      await screen.findByRole('option', { name: 'Alice Martin' }),
    );
    await user.type(
      screen.getByRole('textbox', { name: "Nom de l'équipe" }),
      '  Support  ',
    );
    await user.click(screen.getByRole('button', { name: 'Créer' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(postCalls()).toHaveLength(1);
    expect(JSON.parse(postCalls()[0][1]!.body as string)).toEqual({
      name: 'Support',
      managerId: 'alice',
      organizationId: organization.id,
      memberIds: ['bob'],
    });
    expect(onClose).toHaveBeenCalledOnce();
    expect(
      (
        screen.getByRole('textbox', {
          name: "Nom de l'équipe",
        }) as HTMLInputElement
      ).value,
    ).toBe('');
  });

  it('returns a removed employee to the available candidates', async () => {
    const user = userEvent.setup();
    renderTeam();
    await waitFor(() =>
      expect(
        (
          screen.getByRole('button', {
            name: 'Ajouter un employé',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    await user.click(
      screen.getByRole('button', { name: 'Ajouter un employé' }),
    );
    await user.click(screen.getByRole('combobox', { name: '' }));
    await user.click(await screen.findByRole('option', { name: 'Bob Dupont' }));
    await user.click(
      screen.getByRole('button', { name: 'Retirer Bob Dupont' }),
    );
    await selectOption(user, 'Manager', 'Bob Dupont');

    expect(
      screen.getByRole('button', { name: 'Retirer le manager' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Retirer Bob Dupont' }),
    ).toBeNull();
  });

  it('clears selected people and reloads candidates when switching organizations', async () => {
    const user = userEvent.setup();
    const nextOrganization = { id: 'engineering', name: 'Engineering' };
    renderTeam([organization, nextOrganization]);
    expect(fetchMock).not.toHaveBeenCalled();
    await selectOption(user, 'Organisation', organization.name);
    await selectOption(user, 'Manager', 'Alice Martin');
    const firstSignal = fetchMock.mock.calls[0][1]!.signal!;
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    await selectOption(user, 'Organisation', nextOrganization.name);

    expect(firstSignal.aborted).toBe(true);
    expect(
      screen.queryByRole('button', { name: 'Retirer le manager' }),
    ).toBeNull();
    expect(fetchMock.mock.calls[1][0]).toBe(
      '/api/team/available-users?usage=member&organizationId=engineering',
    );
    await act(async () => pending.resolve(apiResponse([employees[1]])));
    await selectOption(user, 'Manager', 'Bob Dupont');
  });

  it('ignores a stale employee response from the previous organization', async () => {
    const user = userEvent.setup();
    const pending = deferred<Response>();
    fetchMock
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(apiResponse([employees[1]]));
    renderTeam([organization, { id: 'engineering', name: 'Engineering' }]);
    await selectOption(user, 'Organisation', organization.name);
    const signal = fetchMock.mock.calls[0][1]!.signal!;
    await selectOption(user, 'Organisation', 'Engineering');
    await waitFor(() =>
      expect(
        (screen.getByRole('combobox', { name: 'Manager' }) as HTMLInputElement)
          .disabled,
      ).toBe(false),
    );
    await act(async () => pending.resolve(apiResponse([employees[0]])));

    expect(signal.aborted).toBe(true);
    await user.click(screen.getByRole('combobox', { name: 'Manager' }));
    expect(
      await screen.findByRole('option', { name: 'Bob Dupont' }),
    ).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Alice Martin' })).toBeNull();
  });

  it('aborts an in-flight employee request when closed and ignores its result', async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    const { rerender } = renderTeam();
    const signal = fetchMock.mock.calls[0][1]!.signal!;

    rerender(
      <CreateTeamModal
        open={false}
        organizations={[organization]}
        onClose={onClose}
        onCreated={onCreated}
      />,
    );
    expect(signal.aborted).toBe(true);
    await act(async () => pending.resolve(apiResponse(employees)));
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('shows a localized employee loading error and disables selection', async () => {
    fetchMock.mockResolvedValueOnce(apiResponse(null, 500));
    renderTeam();

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Impossible de charger les employés.',
    );
    expect(
      (screen.getByRole('combobox', { name: 'Manager' }) as HTMLInputElement)
        .disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole('button', {
          name: 'Ajouter un employé',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it.each(['http', 'network'])(
    'retains the form after a %s creation failure and permits retrying',
    async (failure) => {
      const user = userEvent.setup();
      renderTeam();
      await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
      if (failure === 'http')
        fetchMock.mockResolvedValueOnce(apiResponse(null, 403));
      else fetchMock.mockRejectedValueOnce(new TypeError('Offline'));
      await user.type(
        screen.getByRole('textbox', { name: "Nom de l'équipe" }),
        'Support',
      );
      await user.click(screen.getByRole('button', { name: 'Créer' }));

      expect(await screen.findByRole('alert')).toHaveProperty(
        'textContent',
        "Impossible de créer l'équipe. Veuillez réessayer.",
      );
      expect(onCreated).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(
        (
          screen.getByRole('textbox', {
            name: "Nom de l'équipe",
          }) as HTMLInputElement
        ).value,
      ).toBe('Support');

      await user.click(screen.getByRole('button', { name: 'Créer' }));
      await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
      expect(JSON.parse(postCalls()[1][1]!.body as string)).toEqual({
        name: 'Support',
        managerId: null,
        organizationId: organization.id,
        memberIds: [],
      });
    },
  );

  it('prevents duplicate submissions and closing while creation is pending', async () => {
    const user = userEvent.setup();
    renderTeam();
    const pending = deferred<Response>();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    fetchMock.mockReturnValueOnce(pending.promise);
    await user.type(
      screen.getByRole('textbox', { name: "Nom de l'équipe" }),
      'Support',
    );
    await user.dblClick(screen.getByRole('button', { name: 'Créer' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(postCalls()).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(
      (screen.getByRole('button', { name: 'Créer' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    await act(async () => pending.resolve(apiResponse({})));
    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(onClose).toHaveBeenCalledOnce();
  });
});
