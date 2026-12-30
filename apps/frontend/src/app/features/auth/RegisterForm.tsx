'use client';

import Input from '@/components/input/Input';
import TemporaryPasswordField from './TemporaryPasswordField';
import {
  CheckCircleTwoTone,
  MailOutlined,
  PhoneOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import useAppNotification from '@/hooks/useAppNotification';
import Button from '@/components/button/Button';
import InputMessage from '@/components/input/InputMessage';
import ActionModal from '@/components/modal/ActionModal';
import MessageCard from '@/components/message-card/MessageCard';
import { organizationApi, userApi, type OrganizationList } from '@/lib/api';
import Select from '@/components/input/Select';

const PASSWORD_LENGTH = 12;

const PASSWORD_GROUPS = [
  'ABCDEFGHJKLMNPQRSTUVWXYZ',
  'abcdefghijkmnopqrstuvwxyz',
  '23456789',
  '!@#$%',
];

// The backend requires an uppercase letter, a lowercase letter, a digit and a
// symbol, so one character of each group is guaranteed before shuffling.
function generatePassword(): string {
  const characters = PASSWORD_GROUPS.join('');
  const randomValues = new Uint32Array(PASSWORD_LENGTH * 2);

  crypto.getRandomValues(randomValues);

  const password = [
    ...PASSWORD_GROUPS.map(
      (group, index) => group[randomValues[index] % group.length],
    ),
    ...Array.from(
      randomValues.slice(PASSWORD_GROUPS.length, PASSWORD_LENGTH),
      (value) => characters[value % characters.length],
    ),
  ];

  for (let index = password.length - 1; index > 0; index--) {
    const swapIndex = randomValues[PASSWORD_LENGTH + index] % (index + 1);
    [password[index], password[swapIndex]] = [
      password[swapIndex],
      password[index],
    ];
  }

  return password.join('');
}

// French numbers only: 06 12 34 56 78, +33 6 12 34 56 78 or 0033 6 12 34 56 78.
const FRENCH_PHONE_PATTERN = /^(?:0|\+33|0033)([1-9]\d{8})$/;

function normalizePhone(phone: string): string {
  return phone.replace(/[\s.-]/g, '');
}

// The backend expects the international format (+33612345678).
function toInternationalPhone(phone: string): string {
  const match = FRENCH_PHONE_PATTERN.exec(normalizePhone(phone));

  return match ? `+33${match[1]}` : phone;
}

export default function RegisterForm() {
  const t = useTranslations('RegisterPage');
  const common = useTranslations('Common');
  type FormErrors = Partial<Record<keyof typeof formData | 'names', string>>;

  const [errors, setErrors] = useState<FormErrors>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [organizations, setOrganizations] = useState<OrganizationList['items']>(
    [],
  );
  const [organizationId, setOrganizationId] = useState('');

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    password: '',
  });

  const { notify } = useAppNotification();

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const validateForm = (): boolean => {
    let isValid = true;
    const nextErrors: FormErrors = {};

    const lettersOnly = /^\p{L}+$/u;

    const firstName = formData.firstName.trim();
    const lastName = formData.lastName.trim();
    const phone = normalizePhone(formData.phone);
    const email = formData.email.trim();

    if (!lastName && !firstName) {
      nextErrors.names = t('validation.namesRequired');
      isValid = false;
    } else {
      if (!firstName) {
        nextErrors.firstName = t('validation.firstNameRequired');
        isValid = false;
      } else if (!lettersOnly.test(firstName)) {
        nextErrors.firstName = t('validation.firstNameLettersOnly');
        isValid = false;
      }

      if (!lastName) {
        nextErrors.lastName = t('validation.lastNameRequired');
        isValid = false;
      } else if (!lettersOnly.test(lastName)) {
        nextErrors.lastName = t('validation.lastNameLettersOnly');
        isValid = false;
      }
    }

    if (!phone) {
      nextErrors.phone = t('validation.phoneRequired');
      isValid = false;
    } else if (!FRENCH_PHONE_PATTERN.test(phone)) {
      nextErrors.phone = t('validation.phoneInvalid');
      isValid = false;
    }

    if (!email) {
      nextErrors.email = t('validation.emailRequired');
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = t('validation.emailInvalid');
      isValid = false;
    }

    setErrors(nextErrors);
    return isValid;
  };

  const handleFormFocus = () => {
    if (formData.password) return;

    const password = generatePassword();

    setFormData((previous) => ({
      ...previous,
      password,
    }));
  };

  const handleCopyPassword = async () => {
    if (!formData.password) return;

    try {
      await navigator.clipboard.writeText(formData.password);
      notify('success', {
        title: t('notifications.passwordCopiedTitle'),
        description: t('notifications.passwordCopiedDescription'),
      });
    } catch {
      notify('error', {
        title: t('notifications.passwordCopyFailedTitle'),
        description: t('notifications.passwordCopyFailedDescription'),
      });
    }
  };

  const showModal = () => {
    setIsModalOpen(true);
  };

  const resetForAnotherAccount = () => {
    setFormData({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      password: '',
    });
    setOrganizationId('');
    setErrors({});
    setIsModalOpen(false);
  };

  const handleCreateAnother = () => {
    resetForAnotherAccount();
  };

  const handleCloseAccountModal = () => {
    setIsModalOpen(false);
  };

  const handleSubmit: React.SubmitEventHandler<HTMLFormElement> = async (
    event,
  ) => {
    event.preventDefault();

    if (isSubmitting || !validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const { success, message } = await userApi.create({
        firstname: formData.firstName.trim(),
        lastname: formData.lastName.trim(),
        phone: toInternationalPhone(formData.phone),
        email: formData.email.trim(),
        password: formData.password,
      });

      if (!success) {
        notify('error', {
          title: t('notifications.createFailedTitle'),
          description: t('notifications.createFailedDescription', {
            code: message ?? 'unknown_error',
          }),
        });
        return;
      }

      showModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    let isCancelled = false;

    organizationApi
      .getAll()
      .then(({ items }) => {
        if (!isCancelled) setOrganizations(items);
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <form
      onSubmit={handleSubmit}
      onFocus={handleFormFocus}
      autoComplete="off"
      noValidate
      className="register-form"
    >
      <div className="register-form__name-group">
        <div className="register-form__name-fields">
          <Input
            id="firstName"
            name="firstName"
            label={common('firstName')}
            type="text"
            placeholder={t('placeholders.firstName')}
            icon={<UserOutlined />}
            required
            value={formData.firstName}
            error={errors.firstName}
            onChange={(event) =>
              updateField('firstName', event.currentTarget.value)
            }
            aria-invalid={Boolean(errors.firstName || errors.names)}
            aria-describedby={
              errors.names
                ? 'names-error'
                : errors.firstName
                  ? 'firstName-error'
                  : undefined
            }
          ></Input>
          <Input
            id="lastName"
            name="lastName"
            label={common('lastName')}
            type="text"
            placeholder={t('placeholders.lastName')}
            icon={<UserOutlined />}
            required
            value={formData.lastName}
            error={errors.lastName}
            onChange={(event) =>
              updateField('lastName', event.currentTarget.value)
            }
            aria-invalid={Boolean(errors.lastName || errors.names)}
            aria-describedby={
              errors.names
                ? 'names-error'
                : errors.lastName
                  ? 'lastName-error'
                  : undefined
            }
          ></Input>
        </div>
        <InputMessage type="error" message={errors.names} id="names-error" />
      </div>
      <Select
        id="organization"
        name="organization"
        label={common('organization')}
        placeholder={t('placeholders.organization')}
        value={organizationId}
        onChange={setOrganizationId}
        options={organizations.map((organization) => ({
          value: organization.id,
          label: organization.name,
        }))}
      />
      <Input
        id="phone"
        name="phone"
        label={common('phone')}
        type="text"
        placeholder={t('placeholders.phone')}
        icon={<PhoneOutlined />}
        required
        value={formData.phone}
        error={errors.phone}
        onChange={(event) => updateField('phone', event.currentTarget.value)}
        aria-invalid={Boolean(errors.phone)}
        aria-describedby={errors.phone ? 'phone-error' : undefined}
      ></Input>
      <Input
        id="email"
        name="email"
        label={common('email')}
        type="email"
        placeholder={t('placeholders.email')}
        icon={<MailOutlined />}
        required
        value={formData.email}
        error={errors.email}
        onChange={(event) => updateField('email', event.currentTarget.value)}
        aria-invalid={Boolean(errors.email)}
        aria-describedby={errors.email ? 'email-error' : undefined}
      ></Input>
      <TemporaryPasswordField
        key={formData.password}
        id="register-password"
        value={formData.password}
        onCopy={handleCopyPassword}
        message={formData.password ? t('temporaryPasswordHelp') : undefined}
      />
      <Button type="submit" className="full-width" disabled={isSubmitting}>
        {t('createAccount')}
      </Button>
      <ActionModal
        open={isModalOpen}
        onClose={handleCloseAccountModal}
        icon={
          <CheckCircleTwoTone
            twoToneColor={[
              'var(--color-success)',
              'var(--color-card-background)',
            ]}
            style={{ fontSize: '35px' }}
          />
        }
        title={t('success.title')}
        description={t('success.description', {
          firstName: formData.firstName,
          lastName: formData.lastName,
        })}
        primaryAction={{
          label: common('done'),
          onClick: handleCloseAccountModal,
        }}
        secondaryAction={{
          label: t('success.createAnother'),
          onClick: handleCreateAnother,
        }}
      >
        <TemporaryPasswordField
          key={formData.password}
          id="account-created-password"
          value={formData.password}
          wrapperClassName="account-created-modal__password-field"
          onCopy={handleCopyPassword}
        />

        <MessageCard
          type="warning"
          title={t('success.savePasswordTitle')}
          message={t('success.savePasswordDescription')}
        />

        <InputMessage
          type="info"
          message={t('success.passwordChangeRequired')}
          id="account-created-password-info"
        />
      </ActionModal>
    </form>
  );
}
