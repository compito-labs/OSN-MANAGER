import { useEffect, type ReactNode } from 'react';
import { useApp } from '../hooks/useApp';
import { Icon } from './Icon';

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="close"><Icon name="x" /></button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  const { t } = useApp();
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
      {error && <small className="err">⚠ {t(error)}</small>}
    </label>
  );
}

export function Avatar({ name, src, size = 44 }: { name: string; src?: string; size?: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  const style = { width: size, height: size, fontSize: size * 0.38 };
  return src ? <img className="avatar" src={src} alt="" style={style} /> : <span className="avatar" style={style}>{initials}</span>;
}

export function StatCard({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: 'sky' | 'gold' | 'ink' }) {
  return (
    <div className={`card stat ${tone ?? ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

export const Empty = ({ text }: { text: string }) => <div className="empty">{text}</div>;

export function Loading({ error }: { error?: Error | null }) {
  const { t } = useApp();
  return <div className="empty">{error ? `${t('err.generic')}: ${error.message}` : t('common.loading')}</div>;
}
