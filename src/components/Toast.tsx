import { CheckCircle2, MessageSquare, X } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';

export function Toast() {
  const { toast, dismissToast } = useBedspace();

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-6 sm:right-6 z-50 sm:max-w-sm rounded-md bg-light-inverse-surface text-light-inverse-on-surface px-4 py-3 shadow-lg flex items-center gap-2.5"
    >
      {toast.tone === 'success' ? (
        <CheckCircle2 className="w-5 h-5 text-soft-azure shrink-0" aria-hidden="true" />
      ) : (
        <MessageSquare className="w-5 h-5 text-soft-azure shrink-0" aria-hidden="true" />
      )}
      <p className="font-body text-[14px] leading-[20px] flex-1">{toast.message}</p>
      <button
        type="button"
        onClick={dismissToast}
        className="p-1 rounded text-light-inverse-on-surface/75 hover:text-light-inverse-on-surface cursor-pointer"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
