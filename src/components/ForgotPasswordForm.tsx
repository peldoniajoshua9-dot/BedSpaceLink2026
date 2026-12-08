import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { ROLE_LABEL, useAuth } from '../context/AuthContext';
import type { Role } from '../context/AuthContext';

const INPUT =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-2.5 pl-10 pr-3 text-[14px] leading-[20px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none';
const BUTTON =
  'w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] leading-[20px] font-semibold cursor-pointer transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed';

/** Asks for an email address and sends a password reset link. */
export function ForgotPasswordForm({
  initialEmail,
  role,
  onBack,
}: {
  initialEmail: string;
  role: Role;
  onBack: () => void;
}) {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await requestPasswordReset(email, role);
    setBusy(false);
    if (result.ok) setSentTo(email.trim());
    else setError(result.error);
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="self-start inline-flex items-center gap-1 font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to sign in
      </button>

      <div>
        <h1 className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface">Reset your password</h1>
        <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant mt-1">
          {role === 'admin'
            ? 'Enter your admin email and we’ll email you a link to choose a new password.'
            : 'Enter the email you registered with. An admin is notified and will email you a link to choose a new password.'}
        </p>
        <p className="font-label text-[12px] font-semibold text-light-on-surface-variant mt-1">
          Account role: {ROLE_LABEL[role]}
        </p>
      </div>

      {sentTo ? (
        <div
          role="status"
          className="rounded border border-light-success bg-light-success-container text-light-on-success-container px-3 py-2.5 font-body text-[14px] leading-[20px]"
        >
          {role === 'admin' ? (
            <>
              If an admin account exists for <strong>{sentTo}</strong>, a reset link is on its way. Check your inbox
              and spam folder.
            </>
          ) : (
            <>
              Your request was sent to an admin. If an account exists for <strong>{sentTo}</strong>, they will email
              you a link to choose a new password. Check your inbox and spam folder after they send it.
            </>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-semibold text-light-on-surface">Email address</span>
            <div className="relative flex items-center">
              <Mail
                className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                inputMode="email"
                autoComplete="email"
                required
                className={INPUT}
              />
            </div>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded border border-light-error bg-light-error-container text-light-on-error-container px-3 py-2.5 font-body text-[14px] leading-[20px]"
            >
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className={BUTTON}>
            {busy ? 'Sending…' : role === 'admin' ? 'Send reset link' : 'Ask an admin to reset it'}
          </button>
        </form>
      )}
    </div>
  );
}
