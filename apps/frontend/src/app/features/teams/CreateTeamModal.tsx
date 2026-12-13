'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, UserRoundGroup, X } from 'lucide-react';
import ActionModal from '@/components/modal/ActionModal';
import Button from '@/components/button/Button';
import { Card } from '@/components/card/card';
import Input from '@/components/input/Input';
import UserSummary from '@/components/userSummary/UserSummary';
import { Person } from './TeamsView';
import FieldSelect from '@/components/input/FieldSelect';

type CreateTeamModalProps = {
  open: boolean;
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
  // const [managerId, setManagerId] = useState<string | null>(null);
  const [organisationId, setOrganisationId] = useState<string>('');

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

  const resetForm = () => {
    setFormData({
      name: '',
    });

    setSelectedManager(undefined);
    setSelectedEmployees([]);
    setIsEmployeeSelectVisible(false);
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
          organisationId: organisationId,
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

    setSubmitError(null);

    setIsSubmitting(true);

    await createTeam();
  };

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();

    async function loadEmployees() {
      setIsLoadingEmployees(true);
      setEmployeesError(null);
      setEmployeesWithoutTeam([]);

      try {
        const response = await fetch('/api/team/available-users?usage=member', {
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
            firstName: employee.firstname,
            lastName: employee.lastname,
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
  }, [open, t]);

  return (
    <ActionModal
      open={open}
      onClose={handleClose}
      icon={<UserRoundGroup />}
      title="Create team"
      description="Enter the team's details to create one."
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
        {selectedManager ? (
          <Card className="teams-form_employee-card">
            <UserSummary
              userName={`${selectedManager.firstName} ${selectedManager.lastName}`}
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
              label: `${employee.firstName} ${employee.lastName}`,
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
              label: `${employee.firstName} ${employee.lastName}`,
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
              userName={`${employee.firstName} ${employee.lastName}`}
            />
            <Button
              icon={X}
              className="teams-form_employee-card-close"
              aria-label={t('removeEmployee', {
                firstName: employee.firstName,
                lastName: employee.lastName,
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
