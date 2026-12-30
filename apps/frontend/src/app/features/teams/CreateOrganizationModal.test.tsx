// @vitest-environment jsdom

import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiResponse, deferred, renderLocalized } from '@/test/utils';
import CreateOrganizationModal from './CreateOrganizationModal';

const fetchMock = vi.fn<typeof fetch>();
const onClose = vi.fn();
const onCreated = vi.fn();

beforeEach(() => {
  onClose.mockReset();
  onCreated.mockReset();
  fetchMock.mockReset().mockImplementation(async () => apiResponse({}));
  vi.stubGlobal('fetch', fetchMock);
});

function renderOrganization() {
  return renderLocalized(
    <CreateOrganizationModal open onClose={onClose} onCreated={onCreated} />,
  );
}

describe('CreateOrganizationModal', () => {
  it('clears the form when cancelled without creating an organization', async () => {
    const user = userEvent.setup();
    renderOrganization();
    const input = screen.getByRole('textbox', {
      name: 'Nom de l’organisation',
    });
    await user.type(input, 'Operations');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect((input as HTMLInputElement).value).toBe('');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'Veuillez saisir un nom d’organisation.'],
    [
      'x'.repeat(256),
      'Le nom de l’organisation ne doit pas dépasser 255 caractères.',
    ],
  ])(
    'rejects an invalid name %# without making a request',
    async (name, message) => {
      const user = userEvent.setup();
      renderOrganization();
      fireEvent.change(
        screen.getByRole('textbox', { name: 'Nom de l’organisation' }),
        { target: { value: name } },
      );
      await user.click(screen.getByRole('button', { name: 'Créer' }));

      expect(screen.getByRole('alert').textContent).toBe(message);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('creates a root organization with a trimmed name when the form is submitted', async () => {
    renderOrganization();
    const input = screen.getByRole('textbox', {
      name: 'Nom de l’organisation',
    });
    fireEvent.change(input, { target: { value: '  Operations  ' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledWith('/api/organizations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Operations', parentId: null }),
    });
    expect(
      (
        screen.getByRole('combobox', {
          name: 'Organisation parente',
        }) as HTMLInputElement
      ).disabled,
    ).toBe(true);
    expect((input as HTMLInputElement).value).toBe('');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it.each(['http', 'network'])(
    'keeps the name after a %s error and allows retrying',
    async (failure) => {
      const user = userEvent.setup();
      if (failure === 'http')
        fetchMock.mockResolvedValueOnce(apiResponse(null, 500));
      else fetchMock.mockRejectedValueOnce(new TypeError('Offline'));
      renderOrganization();
      const input = screen.getByRole('textbox', {
        name: 'Nom de l’organisation',
      });
      await user.type(input, 'Operations');
      await user.click(screen.getByRole('button', { name: 'Créer' }));

      expect(await screen.findByRole('alert')).toHaveProperty(
        'textContent',
        'Impossible de créer l’organisation. Veuillez réessayer.',
      );
      expect((input as HTMLInputElement).value).toBe('Operations');
      expect(onClose).not.toHaveBeenCalled();
      expect(onCreated).not.toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: 'Créer' }));
      await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );

  it('blocks repeated creation and closing while a request is pending', async () => {
    const user = userEvent.setup();
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    renderOrganization();
    await user.type(
      screen.getByRole('textbox', { name: 'Nom de l’organisation' }),
      'Operations',
    );
    await user.dblClick(screen.getByRole('button', { name: 'Créer' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => pending.resolve(apiResponse({})));
    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(onClose).toHaveBeenCalledOnce();
  });
});
