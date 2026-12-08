import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileUp, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';
import { DOC_KINDS, docProblem, fetchOwnDocs, removeDoc, saveDoc } from '../lib/landlordDocs';
import type { DocKind, LandlordDoc } from '../lib/landlordDocs';

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Shown to a landlord whose account is still waiting for verification. */
export function LandlordVerificationView() {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useBedspace();
  const [docs, setDocs] = useState<LandlordDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<DocKind | 'status' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<DocKind | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setDocs(await fetchOwnDocs(user.id));
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not load your documents.');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) return null;

  const byKind = (kind: DocKind) => docs.find((d) => d.kind === kind);
  const uploaded = DOC_KINDS.filter((k) => byKind(k.kind)).length;
  const complete = uploaded === DOC_KINDS.length;

  const onFile = async (file: File | undefined) => {
    const kind = targetRef.current;
    if (!file || !kind) return;
    const problem = docProblem(file);
    if (problem) {
      showToast(problem);
      return;
    }
    setBusy(kind);
    try {
      await saveDoc(user.id, kind, file, byKind(kind)?.path);
      await load();
      showToast('Document uploaded.', 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Upload failed.');
    }
    setBusy(null);
  };

  const onRemove = async (doc: LandlordDoc) => {
    setBusy(doc.kind);
    try {
      await removeDoc(user.id, doc);
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not remove the file.');
    }
    setBusy(null);
  };

  const checkStatus = async () => {
    setBusy('status');
    await refreshProfile();
    setBusy(null);
    showToast('Still waiting for an admin to review your account.');
  };

  return (
    <div className="p-4 sm:p-6 pb-24 max-w-[760px] w-full mx-auto flex flex-col gap-4 sm:gap-6">
      <section className="rounded-md border border-light-outline-variant bg-light-warning-container text-light-on-warning-container p-4">
        <h2 className="font-headline text-[18px] leading-[24px] font-semibold">Your account is waiting for verification</h2>
        <p className="font-body text-[14px] leading-[20px] mt-1">
          Upload the two documents below. An admin reviews them and verifies your account, then you can list rooms and
          receive reservations.
        </p>
      </section>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <ul className="flex flex-col gap-4">
        {DOC_KINDS.map(({ kind, label, hint }) => {
          const doc = byKind(kind);
          const working = busy === kind;
          return (
            <li key={kind} className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-headline text-[16px] font-semibold text-light-on-surface">{label}</h3>
                  <p className="font-body text-[13px] text-light-on-surface-variant">{hint}</p>
                </div>
                {doc && (
                  <span className="inline-flex items-center gap-1 font-label text-[12px] font-semibold text-light-success shrink-0">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Uploaded
                  </span>
                )}
              </div>

              {doc && (
                <p className="font-body text-[13px] text-light-on-surface-variant break-all">
                  {doc.fileName} · {formatDate(doc.uploadedAt)}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={working || loading}
                  onClick={() => {
                    targetRef.current = kind;
                    fileRef.current?.click();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold hover:bg-deep-cobalt cursor-pointer disabled:opacity-60"
                >
                  <FileUp className="w-4 h-4" aria-hidden="true" />
                  {working ? 'Uploading…' : doc ? 'Replace file' : 'Upload file'}
                </button>
                {doc && (
                  <button
                    type="button"
                    disabled={working}
                    onClick={() => void onRemove(doc)}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold text-light-error hover:bg-light-error-container cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <section className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col gap-3">
        <p className="font-body text-[14px] text-light-on-surface">
          {complete
            ? 'Both documents are uploaded. The admin has been notified and will review them.'
            : `${uploaded} of ${DOC_KINDS.length} documents uploaded. Upload both so the admin can review your application.`}
        </p>
        <p className="font-body text-[12px] text-light-on-surface-variant">
          JPG, PNG, WebP or PDF, up to 5 MB each. Only you and the platform admin can open these files.
        </p>
        <div>
          <button
            type="button"
            disabled={busy === 'status'}
            onClick={() => void checkStatus()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Check my status
          </button>
        </div>
      </section>
    </div>
  );
}
