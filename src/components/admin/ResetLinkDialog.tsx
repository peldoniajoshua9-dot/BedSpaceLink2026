import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Mail, X } from 'lucide-react';
import type { ResetLink } from '../../hooks/useAdminData';

function buildMessage(r: ResetLink): { subject: string; body: string } {
  return {
    subject: 'Reset your BedspaceLink password',
    body:
      `Hi ${r.name},\n\n` +
      `We received a request to reset your BedspaceLink password. Open this link to choose a new password:\n\n` +
      `${r.link}\n\n` +
      `The link works once and expires soon. If you did not ask for this, you can ignore this message.\n\n` +
      `BedspaceLink admin`,
  };
}

/** Shows a ready-to-send reset message and opens it in the admin's own Gmail. */
export function ResetLinkDialog({ data, onClose }: { data: ResetLink; onClose: () => void }) {
  const [copied, setCopied] = useState<'link' | 'message' | null>(null);
  const { subject, body } = buildMessage(data);

  const gmailUrl =
    `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(data.email)}` +
    `&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const mailtoUrl = `mailto:${data.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const copy = async (text: string, what: 'link' | 'message') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-link-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="reset-link-title" className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              Reset link ready
            </h2>
            <p className="font-body text-[13px] text-light-on-surface-variant">
              For {data.name} · {data.email}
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

        <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
          Send this from your own Gmail. The message is already written and addressed to {data.name}.
        </p>

        <a
          href={gmailUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-cobalt"
        >
          <ExternalLink className="w-[18px] h-[18px]" aria-hidden="true" />
          Open in Gmail
        </a>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={mailtoUrl}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-light-outline-variant font-label text-[12px] font-semibold text-light-primary hover:bg-ice-tint"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            Other email app
          </a>
          <button
            type="button"
            onClick={() => void copy(data.link, 'link')}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-light-outline-variant font-label text-[12px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
            {copied === 'link' ? 'Copied!' : 'Copy link'}
          </button>
        </div>

        <p className="font-body text-[12px] text-light-on-surface-variant">
          The link works once and expires soon. Anyone who has it can set that account&apos;s password, so send it only
          to {data.email}.
        </p>
      </div>
    </div>
  );
}
