import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import './EmptyState.scss';

type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description: string;
  actions?: ReactNode;
};

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state_icon" aria-hidden="true">
          <Icon size={48} />
        </div>
      )}
      <h2>{title}</h2>
      <p>{description}</p>
      {actions && <div className="empty-state_actions">{actions}</div>}
    </div>
  );
}
