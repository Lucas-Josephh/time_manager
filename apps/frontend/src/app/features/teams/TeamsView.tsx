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

export type Person = {
  id: string;
  firstname: string;
  lastname: string;
  image: string | null;
};

type Team = {
  id: string;
  name: string;
  organizationId: string;
  organization: Organization;
  manager: Person | null;
  members: Person[];
  workingNowCount: number;
  workedMinutesThisWeek: number;
};

export type Organization = {
  id: string;
  name: string;
};

export type PersonResponse = {
  success: boolean;
  data: {
    items: Team[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
};

export type TeamsResponse = {
  success: boolean;
  data: {
    items: Team[];
    statistics: {
      workingNowCount: number;
      membersCount: number;
    };
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
};

export default function TeamsView() {
  const t = useTranslations('TeamsPage');
  const navigation = useTranslations('Navigation');
  const organizationsTranslations = useTranslations('OrganizationsPage');

  const { data: session, isPending: isSessionLoading } =
    authClient.useSession();

  const [teams, setTeams] = useState<Team[]>([]);
  const [teamCount, setTeamCount] = useState(0);
  const [statistics, setStatistics] = useState({
    workingNowCount: 0,
    membersCount: 0,
  });
  const [isLoadingTeams, setIsLoadingTeams] = useState(true);
  const [teamsError, setTeamsError] = useState(false);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoadingOrganizations, setIsLoadingOrganizations] = useState(true);
  const [organizationsError, setOrganizationsError] = useState(false);
  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);
  const [isCreateOrganizationModalOpen, setIsCreateOrganizationModalOpen] =
    useState(false);

  const user = session?.user;
  const canCreateTeam = Boolean(user?.isAdmin || user?.isOrganizationManager);
  const canCreateOrganization = Boolean(
    user?.isAdmin || user?.isOrganizationManager,
  );
  const hasEligibleOrganization = organizations.length > 0;
  const hasNoTeams = teams.length === 0;
  const needsOrganizations = canCreateTeam || canCreateOrganization;
  const isLoading =
    isSessionLoading ||
    isLoadingTeams ||
    (needsOrganizations && isLoadingOrganizations);
  const hasError = teamsError || (needsOrganizations && organizationsError);
  const showCreateOrganizationEmptyState =
    canCreateOrganization && !hasEligibleOrganization;
  const canCreateTeamInOrganization = canCreateTeam && hasEligibleOrganization;
  const memberIds = teams.flatMap((team) =>
    team.members.map((member) => member.id),
  );
  const uniqueMemberIds = new Set(memberIds);
  const employeesCount = uniqueMemberIds.size;
  const departmentCount = new Set(teams.map((team) => team.organizationId))
    .size;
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

  const loadTeams = useCallback(
    (signal?: AbortSignal) => {
      return fetch('/api/team', { signal })
        .then((response) => {
          if (!response.ok) {
            throw new Error(t('loadFailed'));
          }

          return response.json() as Promise<TeamsResponse>;
        })
        .then((result) => {
          if (!signal?.aborted) {
            setTeams(result.data.items);
            setTeamCount(result.data.meta.total);
            setStatistics(result.data.statistics);
          }
        })
        .catch(() => {
          if (!signal?.aborted) {
            setTeamsError(true);
          }
        })
        .finally(() => {
          if (!signal?.aborted) {
            setIsLoadingTeams(false);
          }
        });
    },
    [t],
  );

  const loadOrganizations = useCallback(
    (signal?: AbortSignal) => {
      return fetch('/api/organizations?all=true', { signal })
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
    setIsLoadingTeams(true);
    setTeamsError(false);
    void loadTeams();
  };

  const handleOrganizationCreated = async () => {
    setIsLoadingOrganizations(true);
    setOrganizationsError(false);

    await loadOrganizations();
  };

  useEffect(() => {
    const controller = new AbortController();

    void loadTeams(controller.signal);

    return () => controller.abort();
  }, [loadTeams]);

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
            teamCount={teamCount}
            employeesCount={employeesCount}
            departmentCount={departmentCount}
            workingNowCount={statistics.workingNowCount}
            membersCount={statistics.membersCount}
            isAdmin={Boolean(user?.isAdmin)}
          />
          <div className="teams-list">
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                name={team.name}
                membersCount={team.members.length}
                members={team.members}
                manager={team.manager}
                workingNowCount={team.workingNowCount}
                workedMinutesThisWeek={team.workedMinutesThisWeek}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
