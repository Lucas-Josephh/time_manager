'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  appendUnique,
  type Page,
  type Team,
  type TeamGroup,
  type TeamGroupsPage,
} from './team-grouping';

type RequestState = { loading: boolean; error: boolean };

async function getPage<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return ((await response.json()) as { data: T }).data;
}

export function useTeamGroups() {
  const [data, setData] = useState<TeamGroupsPage | null>(null);
  const [initial, setInitial] = useState<RequestState>({
    loading: true,
    error: false,
  });
  const [more, setMore] = useState<RequestState>({
    loading: false,
    error: false,
  });
  const [teamRequests, setTeamRequests] = useState<
    Record<string, RequestState>
  >({});
  const controller = useRef<AbortController | null>(null);
  const loadingMore = useRef(false);
  const loadingTeams = useRef(new Set<string>());

  const loadInitial = useCallback((signal: AbortSignal) => {
    return getPage<TeamGroupsPage>('/api/team/groups', signal)
      .then((page) => {
        if (!signal.aborted) {
          setData(page);
          setInitial({ loading: false, error: false });
        }
      })
      .catch(() => {
        if (!signal.aborted) setInitial({ loading: false, error: true });
      });
  }, []);

  const reload = useCallback(async () => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    loadingMore.current = false;
    loadingTeams.current.clear();
    setInitial({ loading: true, error: false });
    setMore({ loading: false, error: false });
    setTeamRequests({});
    await loadInitial(request.signal);
  }, [loadInitial]);

  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    void loadInitial(request.signal);
    return () => controller.current?.abort();
  }, [loadInitial]);

  const loadMoreGroups = async () => {
    const signal = controller.current?.signal;
    if (
      !data ||
      !signal ||
      signal.aborted ||
      loadingMore.current ||
      data.meta.page >= data.meta.totalPages
    )
      return;
    loadingMore.current = true;
    setMore({ loading: true, error: false });
    try {
      const page = await getPage<TeamGroupsPage>(
        `/api/team/groups?page=${data.meta.page + 1}`,
        signal,
      );
      if (signal.aborted) return;
      setData(
        (current) =>
          current && {
            ...page,
            items: appendUnique(
              current.items,
              page.items,
              (group) => group.organization.id,
            ),
          },
      );
      setMore({ loading: false, error: false });
    } catch {
      if (!signal.aborted) setMore({ loading: false, error: true });
    } finally {
      if (!signal.aborted) loadingMore.current = false;
    }
  };

  const loadMoreTeams = async (group: TeamGroup) => {
    const id = group.organization.id;
    const signal = controller.current?.signal;
    if (
      !signal ||
      signal.aborted ||
      loadingTeams.current.has(id) ||
      group.teams.meta.page >= group.teams.meta.totalPages
    )
      return;
    loadingTeams.current.add(id);
    setTeamRequests((current) => ({
      ...current,
      [id]: { loading: true, error: false },
    }));
    try {
      const page = await getPage<Page<Team>>(
        `/api/team/groups/${encodeURIComponent(id)}/teams?page=${group.teams.meta.page + 1}`,
        signal,
      );
      if (signal.aborted) return;
      setData(
        (current) =>
          current && {
            ...current,
            items: current.items.map((item) =>
              item.organization.id === id
                ? {
                    ...item,
                    teams: {
                      ...page,
                      items: appendUnique(
                        item.teams.items,
                        page.items,
                        (team) => team.id,
                      ),
                    },
                  }
                : item,
            ),
          },
      );
      setTeamRequests((current) => ({
        ...current,
        [id]: { loading: false, error: false },
      }));
    } catch {
      if (!signal.aborted)
        setTeamRequests((current) => ({
          ...current,
          [id]: { loading: false, error: true },
        }));
    } finally {
      if (!signal.aborted) loadingTeams.current.delete(id);
    }
  };

  return {
    data,
    initial,
    more,
    teamRequests,
    reload,
    loadMoreGroups,
    loadMoreTeams,
  };
}
