import { useState } from 'react';
import type { FormEvent } from 'react';
import { BedDouble, Eye, EyeOff, Lock } from 'lucide-react';
import { passwordProblem, useAuth } from '../context/AuthContext';

const INPUT =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-2.5 pl-10 pr-10 text-[14px] leading-[20px] text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none';
const BUTTON =
  'w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] leading-[20px] font-semibold cursor-pointer transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed';

/** Shown after someone opens the link in a "reset your password" email. */
export function ResetPasswordView() {
  const { completePasswordReset, cancelRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError('Passwords do not match.');

    setBusy(true);
    setError(null);
    const result = await completePasswordReset(password);
    // On success the app returns to the sign-in screen with a confirmation message.
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6 pb-16 bg-light-surface">
      <div className="flex items-center gap-2 mb-6">
        <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
          <BedDouble className="w-6 h-6" aria-hidden="true" />
        </div>
        <span className="font-headline text-[20px] font-semibold text-light-on-surface">BedspaceLink</span>
      </div>

      <section className="w-full max-w-[440px] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-8 flex flex-col gap-5">
        <div>
          <h1 className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface">Choose a new password</h1>
          <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant mt-1">
            Use at least 8 characters with a letter and a number.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-semibold text-light-on-surface">New password</span>
            <div className="relative flex items-center">
              <Lock className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true" />
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
                className={INPUT}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-light-primary cursor-pointer"
              >
                {show ? <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" /> : <Eye className="w-[18px] h-[18px]" aria-hidden="true" />}
              </button>
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] leading-[16px] font-semibold text-light-on-surface">Confirm new password</span>
            <div className="relative flex items-center">
              <Lock className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true" />
              <input
                type={show ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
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
            {busy ? 'Saving…' : 'Update password'}
          </button>
        </form>

        <button
          type="button"
          onClick={cancelRecovery}
          className="self-center font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
        >
          Cancel and go to sign in
        </button>
      </section>
    </main>
  );
}
