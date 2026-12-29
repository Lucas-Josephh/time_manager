import { useState } from 'react';
import { Alert, Checkbox, Pagination } from 'antd';
import { useTranslations } from 'next-intl';
import { useApiQuery } from '@/hooks/useApiQuery';
import { fullName, scheduleApi, type Schedule } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { AssignModal } from '../AssignModal/AssignModal';
import './ApplyVersionModal.scss';

/** Pick who moves from an edited schedule to its new version. */
export function ApplyVersionModal({
  previous,
  version,
  onDone,
}: {
  previous: Schedule;
  version: Schedule;
  onDone: () => void;
}) {
  const t = useTranslations('SchedulePage.apply');
  const user = authClient.useSession().data?.user;
  const [userIds, setUserIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const { data, error } = useApiQuery(`${previous.id}:${page}`, () =>
    scheduleApi.assignedUsers(previous.id, { page }),
  );
  const total = data?.meta.total ?? 0;
  const count = userIds.length;

  // Managers may not assign a schedule to themselves.
  const isSelectable = (id: string) => user?.isAdmin || id !== user?.id;
  const add = (ids: string[]) => setUserIds([...new Set([...userIds, ...ids])]);

  return (
    <AssignModal
      schedule={version}
      userIds={userIds}
      width={620}
      mask={{ closable: false }}
      title={t('title')}
      okText={t('submit', { count })}
      cancelText={t('later')}
      success={t('success', { count })}
      onCancel={onDone}
      onAssigned={onDone}
    >
      <p className="apply-version__intro">
        {t('intro', { count: total, name: previous.name })}
      </p>
      <div className="assign-modal__field">
        <div className="apply-version__list-head">
          <span className="assign-modal__label">
            {t('selected', { selected: count, total })}
          </span>
          <span className="apply-version__bulk">
            <button
              type="button"
              onClick={() =>
                add(
                  (data?.items ?? []).map(({ id }) => id).filter(isSelectable),
                )
              }
            >
              {t('selectPage')}
            </button>
            <button
              type="button"
              disabled={count === 0}
              onClick={() => setUserIds([])}
            >
              {t('selectNone')}
            </button>
          </span>
        </div>
        {error ? (
          <Alert type="error" showIcon title={t('loadError')} />
        ) : (
          <ul className="apply-version__list">
            {data?.items.map((assigned) => (
              <li key={assigned.id}>
                <Checkbox
                  checked={userIds.includes(assigned.id)}
                  disabled={!isSelectable(assigned.id)}
                  onChange={({ target }) =>
                    target.checked
                      ? add([assigned.id])
                      : setUserIds(userIds.filter((id) => id !== assigned.id))
                  }
                >
                  <span className="apply-version__name">
                    {fullName(assigned)}
                  </span>
                </Checkbox>
              </li>
            ))}
          </ul>
        )}
        <Pagination
          size="small"
          align="end"
          hideOnSinglePage
          showSizeChanger={false}
          current={page}
          total={total}
          onChange={setPage}
        />
      </div>
    </AssignModal>
  );
}
