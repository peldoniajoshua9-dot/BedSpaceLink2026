import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-light-on-surface',
  primary: 'text-deep-cobalt',
  success: 'text-light-success',
  warning: 'text-light-warning',
  error: 'text-light-error',
};

const BADGE: Record<Tone, string> = {
  neutral: 'bg-light-surface-container-high text-light-on-surface-variant',
  primary: 'bg-ice-tint text-deep-cobalt',
  success: 'bg-light-success-container text-light-on-success-container',
  warning: 'bg-light-warning-container text-light-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
};

export const peso = (n: number) => `₱${Math.round(n).toLocaleString()}`;

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** "2027-01-10" -> "Jan 10, 2027" without timezone shifts. */
export function formatDueDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
      <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">{label}</span>
      <span className={`font-headline text-[24px] leading-[30px] font-semibold tabular-nums ${TONE_TEXT[tone]}`}>
        {value}
      </span>
      {hint && <span className="font-body text-[12px] text-light-on-surface-variant">{hint}</span>}
    </article>
  );
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-[18px] leading-[24px] font-semibold text-light-on-surface">{title}</h2>
          {subtitle && (
            <p className="font-body text-[13px] leading-[18px] text-light-on-surface-variant">{subtitle}</p>
          )}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold whitespace-nowrap ${BADGE[tone]}`}
    >
      {children}
    </span>
  );
}

export function Th({ children, right = false }: { children: ReactNode; right?: boolean }) {
  return (
    <th
      scope="col"
      className={`px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap ${right ? 'text-right' : ''}`}
    >
      {children}
    </th>
  );
}

export function DataTable({
  head,
  children,
  empty,
  isEmpty,
}: {
  head: ReactNode;
  children: ReactNode;
  empty: string;
  isEmpty: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y divide-light-outline-variant">
          {isEmpty ? (
            <tr>
              <td colSpan={9} className="px-4 py-8 text-center font-body text-[14px] text-light-on-surface-variant">
                {empty}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

export const inputClass =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-[13px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none';

export function ActionButton({
  children,
  onClick,
  variant = 'primary',
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: 'primary' | 'outline' | 'danger';
  disabled?: boolean;
}) {
  const styles = {
    primary: 'bg-light-primary text-light-on-primary hover:bg-deep-cobalt border-transparent',
    outline:
      'bg-light-surface-container-lowest text-light-primary border-light-outline-variant hover:bg-ice-tint',
    danger:
      'bg-light-surface-container-lowest text-light-error border-light-outline-variant hover:bg-light-error-container',
  }[variant];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`px-3 py-1 rounded border font-label text-[11px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${styles}`}
    >
      {children}
    </button>
  );
}

/** Horizontal stacked bar with a legend. */
export function StackedBar({
  parts,
}: {
  parts: { label: string; value: number; className: string }[];
}) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-light-surface-container-high"
        role="img"
        aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}
      >
        {total > 0 &&
          parts.map((p) =>
            p.value > 0 ? (
              <div key={p.label} className={p.className} style={{ width: `${(p.value / total) * 100}%` }} />
            ) : null
          )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5 font-body text-[12px] text-light-on-surface-variant">
            <span className={`inline-block w-2.5 h-2.5 rounded-full ${p.className}`} />
            {p.label}
            <span className="font-semibold tabular-nums text-light-on-surface">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Confirmation dialog with an optional reason box. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = false,
  askReason = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  askReason?: boolean;
  onConfirm: (reason: string) => Promise<void> | void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setBusy(false);
    }
  }, [open]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (open) window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-2">
          <h2
            id="confirm-dialog-title"
            className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 shrink-0 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">{message}</p>
        {askReason && (
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Reason (sent to the user, optional)
            </span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={300}
              className={`${inputClass} resize-none`}
            />
          </label>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-light-outline-variant font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm(reason);
              setBusy(false);
            }}
            className={`px-4 py-2 rounded font-label text-[14px] font-semibold cursor-pointer disabled:opacity-60 ${
              danger
                ? 'bg-light-error text-light-on-error hover:opacity-90'
                : 'bg-light-primary text-light-on-primary hover:bg-deep-cobalt'
            }`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
