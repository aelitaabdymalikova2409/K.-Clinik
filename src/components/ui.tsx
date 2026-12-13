import { useEffect, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { useReveal } from '../lib/hooks';
import { Icon } from './Icon';
import type { AppointmentStatus } from '../lib/types';

export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={`reveal ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}

export function SectionHead({
  eyebrow,
  title,
  subtitle,
  center,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  center?: boolean;
}) {
  return (
    <div className={`section-head ${center ? 'section-head--center' : ''}`}>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h2>{title}</h2>
      {subtitle && <p className="lead">{subtitle}</p>}
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <div className="state" role="status">
      <div className="spinner" />
      {t.common.loading}
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const { t } = useI18n();
  return (
    <div className="state">
      <p>{message ?? t.common.error}</p>
      {onRetry && (
        <button className="btn btn--ghost btn--sm" onClick={onRetry}>
          {t.common.retry}
        </button>
      )}
    </div>
  );
}

export function NotConfigured() {
  const { t } = useI18n();
  return (
    <div className="alert alert--warn" role="alert">
      <Icon name="settings" size={20} />
      <span>{t.common.notConfigured}</span>
    </div>
  );
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} fill="currentColor" strokeWidth={0} className={i <= Math.round(value) ? '' : 'off'} />
      ))}
    </span>
  );
}

export function StarsInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <span className="stars stars--input" role="radiogroup">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          type="button"
          key={i}
          role="radio"
          aria-checked={value === i}
          aria-label={`${i}`}
          onClick={() => onChange(i)}
        >
          <Icon name="star" size={30} fill="currentColor" strokeWidth={0} className={i <= value ? '' : 'off'} />
        </button>
      ))}
    </span>
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { t } = useI18n();
  return <span className={`badge badge--${status}`}>{t.status[status]}</span>;
}

export function Modal({
  open,
  onClose,
  children,
  wide,
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  labelledBy?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>
  );
}
