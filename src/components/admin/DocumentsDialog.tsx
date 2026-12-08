import { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { AdminDoc, AdminUser } from '../../hooks/useAdminData';
import { DOC_KINDS, isPdf, signedUrl } from '../../lib/landlordDocs';
import { displayName } from './accountActions';
import { formatDate } from './ui';

interface Loaded {
  kind: AdminDoc['kind'];
  label: string;
  url: string | null;
  doc: AdminDoc | undefined;
  error?: string;
}

/** Lets an admin look at a landlord's permit and ID before deciding. */
export function DocumentsDialog({
  landlord,
  documents,
  onClose,
}: {
  landlord: AdminUser;
  documents: AdminDoc[];
  onClose: () => void;
}) {
  const [items, setItems] = useState<Loaded[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mine = documents.filter((d) => d.landlordId === landlord.id);
      const loaded = await Promise.all(
        DOC_KINDS.map(async ({ kind, label }): Promise<Loaded> => {
          const doc = mine.find((d) => d.kind === kind);
          if (!doc) return { kind, label, url: null, doc };
          try {
            return { kind, label, url: await signedUrl(doc.path), doc };
          } catch (e) {
            return { kind, label, url: null, doc, error: e instanceof Error ? e.message : 'Could not open the file.' };
          }
        })
      );
      if (!cancelled) setItems(loaded);
    })();
    return () => {
      cancelled = true;
    };
    // Links are created when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landlord.id]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="documents-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="documents-dialog-title" className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              Verification documents
            </h2>
            <p className="font-body text-[13px] text-light-on-surface-variant">
              {displayName(landlord)} · {landlord.fullName} · {landlord.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 shrink-0 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {!items ? (
          <p className="py-8 text-center font-body text-[14px] text-light-on-surface-variant">Opening files…</p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((it) => (
              <li key={it.kind} className="rounded-md border border-light-outline-variant overflow-hidden flex flex-col">
                <div className="px-3 py-2 bg-light-surface-container-low border-b border-light-outline-variant">
                  <span className="block font-label text-[13px] font-semibold text-light-on-surface">{it.label}</span>
                  {it.doc && (
                    <span className="block font-body text-[11px] text-light-on-surface-variant break-all">
                      {it.doc.fileName} · uploaded {formatDate(it.doc.uploadedAt)}
                    </span>
                  )}
                </div>
                <div className="p-3 flex-1 flex items-center justify-center min-h-[180px] bg-light-surface-container-lowest">
                  {!it.doc ? (
                    <span className="font-body text-[13px] text-light-warning">Not uploaded yet</span>
                  ) : it.error || !it.url ? (
                    <span className="font-body text-[13px] text-light-error">{it.error ?? 'Could not open the file.'}</span>
                  ) : isPdf(it.doc.path) ? (
                    <a
                      href={it.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold text-light-primary hover:bg-ice-tint"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      Open PDF
                    </a>
                  ) : (
                    <a href={it.url} target="_blank" rel="noopener noreferrer" className="block w-full" title="Open full size">
                      <img src={it.url} alt={it.label} className="w-full max-h-72 object-contain" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="font-body text-[12px] text-light-on-surface-variant">
          Links to these private files expire after 5 minutes. Reopen this window if one stops loading.
        </p>
      </div>
    </div>
  );
}
