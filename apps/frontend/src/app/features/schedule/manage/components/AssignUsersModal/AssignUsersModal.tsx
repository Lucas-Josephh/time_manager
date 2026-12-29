import { useRef, useState } from 'react';
import { Select } from 'antd';
import { useTranslations } from 'next-intl';
import { useApiQuery } from '@/hooks/useApiQuery';
import { fullName, scheduleApi, type Schedule } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { AssignModal } from '../AssignModal/AssignModal';

/** Give a schedule to users, searched by name on the server. */
export function AssignUsersModal({
  schedule,
  onClose,
  onAssigned,
}: {
  schedule: Schedule;
  onClose: () => void;
  onAssigned: () => void;
}) {
  const t = useTranslations('SchedulePage');
  const isAdmin = authClient.useSession().data?.user.isAdmin;
  const [users, setUsers] = useState<{ value: string; label: string }[]>([]);
  const [search, setSearch] = useState('');
  const typing = useRef<number>(undefined);
  const { data, error, isLoading } = useApiQuery(`users:${search}`, () =>
    scheduleApi.assignableUsers({ name: search || undefined }),
  );

  // One request per pause in typing: the API bans bursts.
  const handleSearch = (name: string) => {
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => setSearch(name.trim()), 300);
  };

  return (
    <AssignModal
      schedule={schedule}
      userIds={users.map(({ value }) => value)}
      title={t('assign.title', { name: schedule.name })}
      okText={t('assign.submit')}
      cancelText={t('editor.cancel')}
      success={t('assign.success', { count: users.length })}
      onCancel={onClose}
      onAssigned={onAssigned}
    >
      <label className="assign-modal__field">
        <span className="assign-modal__label">{t('assign.users')}</span>
        <Select
          mode="multiple"
          labelInValue
          value={users}
          onChange={setUsers}
          loading={isLoading}
          status={error ? 'error' : undefined}
          placeholder={t(error ? 'loadError' : 'assign.usersPlaceholder')}
          showSearch={{ filterOption: false, onSearch: handleSearch }}
          options={data?.items.map((user) => ({
            value: user.id,
            label: fullName(user),
          }))}
        />
        {!isAdmin && (
          <span className="assign-modal__hint">{t('assign.usersHint')}</span>
        )}
      </label>
    </AssignModal>
  );
}
