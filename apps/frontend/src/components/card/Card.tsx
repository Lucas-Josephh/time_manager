import type { LucideIcon } from 'lucide-react';
import type { IconType } from 'react-icons';
import './Card.scss';

export function Card({
  children,
  className,
  title,
  subtitle,
  footer,
  icon: Icon,
  iconColor,
  element,
  type = 'info',
}: {
  children?: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  footer?: string;
  icon?: LucideIcon | IconType;
  iconColor?: '#000' | string;
  element?: React.ReactNode;
  type?: 'info' | 'table' | 'statistics';
}) {
  return (
    <div
      className={`extranet-card card${type === 'statistics' ? ' extranet-card--statistics' : ''} ${className || ''}`}
    >
      <div className="extranet-card-header">
        <div className="extranet-card-header-content">
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {Icon ? (
          <div
            className="extranet-card-header-content-icon"
            style={
              iconColor
                ? {
                    backgroundColor: `color-mix(in srgb, ${iconColor} 10%, transparent)`,
                  }
                : undefined
            }
          >
            <Icon
              className="extranet-card-header-content-icon__element"
              color={iconColor}
              size={16}
            />
          </div>
        ) : (
          element && element
        )}
      </div>
      <div
        className="extranet-card-body"
        style={
          type === 'table'
            ? {
                borderTop: `1px solid var(--color-ink-dark)`,
                marginTop: '0.75rem',
              }
            : undefined
        }
      >
        {children}
      </div>
      {footer && <p className="extranet-card__footer">{footer}</p>}
    </div>
  );
}
