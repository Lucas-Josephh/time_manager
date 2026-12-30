'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, UserRoundGroup, X } from 'lucide-react';
import ActionModal from '@/components/modal/ActionModal';
import Button from '@/components/button/Button';
import { Card } from '@/components/card/Card';
import Input from '@/components/input/Input';
import UserSummary from '@/components/userSummary/UserSummary';
import type { Organization, Person } from './TeamsView';
import FieldSelect from '@/components/input/FieldSelect';

type CreateTeamModalProps = {
  open: boolean;
  organizations: Organization[];
  onClose: () => void;
  onCreated: () => void;
};

type AvailableEmployeesResponse = {
  success: boolean;
  data: {
    id: string;
    firstname: string;
    lastname: string;
  }[];
};

export default function CreateTeamModal({
  open,
  organizations,
  onClose,
  onCreated,
}: CreateTeamModalProps) {
  const t = useTranslations('TeamsPage.createTeam');
  const [isEmployeeSelectVisible, setIsEmployeeSelectVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [employeesError, setEmployeesError] = useState<string | null>(null);
  const [employeesWithoutTeam, setEmployeesWithoutTeam] = useState<Person[]>(
    [],
  );
  const [selectedManager, setSelectedManager] = useState<Person>();
  const [selectedEmployees, setSelectedEmployees] = useState<Person[]>([]);
  const [organizationId, setOrganizationId] = useState<string>('');
  const selectedOrganizationId =
    organizationId || (organizations.length === 1 ? organizations[0].id : '');

  const [formData, setFormData] = useState({
    name: '',
  });

  // Personnes qui ne sont pas déjà membres de l’équipe
  const availableManagers = employeesWithoutTeam.filter(
    (employee) =>
      !selectedEmployees.some((selected) => selected.id === employee.id),
  );

  // Même liste, en excluant aussi le manager sélectionné
  const availableEmployees = availableManagers.filter(
    (employee) => employee.id !== selectedManager?.id,
  );

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSelectManager = (employeeId: string) => {
    const employee = availableManagers.find(
      (person) => person.id === employeeId,
    );

    if (!employee) return;

    setSelectedManager(employee);
  };

  const handleAddEmployee = (employeeId: string) => {
    const employee = availableEmployees.find(
      (person) => person.id === employeeId,
    );

    if (!employee) return;

    // Double check to see if the employee is already selected
    setSelectedEmployees((previous) =>
      previous.some((person) => person.id === employeeId)
        ? previous
        : [...previous, employee],
    );

    setIsEmployeeSelectVisible(false);
  };

  const handleRemoveEmployee = (employeeId: string) => {
    setSelectedEmployees((previous) =>
      previous.filter((employee) => employee.id !== employeeId),
    );
    setIsEmployeeSelectVisible(false);
  };

  const handleSelectOrganization = (value: string) => {
    setOrganizationId(value);
    setSelectedManager(undefined);
    setSelectedEmployees([]);
    setEmployeesWithoutTeam([]);
    setEmployeesError(null);
    setIsEmployeeSelectVisible(false);
    setSubmitError(null);
  };

  const resetForm = () => {
    setFormData({
      name: '',
    });

    setSelectedManager(undefined);
    setOrganizationId('');
    setSelectedEmployees([]);
    setIsEmployeeSelectVisible(false);
    setEmployeesWithoutTeam([]);
    setEmployeesError(null);
    setIsLoadingEmployees(false);
    setSubmitError(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;

    resetForm();
    onClose();
  };

  async function createTeam() {
    try {
      const response = await fetch('/api/team', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          managerId: selectedManager?.id ?? null,
          organizationId: selectedOrganizationId,
          memberIds: selectedEmployees.map((employee) => employee.id),
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create the team.');
      }

      onCreated();
      resetForm();
      onClose();
    } catch {
      setSubmitError(t('createFailed'));
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const name = formData.name.trim();

    if (!name) {
      setSubmitError(t('validation.nameRequired'));
      return;
    }

    if (name.length > 255) {
      setSubmitError(t('validation.nameTooLong'));
      return;
    }

    if (!organizations.some(({ id }) => id === selectedOrganizationId)) {
      setSubmitError(t('validation.organizationRequired'));
      return;
    }

    setSubmitError(null);

    setIsSubmitting(true);

    await createTeam();
  };

  useEffect(() => {
    if (!open || !selectedOrganizationId) return;

    const controller = new AbortController();

    async function loadEmployees() {
      setIsLoadingEmployees(true);
      setEmployeesError(null);
      setEmployeesWithoutTeam([]);

      try {
        const query = new URLSearchParams({
          usage: 'member',
          organizationId: selectedOrganizationId,
        });
        const response = await fetch(`/api/team/available-users?${query}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = (await response.json()) as AvailableEmployeesResponse;

        if (controller.signal.aborted) return;

        setEmployeesWithoutTeam(
          result.data.map((employee) => ({
            id: employee.id,
            firstname: employee.firstname,
            lastname: employee.lastname,
            image: null,
          })),
        );
      } catch {
        if (!controller.signal.aborted) {
          setEmployeesError(t('loadEmployeesFailed'));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingEmployees(false);
        }
      }
    }

    void loadEmployees();

    return () => controller.abort();
  }, [open, selectedOrganizationId, t]);

  return (
    <ActionModal
      open={open}
      onClose={handleClose}
      icon={<UserRoundGroup />}
      title={t('title')}
      description={t('description')}
      primaryAction={{
        label: t('create'),
        onClick: handleSubmit,
        disabled: isSubmitting,
      }}
      secondaryAction={{
        label: t('cancel'),
        onClick: handleClose,
        disabled: isSubmitting,
      }}
    >
      <form className="teams-form">
        <Input
          id="name"
          name="name"
          label={t('nameLabel')}
          type="text"
          placeholder={t('namePlaceholder')}
          required
          value={formData.name}
          onChange={(event) => updateField('name', event.currentTarget.value)}
        ></Input>
        <FieldSelect
          id="team-organization"
          label={t('organizationLabel')}
          placeholder={t('selectOrganization')}
          value={selectedOrganizationId || undefined}
          options={organizations.map((organization) => ({
            label: organization.name,
            value: organization.id,
          }))}
          onChange={handleSelectOrganization}
          disabled={isSubmitting}
        />
        {selectedManager ? (
          <Card className="teams-form_employee-card">
            <UserSummary
              firstName={selectedManager.firstname}
              lastName={selectedManager.lastname}
            />
            <Button
              icon={X}
              className="teams-form_employee-card-close"
              aria-label={t('removeManager')}
              onClick={() => setSelectedManager(undefined)}
            />
          </Card>
        ) : (
          <FieldSelect
            id="manager"
            label={t('managerLabel')}
            placeholder={t('selectManager')}
            options={availableManagers.map((employee) => ({
              label: `${employee.firstname} ${employee.lastname}`,
              value: employee.id,
            }))}
            onChange={handleSelectManager}
            loading={isLoadingEmployees}
            disabled={isLoadingEmployees || employeesError !== null}
          />
        )}

        <Button
          variant="secondary"
          icon={Plus}
          style={{ alignSelf: 'flex-start' }}
          onClick={() => setIsEmployeeSelectVisible(true)}
          disabled={availableEmployees.length === 0}
        >
          {t('addEmployee')}
        </Button>
        {isEmployeeSelectVisible && (
          <FieldSelect
            id="employee"
            placeholder={t('selectEmployee')}
            options={availableEmployees.map((employee) => ({
              label: `${employee.firstname} ${employee.lastname}`,
              value: employee.id,
            }))}
            onChange={handleAddEmployee}
            loading={isLoadingEmployees}
            disabled={isLoadingEmployees || employeesError !== null}
          />
        )}
        {employeesError && (
          <p role="alert" className="input-message input-message--error">
            {employeesError}
          </p>
        )}
        {selectedEmployees.map((employee) => (
          <Card key={employee.id} className="teams-form_employee-card">
            <UserSummary
              firstName={employee.firstname}
              lastName={employee.lastname}
            />
            <Button
              icon={X}
              className="teams-form_employee-card-close"
              aria-label={t('removeEmployee', {
                firstName: employee.firstname,
                lastName: employee.lastname,
              })}
              onClick={() => handleRemoveEmployee(employee.id)}
            />
          </Card>
        ))}
        {submitError && (
          <p role="alert" className="input-message input-message--error">
            {submitError}
          </p>
        )}
      </form>
    </ActionModal>
  );
}
