'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BuildingComplexPlus } from 'lucide-react';
import ActionModal from '@/components/modal/ActionModal';
import Input from '@/components/input/Input';
import FieldSelect from '@/components/input/FieldSelect';
import InputMessage from '@/components/input/InputMessage';

type CreateOrganizationModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
};

export default function CreateOrganizationModal({
  open,
  onClose,
  onCreated,
}: CreateOrganizationModalProps) {
  const t = useTranslations('OrganizationsPage.createOrganization');
  const actions = useTranslations('TeamsPage.createTeam');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
  });

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
    });

    setSubmitError(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;

    resetForm();
    onClose();
  };

  async function createOrganization() {
    try {
      const response = await fetch('/api/organizations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          parentId: null,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create the organization.');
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

    await createOrganization();
  };

  return (
    <ActionModal
      open={open}
      onClose={handleClose}
      icon={<BuildingComplexPlus />}
      title={t('title')}
      description={t('description')}
      primaryAction={{
        label: actions('create'),
        onClick: handleSubmit,
        disabled: isSubmitting,
      }}
      secondaryAction={{
        label: actions('cancel'),
        onClick: handleClose,
        disabled: isSubmitting,
      }}
    >
      <form
        className="teams-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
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
          id="parent"
          label={t('parentLabel')}
          value="root"
          options={[
            {
              label: t('noParent'),
              value: 'root',
            },
          ]}
          disabled
        />
        <InputMessage type="info" message={t('rootOrganizationHelp')} />
      </form>
      {submitError && (
        <p role="alert" className="input-message input-message--error">
          {submitError}
        </p>
      )}
    </ActionModal>
  );
}
