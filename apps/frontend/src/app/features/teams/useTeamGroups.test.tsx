// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiResponse, deferred } from '@/test/utils';
import { makeGroup, makePage, makeTeam } from './teams.fixtures';
import { useTeamGroups } from './useTeamGroups';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => apiResponse(makePage()));
  vi.stubGlobal('fetch', fetchMock);
});

async function loadHook() {
  const hook = renderHook(() => useTeamGroups());
  await waitFor(() => expect(hook.result.current.initial.loading).toBe(false));
  return hook;
}

describe('useTeamGroups', () => {
  it('loads the initial page and keeps the global statistics supplied by the API', async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useTeamGroups());

    expect(result.current.initial).toEqual({ loading: true, error: false });
    expect(result.current.data).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/team/groups', {
      signal: expect.any(AbortSignal),
    });

    await act(async () => pending.resolve(apiResponse(makePage())));
    await waitFor(() => expect(result.current.initial.loading).toBe(false));
    expect(result.current.data).toEqual(makePage());
    expect(result.current.initial.error).toBe(false);
  });

  it.each(['http', 'network'])(
    'recovers from an initial %s error by reloading',
    async (failure) => {
      if (failure === 'http')
        fetchMock.mockResolvedValueOnce(apiResponse(null, 500));
      else
        fetchMock.mockRejectedValueOnce(new TypeError('Network unavailable'));
      const { result } = await loadHook();

      expect(result.current.initial.error).toBe(true);
      expect(result.current.data).toBeNull();

      await act(() => result.current.reload());
      expect(result.current.initial).toEqual({ loading: false, error: false });
      expect(result.current.data).toEqual(makePage());
    },
  );

  it('appends overlapping group pages without replacing teams already loaded', async () => {
    const original = makeGroup();
    const next = makeGroup('engineering');
    const duplicate = makeGroup(original.organization.id);
    duplicate.teams.items = [makeTeam('Stale preview')];
    const page = makePage([duplicate, next, next]);
    page.meta.page = 2;
    fetchMock
      .mockResolvedValueOnce(apiResponse(makePage([original])))
      .mockResolvedValueOnce(apiResponse(page));
    const { result } = await loadHook();

    await act(() => result.current.loadMoreGroups());

    expect(fetchMock).toHaveBeenLastCalledWith('/api/team/groups?page=2', {
      signal: expect.any(AbortSignal),
    });
    expect(result.current.data?.items).toEqual([original, next]);
    expect(result.current.data?.statistics).toEqual(page.statistics);
    expect(result.current.data?.meta.page).toBe(2);

    await act(() => result.current.loadMoreGroups());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('prevents concurrent requests for the next group page', async () => {
    const { result } = await loadHook();
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    let request!: Promise<void>;

    act(() => {
      request = result.current.loadMoreGroups();
      void result.current.loadMoreGroups();
    });
    expect(result.current.more.loading).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      pending.resolve(apiResponse(makePage([makeGroup('next')])));
      await request;
    });
    expect(result.current.more).toEqual({ loading: false, error: false });
  });

  it('keeps existing groups after an error and retries the same page', async () => {
    const { result } = await loadHook();
    fetchMock.mockResolvedValueOnce(apiResponse(null, 503));

    await act(() => result.current.loadMoreGroups());
    expect(result.current.more).toEqual({ loading: false, error: true });
    expect(result.current.data).toEqual(makePage());

    fetchMock.mockResolvedValueOnce(apiResponse(makePage([makeGroup('next')])));
    await act(() => result.current.loadMoreGroups());
    expect(result.current.more.error).toBe(false);
    expect(result.current.data?.items).toHaveLength(2);
    expect(fetchMock.mock.calls.slice(1).map(([url]) => url)).toEqual([
      '/api/team/groups?page=2',
      '/api/team/groups?page=2',
    ]);
  });

  it('loads teams only into their group, encodes the ID and deduplicates members of the page', async () => {
    const group = makeGroup('division/a & b');
    const untouched = makeGroup('other');
    const nextTeam = makeTeam('next-team');
    fetchMock.mockResolvedValueOnce(apiResponse(makePage([group, untouched])));
    const { result } = await loadHook();
    fetchMock.mockResolvedValueOnce(
      apiResponse({
        items: [group.teams.items[0], nextTeam, nextTeam],
        meta: { total: 6, page: 2, limit: 4, totalPages: 2 },
      }),
    );

    await act(() => result.current.loadMoreTeams(group));
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/team/groups/division%2Fa%20%26%20b/teams?page=2',
      { signal: expect.any(AbortSignal) },
    );
    expect(result.current.data?.items[0].teams.items).toEqual([
      group.teams.items[0],
      nextTeam,
    ]);
    expect(result.current.data?.items[1]).toEqual(untouched);
    expect(result.current.teamRequests[group.organization.id]).toEqual({
      loading: false,
      error: false,
    });

    await act(() =>
      result.current.loadMoreTeams(result.current.data!.items[0]),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('allows different groups to load concurrently while blocking duplicates for the same group', async () => {
    const groups = [makeGroup('first'), makeGroup('second')];
    fetchMock.mockResolvedValueOnce(apiResponse(makePage(groups)));
    const { result } = await loadHook();
    const pending = [deferred<Response>(), deferred<Response>()];
    fetchMock
      .mockReturnValueOnce(pending[0].promise)
      .mockReturnValueOnce(pending[1].promise);
    let requests!: Promise<void>[];

    act(() => {
      requests = groups.map((group) => result.current.loadMoreTeams(group));
      void result.current.loadMoreTeams(groups[0]);
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.current.teamRequests.first.loading).toBe(true);
    expect(result.current.teamRequests.second.loading).toBe(true);

    await act(async () => {
      pending.forEach((request, index) =>
        request.resolve(
          apiResponse({
            items: [makeTeam(`team-${index}`)],
            meta: { ...groups[index].teams.meta, page: 2 },
          }),
        ),
      );
      await Promise.all(requests);
    });
    expect(
      result.current.data?.items.map((group) => group.teams.items.length),
    ).toEqual([2, 2]);
  });

  it('keeps a failed team request local to its group and allows retrying', async () => {
    const group = makeGroup();
    const { result } = await loadHook();
    fetchMock.mockRejectedValueOnce(new TypeError('Offline'));

    await act(() => result.current.loadMoreTeams(group));
    expect(result.current.teamRequests[group.organization.id].error).toBe(true);
    expect(result.current.initial.error).toBe(false);
    expect(result.current.data).toEqual(makePage());

    fetchMock.mockResolvedValueOnce(
      apiResponse({
        ...group.teams,
        items: [makeTeam('next')],
      }),
    );
    await act(() => result.current.loadMoreTeams(group));
    expect(result.current.teamRequests[group.organization.id].error).toBe(
      false,
    );
    expect(result.current.data?.items[0].teams.items).toHaveLength(2);
  });

  it.each(['groups', 'teams'])(
    'ignores a stale %s response after reloading',
    async (kind) => {
      const { result } = await loadHook();
      const pending = deferred<Response>();
      fetchMock.mockReturnValueOnce(pending.promise);
      let oldRequest!: Promise<void>;
      act(() => {
        oldRequest =
          kind === 'groups'
            ? result.current.loadMoreGroups()
            : result.current.loadMoreTeams(makeGroup());
      });
      const signal = fetchMock.mock.calls[1][1]!.signal!;

      await act(() => result.current.reload());
      expect(signal.aborted).toBe(true);
      await act(async () => {
        pending.resolve(
          apiResponse(
            kind === 'groups'
              ? makePage([makeGroup('stale')])
              : { ...makeGroup().teams, items: [makeTeam('stale')] },
          ),
        );
        await oldRequest;
      });

      expect(result.current.data).toEqual(makePage());
      expect(result.current.more).toEqual({ loading: false, error: false });
      expect(result.current.teamRequests).toEqual({});
    },
  );

  it('aborts the initial request when unmounted', async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    const { unmount } = renderHook(() => useTeamGroups());
    const signal = fetchMock.mock.calls[0][1]!.signal!;

    unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => pending.resolve(apiResponse(makePage())));
  });
});
