/**
 * Authentication for BedspaceLink, backed by Supabase Auth.
 *
 * Accounts live in Supabase (auth.users + public.profiles). A database trigger
 * creates the profile row on sign-up; landlords start as "pending" until an
 * admin verifies them. The rest of the app only talks to `useAuth()`.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { emailLinkProblem, openedFromRecoveryLink, supabase } from '../lib/supabase';
import type { ActiveScreen } from '../types/bedspace';

export type Role = 'tenant' | 'landlord' | 'admin';
export type AccountStatus = 'active' | 'pending' | 'rejected' | 'suspended';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  mobile: string;
  propertyName?: string;
  status: AccountStatus;
  /** An admin has confirmed this email address. */
  emailConfirmed: boolean;
  createdAt: string;
}

export interface AuthNotice {
  text: string;
  tone: 'success' | 'error';
}

export type AuthResult = { ok: true; user: AuthUser } | { ok: false; error: string };

export interface RegisterInput {
  role: Role;
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  propertyName?: string;
}

/** Which screens each role may open. The first one is the landing screen. */
export const ROLE_SCREENS: Record<Role, ActiveScreen[]> = {
  tenant: ['finder', 'reservations'],
  landlord: ['landlord'],
  admin: ['admin'],
};

/** Screens a signed-in user may open. A landlord still awaiting verification only gets the upload screen. */
export function screensFor(user: Pick<AuthUser, 'role' | 'status'>): ActiveScreen[] {
  if (user.role === 'landlord' && user.status === 'pending') return ['verification'];
  return ROLE_SCREENS[user.role];
}

/** Active accounts, plus landlords waiting for verification (they sign in to upload their documents). */
function canEnter(user: Pick<AuthUser, 'role' | 'status' | 'emailConfirmed'>): boolean {
  if (!user.emailConfirmed) return false;
  return user.status === 'active' || (user.role === 'landlord' && user.status === 'pending');
}

export const ROLE_LABEL: Record<Role, string> = {
  tenant: 'Tenant',
  landlord: 'Landlord',
  admin: 'Admin',
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

// ---------------------------------------------------------------- helpers

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(normalizeEmail(email));
}

/** Accepts 09XXXXXXXXX, +639XXXXXXXXX or 639XXXXXXXXX (spaces and dashes allowed). */
export function isValidPhMobile(mobile: string): boolean {
  const digits = mobile.replace(/[\s-]/g, '');
  return /^(\+63|63|0)9\d{9}$/.test(digits);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  role: Role;
  property_name: string | null;
  status: AccountStatus;
  email_confirmed: boolean;
  created_at: string;
}

function toAuthUser(p: ProfileRow): AuthUser {
  return {
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    role: p.role,
    mobile: p.mobile,
    propertyName: p.property_name ?? undefined,
    status: p.status,
    emailConfirmed: p.email_confirmed,
    createdAt: p.created_at,
  };
}

async function fetchProfile(userId: string): Promise<AuthUser | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, mobile, role, property_name, status, email_confirmed, created_at')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return toAuthUser(data as ProfileRow);
}

// --------------------------------------------------------------- context

interface AuthContextValue {
  /** The signed-in user, or null. */
  user: AuthUser | null;
  /** False until any saved session has been restored. */
  ready: boolean;
  /** False on a brand-new workspace: the first admin account can then be created. */
  hasAdmin: boolean;
  login: (email: string, password: string, role: Role, remember: boolean) => Promise<AuthResult>;
  register: (input: RegisterInput) => Promise<AuthResult>;
  logout: () => void;
  /** Re-reads the profile, e.g. to pick up an admin's verification decision. */
  refreshProfile: () => Promise<void>;
  /** True while someone who opened a reset-password email link is choosing a new password. */
  recovering: boolean;
  /** A one-time message for the sign-in screen (e.g. "Password updated"). */
  authNotice: AuthNotice | null;
  clearAuthNotice: () => void;
  requestPasswordReset: (email: string, role: Role) => Promise<{ ok: true } | { ok: false; error: string }>;
  completePasswordReset: (newPassword: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  cancelRecovery: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [recovering, setRecovering] = useState(openedFromRecoveryLink);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(
    emailLinkProblem ? { text: emailLinkProblem, tone: 'error' } : null
  );
  const userIdRef = useRef<string | null>(null);
  const failedAttempts = useRef<Map<string, { count: number; lockedUntil: number }>>(new Map());

  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user]);

  const refreshHasAdmin = useCallback(async () => {
    const { data, error } = await supabase.rpc('has_admin');
    if (!error && typeof data === 'boolean') setHasAdmin(data);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data.session?.user;
        // A reset-password link signs the person in temporarily; don't open the app behind the form.
        if (sessionUser && !openedFromRecoveryLink) {
          const profile = await fetchProfile(sessionUser.id);
          if (cancelled) return;
          if (profile && canEnter(profile)) {
            setUser(profile);
          } else {
            await supabase.auth.signOut();
          }
        }
      } catch {
        // Network/config problem: fall through to the sign-in screen.
      }
      if (!cancelled) {
        await refreshHasAdmin();
        setReady(true);
      }
    })();

    // The browser keeps ONE session shared by all tabs. If another tab signs out, this tab
    // signs out too. If another tab signs in as a different person, reload so this tab
    // shows that person instead of acting as them behind the old screen.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecovering(true);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      } else if (session?.user && userIdRef.current && session.user.id !== userIdRef.current) {
        window.location.reload();
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [refreshHasAdmin]);

  // `remember` is kept for the existing sign-in form; Supabase keeps the session
  // in the browser until sign-out.
  const login = useCallback<AuthContextValue['login']>(async (emailInput, password, role) => {
    const email = normalizeEmail(emailInput);
    if (!email || !password) return { ok: false, error: 'Enter your email and password.' };

    const attempt = failedAttempts.current.get(email);
    if (attempt && attempt.lockedUntil > Date.now()) {
      const seconds = Math.ceil((attempt.lockedUntil - Date.now()) / 1000);
      return { ok: false, error: `Too many failed attempts. Try again in ${seconds} seconds.` };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      if (error && /confirm/i.test(error.message)) {
        return { ok: false, error: 'Your email address has not been confirmed by an admin yet.' };
      }
      const count = (attempt?.count ?? 0) + 1;
      failedAttempts.current.set(email, {
        count: count >= MAX_FAILED_ATTEMPTS ? 0 : count,
        lockedUntil: count >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0,
      });
      return { ok: false, error: 'Incorrect email or password.' };
    }

    const profile = await fetchProfile(data.user.id);
    if (!profile) {
      await supabase.auth.signOut();
      return { ok: false, error: 'Your account profile could not be loaded. Please try again.' };
    }
    if (profile.role !== role) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: `This account is registered as ${ROLE_LABEL[profile.role]}. Select the ${ROLE_LABEL[profile.role]} role to sign in.`,
      };
    }
    if (!profile.emailConfirmed) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'Your email address has not been confirmed by an admin yet. You can sign in once it is confirmed.',
      };
    }
    if (!canEnter(profile)) {
      await supabase.auth.signOut();
      const reason: Record<AccountStatus, string> = {
        active: '',
        pending: 'Your landlord account is still waiting for admin verification.',
        rejected: 'Your landlord application was not approved. Please contact support.',
        suspended: 'This account has been suspended. Please contact support.',
      };
      return { ok: false, error: reason[profile.status] };
    }

    failedAttempts.current.delete(email);
    setUser(profile);
    return { ok: true, user: profile };
  }, []);

  const register = useCallback<AuthContextValue['register']>(
    async (input) => {
      const fullName = input.fullName.trim().replace(/\s+/g, ' ');
      const email = normalizeEmail(input.email);
      const propertyName = input.propertyName?.trim();

      if (fullName.length < 2) return { ok: false, error: 'Enter your full name.' };
      if (!isValidEmail(email)) return { ok: false, error: 'Enter a valid email address.' };
      if (!isValidPhMobile(input.mobile)) {
        return { ok: false, error: 'Enter a valid Philippine mobile number, e.g. 0917 555 0192.' };
      }
      if (input.role === 'landlord' && !propertyName) {
        return { ok: false, error: 'Enter your property or dormitory name.' };
      }
      const problem = passwordProblem(input.password);
      if (problem) return { ok: false, error: problem };

      const { data, error } = await supabase.auth.signUp({
        email,
        password: input.password,
        options: {
          data: {
            role: input.role,
            full_name: fullName,
            mobile: input.mobile.trim(),
            property_name: input.role === 'landlord' ? propertyName : null,
          },
        },
      });

      if (error) {
        if (/already|registered/i.test(error.message)) {
          return { ok: false, error: 'An account with this email already exists.' };
        }
        if (/database error/i.test(error.message)) {
          return {
            ok: false,
            error:
              input.role === 'admin'
                ? 'An admin account already exists.'
                : 'We could not create the account. Check your details and try again.',
          };
        }
        return { ok: false, error: error.message };
      }
      // With email confirmation on, an existing email comes back with no identities.
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      // Signing up may start a session; the app flow is "register, then sign in".
      await supabase.auth.signOut();
      if (input.role === 'admin') await refreshHasAdmin();

      return {
        ok: true,
        user: {
          id: data.user?.id ?? '',
          fullName,
          email,
          role: input.role,
          mobile: input.mobile.trim(),
          propertyName: input.role === 'landlord' ? propertyName : undefined,
          status: input.role === 'landlord' ? 'pending' : 'active',
          emailConfirmed: input.role === 'admin',
          createdAt: new Date().toISOString(),
        },
      };
    },
    [refreshHasAdmin]
  );

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return;
    const profile = await fetchProfile(id);
    if (profile && canEnter(profile)) setUser(profile);
    else {
      await supabase.auth.signOut();
      setUser(null);
    }
  }, []);

  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const requestPasswordReset = useCallback<AuthContextValue['requestPasswordReset']>(async (emailInput, role) => {
    const email = normalizeEmail(emailInput);
    if (!isValidEmail(email)) return { ok: false, error: 'Enter a valid email address.' };

    if (role === 'admin') {
      // Nobody can send an admin a link, so the admin's own link is emailed directly.
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (error) {
        if (/rate|too many|seconds|limit/i.test(error.message)) {
          return { ok: false, error: 'Too many requests. Please wait a few minutes and try again.' };
        }
        return { ok: false, error: error.message };
      }
      return { ok: true };
    }

    // Everyone else asks an admin, who is notified and sends the link.
    const { error } = await supabase.rpc('request_password_reset', { p_email: email });
    if (error) return { ok: false, error: 'Could not send your request. Please try again.' };
    return { ok: true };
  }, []);

  const completePasswordReset = useCallback<AuthContextValue['completePasswordReset']>(async (newPassword) => {
    const problem = passwordProblem(newPassword);
    if (problem) return { ok: false, error: problem };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      if (/same|different|old password/i.test(error.message)) {
        return { ok: false, error: 'Choose a password you have not used before.' };
      }
      return { ok: false, error: error.message };
    }
    await supabase.auth.signOut();
    setUser(null);
    setRecovering(false);
    setAuthNotice({ text: 'Password updated. Sign in with your new password.', tone: 'success' });
    return { ok: true };
  }, []);

  const cancelRecovery = useCallback(() => {
    void supabase.auth.signOut();
    setUser(null);
    setRecovering(false);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    void supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      hasAdmin,
      login,
      register,
      logout,
      refreshProfile,
      recovering,
      authNotice,
      clearAuthNotice,
      requestPasswordReset,
      completePasswordReset,
      cancelRecovery,
    }),
    [
      user,
      ready,
      hasAdmin,
      login,
      register,
      logout,
      refreshProfile,
      recovering,
      authNotice,
      clearAuthNotice,
      requestPasswordReset,
      completePasswordReset,
      cancelRecovery,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
