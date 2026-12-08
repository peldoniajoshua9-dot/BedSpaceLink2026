import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  BedDouble,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { ROLE_LABEL, passwordProblem, useAuth } from '../context/AuthContext';
import type { Role } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';
import { ForgotPasswordForm } from './ForgotPasswordForm';

type Mode = 'signin' | 'register';

/** The admin sign-in lives at /admin; the public page never offers the Admin role. */
const IS_ADMIN_PAGE =
  typeof window !== 'undefined' && /^\/admin(\/|$)/i.test(window.location.pathname);

const ROLES: Role[] = IS_ADMIN_PAGE ? ['admin'] : ['tenant', 'landlord'];

const INPUT_BASE =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-2.5 text-[14px] leading-[20px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none';

const PRIMARY_BUTTON =
  'w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2 font-label text-[14px] leading-[20px] font-semibold cursor-pointer transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed';

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="font-label text-[12px] leading-[16px] font-semibold text-light-on-surface">
      {children}
    </span>
  );
}

export function LoginView() {
  const { login, register, hasAdmin, authNotice, clearAuthNotice } = useAuth();
  const { showToast } = useBedspace();

  const [mode, setMode] = useState<Mode>('signin');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [forgot, setForgot] = useState(false);

  // Sign-in fields
  const [role, setRole] = useState<Role>(IS_ADMIN_PAGE ? 'admin' : 'tenant');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // Off by default, so the site opens on this login page again on every new visit.
  const [remember, setRemember] = useState(false);

  // Registration fields
  const [regRole, setRegRole] = useState<Role>(IS_ADMIN_PAGE ? 'admin' : 'tenant');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regProperty, setRegProperty] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // Messages left by other screens, e.g. "Password updated" or an expired email link.
  useEffect(() => {
    if (!authNotice) return;
    if (authNotice.tone === 'error') setError(authNotice.text);
    else setNotice(authNotice.text);
    clearAuthNotice();
  }, [authNotice, clearAuthNotice]);

  function switchMode(next: Mode) {
    setForgot(false);
    setMode(next);
    setError(null);
    if (next === 'register') setNotice(null);
  }

  function selectRole(next: Role) {
    setRole(next);
    setError(null);
  }

  async function handleSignIn(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const result = await login(email, password, role, remember);
    // On success the AuthProvider sets the user and this screen is replaced.
    if (!result.ok) {
      setError(result.error);
      setSubmitting(false);
    }
  }

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const problem = passwordProblem(regPassword);
    if (problem) {
      setError(problem);
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await register({
      role: regRole,
      fullName: regName,
      email: regEmail,
      mobile: regMobile,
      password: regPassword,
      propertyName: regProperty,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    const createdEmail = result.user.email;
    if (regRole === 'landlord') {
      setNotice(
        'Landlord account created. An admin will confirm your email address first. After that, sign in to upload your business permit and government ID.'
      );
      showToast('Account created. Waiting for an admin to confirm your email.', 'success');
    } else if (regRole === 'admin') {
      setNotice('Admin account created. Sign in as Admin to continue.');
      showToast('Admin account created.', 'success');
    } else {
      setNotice('Account created. An admin will confirm your email address, then you can sign in.');
      showToast(`Thanks, ${result.user.fullName}! Waiting for an admin to confirm your email.`, 'success');
    }

    setRole(regRole);
    setEmail(createdEmail);
    setPassword('');
    setRegName('');
    setRegEmail('');
    setRegMobile('');
    setRegProperty('');
    setRegPassword('');
    setRegConfirm('');
    setMode('signin');
  }

  function handleForgotPassword() {
    setError(null);
    setNotice(null);
    setForgot(true);
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6 pb-16 bg-light-surface">
      {/* Brand header */}
      <div className="flex items-center gap-2 mb-6">
        <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
          <BedDouble className="w-[22px] h-[22px]" aria-hidden="true" />
        </div>
        <div>
          <span className="font-headline text-[20px] leading-none font-semibold text-deep-cobalt block">
            BedspaceLink
          </span>
          <span className="font-label text-[11px] leading-[14px] font-semibold text-light-on-surface-variant">
            Secure Reservation &amp; Data Management
          </span>
        </div>
      </div>

      <section className="w-full max-w-[440px] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-8 flex flex-col gap-5 sm:gap-6">
        {/* Mode tabs (hidden on the reset page) */}
        {!forgot && (!IS_ADMIN_PAGE || !hasAdmin) && (
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant"
            role="tablist"
            aria-label="Authentication mode"
          >
            {(['signin', 'register'] as Mode[]).map((tab) => {
              const active = mode === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchMode(tab)}
                  className={`py-2 rounded font-label text-[14px] leading-[20px] font-semibold cursor-pointer transition-colors duration-150 ${
                    active
                      ? 'bg-light-surface-container-lowest text-deep-cobalt border border-light-outline-variant'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              );
            })}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded border border-light-success bg-light-success-container text-light-on-success-container px-3 py-2.5 font-body text-[14px] leading-[20px]"
          >
            {notice}
          </div>
        )}

        {IS_ADMIN_PAGE && !hasAdmin && !forgot && (
          <div className="rounded border border-royal-blue bg-ice-tint text-deep-cobalt px-3 py-2.5 font-body text-[14px] leading-[20px] flex flex-col gap-1.5">
            <span>No admin account exists yet. Create the first admin to start verifying landlords.</span>
            <button
              type="button"
              onClick={() => {
                setRegRole('admin');
                switchMode('register');
              }}
              className="self-start font-label text-[12px] font-semibold underline cursor-pointer"
            >
              Create the first admin account
            </button>
          </div>
        )}

        {mode === 'signin' && forgot ? (
          <ForgotPasswordForm initialEmail={email} role={role} onBack={() => setForgot(false)} />
        ) : mode === 'signin' ? (
          <div className="flex flex-col gap-4">
            <div>
              <h1 className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface">
                {IS_ADMIN_PAGE ? 'Admin sign in' : 'Sign in to your account'}
              </h1>
              <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant mt-1">
                {IS_ADMIN_PAGE
                  ? 'Restricted to platform administrators.'
                  : 'Choose your portal role and enter your credentials.'}
              </p>
            </div>

            <form onSubmit={handleSignIn} className="flex flex-col gap-4" noValidate>
              <div className={`flex flex-col gap-1.5 ${IS_ADMIN_PAGE ? 'hidden' : ''}`}>
                <FieldLabel>Account role</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {ROLES.map((r) => {
                    const active = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => selectRole(r)}
                        aria-pressed={active}
                        className={`py-2 px-2 rounded border font-label text-[12px] leading-[16px] font-semibold cursor-pointer transition-colors duration-150 ${
                          active
                            ? 'border-royal-blue bg-ice-tint text-deep-cobalt'
                            : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-royal-blue'
                        }`}
                      >
                        {ROLE_LABEL[r]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <FieldLabel>Email address</FieldLabel>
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
                    autoComplete="username"
                    required
                    className={`${INPUT_BASE} pl-10 pr-3`}
                  />
                </div>
              </label>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="signin-password">
                    <FieldLabel>Password</FieldLabel>
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="font-label text-[12px] leading-[16px] font-semibold text-light-primary hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative flex items-center">
                  <Lock
                    className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    className={`${INPUT_BASE} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded border-light-outline text-royal-blue focus:ring-royal-blue"
                />
                <span className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
                  Keep me signed in on this device
                </span>
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded border border-light-error bg-light-error-container text-light-on-error-container px-3 py-2.5 font-body text-[14px] leading-[20px]"
                >
                  {error}
                </div>
              )}

              <button type="submit" disabled={submitting} className={PRIMARY_BUTTON}>
                {submitting ? 'Signing in…' : `Sign in as ${ROLE_LABEL[role]}`}
              </button>
            </form>

          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <h1 className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface">
                Create an account
              </h1>
              <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant mt-1">
                {IS_ADMIN_PAGE ? 'Create the first administrator account.' : 'Register as a tenant or landlord to get started.'}
              </p>
            </div>

            <form onSubmit={handleRegister} className="flex flex-col gap-4" noValidate>
              <div className={`grid gap-2 ${IS_ADMIN_PAGE ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {ROLES.map((r) => {
                  const active = regRole === r;
                  return (
                    <label
                      key={r}
                      className={`flex items-center gap-2 p-2.5 rounded border cursor-pointer ${
                        active
                          ? 'border-royal-blue bg-ice-tint'
                          : 'border-light-outline-variant bg-light-surface-container-lowest'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reg-role"
                        value={r}
                        checked={active}
                        onChange={() => {
                          setRegRole(r);
                          setError(null);
                        }}
                        className="text-royal-blue focus:ring-royal-blue"
                      />
                      <span
                        className={`font-label text-[12px] leading-[16px] font-semibold ${
                          active ? 'text-deep-cobalt' : 'text-light-on-surface'
                        }`}
                      >
                        {ROLE_LABEL[r]}
                      </span>
                    </label>
                  );
                })}
              </div>

              <label className="flex flex-col gap-1.5">
                <FieldLabel>Full name</FieldLabel>
                <div className="relative flex items-center">
                  <User
                    className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                    required
                    className={`${INPUT_BASE} pl-10 pr-3`}
                  />
                </div>
              </label>

              {regRole === 'landlord' && (
                <label className="flex flex-col gap-1.5">
                  <FieldLabel>Property / dormitory name</FieldLabel>
                  <div className="relative flex items-center">
                    <Building2
                      className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={regProperty}
                      onChange={(e) => setRegProperty(e.target.value)}
                      placeholder="Name of your dormitory or boarding house"
                      required
                      className={`${INPUT_BASE} pl-10 pr-3`}
                    />
                  </div>
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <FieldLabel>Email address</FieldLabel>
                <div className="relative flex items-center">
                  <Mail
                    className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@example.com"
                    inputMode="email"
                    autoComplete="email"
                    required
                    className={`${INPUT_BASE} pl-10 pr-3`}
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <FieldLabel>Mobile number (for booking alerts)</FieldLabel>
                <div className="relative flex items-center">
                  <Phone
                    className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="tel"
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value)}
                    placeholder="0917 123 4567"
                    autoComplete="tel"
                    required
                    className={`${INPUT_BASE} pl-10 pr-3 font-mono`}
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <FieldLabel>Password</FieldLabel>
                <div className="relative flex items-center">
                  <Lock
                    className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 8 characters, letters and numbers"
                    autoComplete="new-password"
                    required
                    className={`${INPUT_BASE} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <FieldLabel>Confirm password</FieldLabel>
                <div className="relative flex items-center">
                  <Lock
                    className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    autoComplete="new-password"
                    required
                    className={`${INPUT_BASE} pl-10 pr-3`}
                  />
                </div>
              </label>

              {regRole === 'landlord' && (
                <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                  Landlord accounts are reviewed by an admin before they can sign in.
                </p>
              )}
              {regRole === 'admin' && (
                <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                  This is the first account in the system, so it becomes the admin.
                </p>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded border border-light-error bg-light-error-container text-light-on-error-container px-3 py-2.5 font-body text-[14px] leading-[20px]"
                >
                  {error}
                </div>
              )}

              <button type="submit" disabled={submitting} className={PRIMARY_BUTTON}>
                {submitting ? 'Creating account…' : 'Create account'}
              </button>
            </form>
          </div>
        )}

        <div className="pt-4 border-t border-light-outline-variant flex items-center justify-center gap-2 text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1.5 font-label text-[11px] leading-[14px] font-semibold">
            <ShieldCheck className="w-4 h-4 text-light-primary" aria-hidden="true" />
            Verified properties &amp; secure reservations
          </span>
        </div>
      </section>
    </main>
  );
}
