'use client';

import PageHeader from '@/components/pageHeader/PageHeader';
import './TeamsView.scss';
import { BuildingComplex, Plus, UserRoundGroup } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CloseCircleOutlined, LoadingOutlined } from '@ant-design/icons';
import StatusView from '@/components/loading/StatusView';
import { useTranslations } from 'next-intl';
import Button from '@/components/button/Button';
import CreateTeamModal from './CreateTeamModal';
import TeamCard from './TeamCard';
import TeamsStatistics from './TeamsStatistics';
import { authClient } from '@/lib/auth-client';
import EmptyState from '@/components/emptyState/EmptyState';
import CreateOrganizationModal from './CreateOrganizationModal';
import { useTeamGroups } from './useTeamGroups';
import type { Organization } from './team-grouping';
export type { Organization, Person } from './team-grouping';

export default function TeamsView() {
  const t = useTranslations('TeamsPage');
  const navigation = useTranslations('Navigation');
  const organizationsTranslations = useTranslations('OrganizationsPage');

  const { data: session, isPending: isSessionLoading } =
    authClient.useSession();

  const {
    data,
    initial,
    more,
    teamRequests,
    reload,
    loadMoreGroups,
    loadMoreTeams,
  } = useTeamGroups();
  const teamGroups = data?.items ?? [];
  const statistics = data?.statistics;
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoadingOrganizations, setIsLoadingOrganizations] = useState(true);
  const [organizationsError, setOrganizationsError] = useState(false);
  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);
  const [isCreateOrganizationModalOpen, setIsCreateOrganizationModalOpen] =
    useState(false);

  const user = session?.user;
  const canCreateTeam = Boolean(user?.isAdmin || user?.isOrganizationManager);
  const canCreateOrganization = Boolean(user?.isAdmin);
  const hasEligibleOrganization = organizations.length > 0;
  const hasNoTeams = (statistics?.teamCount ?? 0) === 0;
  const needsOrganizations = canCreateTeam || canCreateOrganization;
  const isLoading =
    isSessionLoading ||
    initial.loading ||
    (needsOrganizations && isLoadingOrganizations);
  const hasError = initial.error || (needsOrganizations && organizationsError);
  const showCreateOrganizationEmptyState =
    canCreateOrganization && !hasEligibleOrganization;
  const canCreateTeamInOrganization = canCreateTeam && hasEligibleOrganization;
  const showHeaderCreateTeamButton =
    !isLoading && !hasError && !hasNoTeams && canCreateTeamInOrganization;

  const showCreateTeamModal = () => {
    setIsCreateTeamModalOpen(true);
  };

  const handleCloseTeamModal = () => {
    setIsCreateTeamModalOpen(false);
  };

  const showCreateOrganizationModal = () => {
    setIsCreateOrganizationModalOpen(true);
  };

  const handleCloseOrganizationModal = () => {
    setIsCreateOrganizationModalOpen(false);
  };

  const loadOrganizations = useCallback(
    (signal?: AbortSignal) => {
      return fetch('/api/organizations?all=true&manageable=true', { signal })
        .then((response) => {
          if (!response.ok) {
            throw new Error(organizationsTranslations('loadFailed'));
          }

          return response.json();
        })
        .then((result) => {
          if (!signal?.aborted) {
            setOrganizations(result.data.items);
          }
        })
        .catch(() => {
          if (!signal?.aborted) {
            setOrganizationsError(true);
          }
        })
        .finally(() => {
          if (!signal?.aborted) {
            setIsLoadingOrganizations(false);
          }
        });
    },
    [organizationsTranslations],
  );

  const handleTeamCreated = () => {
    void reload();
  };

  const handleOrganizationCreated = async () => {
    setIsLoadingOrganizations(true);
    setOrganizationsError(false);

    await loadOrganizations();
  };

  useEffect(() => {
    if (isSessionLoading || !needsOrganizations) return;

    const controller = new AbortController();

    void loadOrganizations(controller.signal);

    return () => controller.abort();
  }, [isSessionLoading, needsOrganizations, loadOrganizations]);

  return (
    <div className="teams-view">
      <PageHeader
        title={navigation('teams')}
        subtitle={t('subtitle')}
        actions={
          showHeaderCreateTeamButton ? (
            <Button icon={Plus} onClick={showCreateTeamModal}>
              {t('createTeam.title')}
            </Button>
          ) : undefined
        }
      />
      <CreateTeamModal
        open={isCreateTeamModalOpen}
        organizations={organizations}
        onClose={handleCloseTeamModal}
        onCreated={handleTeamCreated}
      />
      {isLoading ? (
        <StatusView
          status="loading"
          message={t('loading')}
          icon={LoadingOutlined}
        />
      ) : hasError ? (
        <StatusView
          status="error"
          message={t('loadFailed')}
          icon={CloseCircleOutlined}
        />
      ) : hasNoTeams ? (
        showCreateOrganizationEmptyState ? (
          <>
            <EmptyState
              icon={BuildingComplex}
              title={t('noOrganizations.title')}
              description={t('noOrganizations.description')}
              actions={
                <Button icon={Plus} onClick={showCreateOrganizationModal}>
                  {organizationsTranslations('createOrganization.title')}
                </Button>
              }
            ></EmptyState>
            <CreateOrganizationModal
              open={isCreateOrganizationModalOpen}
              onClose={handleCloseOrganizationModal}
              onCreated={handleOrganizationCreated}
            ></CreateOrganizationModal>
          </>
        ) : (
          <EmptyState
            icon={UserRoundGroup}
            title={t('noTeams.title')}
            description={
              canCreateTeamInOrganization
                ? t('noTeams.createDescription')
                : t('noTeams.managedDescription')
            }
            actions={
              canCreateTeamInOrganization ? (
                <Button icon={Plus} onClick={showCreateTeamModal}>
                  {t('createTeam.title')}
                </Button>
              ) : undefined
            }
          ></EmptyState>
        )
      ) : (
        <>
          <TeamsStatistics
            teamCount={statistics?.teamCount ?? 0}
            employeesCount={statistics?.employeesCount ?? 0}
            departmentCount={statistics?.departmentCount ?? 0}
            workingNowCount={statistics?.workingNowCount ?? 0}
            membersCount={statistics?.membersCount ?? 0}
            isAdmin={Boolean(user?.isAdmin)}
          />
          <div className="teams-groups">
            {teamGroups.map((group) => (
              <section
                key={group.organization.id}
                className="teams-group"
                aria-labelledby={`team-group-${group.organization.id}`}
              >
                <h2
                  id={`team-group-${group.organization.id}`}
                  className="teams-group_heading"
                >
                  <BuildingComplex size={18} aria-hidden="true" />
                  <span>{group.organization.name}</span>
                  <span className="teams-group_count">
                    {t('groupTeamsCount', { count: group.teams.meta.total })}
                  </span>
                </h2>
                <div className="teams-list">
                  {group.teams.items.map((team) => (
                    <TeamCard
                      key={team.id}
                      name={team.name}
                      organizationName={
                        team.organizationId !== group.organization.id
                          ? team.organization.name
                          : undefined
                      }
                      membersCount={team.membersCount}
                      members={team.members}
                      manager={team.manager}
                      workingNowCount={team.workingNowCount}
                      workedMinutesThisWeek={team.workedMinutesThisWeek}
                    />
                  ))}
                </div>
                {group.teams.meta.page < group.teams.meta.totalPages && (
                  <div className="teams-load-more">
                    {teamRequests[group.organization.id]?.error && (
                      <p role="alert">{t('loadMoreTeamsFailed')}</p>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => void loadMoreTeams(group)}
                      disabled={teamRequests[group.organization.id]?.loading}
                      aria-busy={
                        teamRequests[group.organization.id]?.loading ||
                        undefined
                      }
                    >
                      {teamRequests[group.organization.id]?.loading
                        ? t('loadingMore')
                        : teamRequests[group.organization.id]?.error
                          ? t('retry')
                          : t('loadMoreTeams', {
                              count: Math.min(
                                group.teams.meta.limit,
                                group.teams.meta.total -
                                  group.teams.items.length,
                              ),
                            })}
                    </Button>
                  </div>
                )}
              </section>
            ))}
          </div>
          {data && data.meta.page < data.meta.totalPages && (
            <div className="teams-load-more">
              {more.error && <p role="alert">{t('loadMoreGroupsFailed')}</p>}
              <Button
                variant="secondary"
                onClick={() => void loadMoreGroups()}
                disabled={more.loading}
                aria-busy={more.loading || undefined}
              >
                {more.loading
                  ? t('loadingMore')
                  : more.error
                    ? t('retry')
                    : t('loadMoreGroups', {
                        count: Math.min(
                          data.meta.limit,
                          data.meta.total - teamGroups.length,
                        ),
                      })}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
