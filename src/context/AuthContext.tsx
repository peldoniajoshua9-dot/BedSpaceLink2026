/**
 * Front-end-only authentication for BedspaceLink.
 *
 * There are no built-in accounts. The first admin is created from the
 * "Create account" tab; everyone else registers normally.
 *
 * Accounts and sessions live in the browser (localStorage / sessionStorage) so
 * the whole sign-in / register / role flow works BEFORE the database exists.
 * This is NOT real security: anyone with access to the browser can read or edit
 * this data. When the database is ready, replace the functions marked
 * "DATABASE SWAP" below with calls to your backend / auth service. The rest of
 * the app only talks to `useAuth()`, so nothing else needs to change.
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
import type { ActiveScreen } from '../types/bedspace';

export type Role = 'tenant' | 'landlord' | 'admin';
export type AccountStatus = 'active' | 'pending';

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  mobile: string;
  propertyName?: string;
  status: AccountStatus;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export type AuthUser = Omit<StoredUser, 'salt' | 'passwordHash'>;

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
  tenant: ['finder'],
  landlord: ['landlord'],
  admin: ['admin', 'landlord', 'finder'],
};

export const ROLE_LABEL: Record<Role, string> = {
  tenant: 'Tenant',
  landlord: 'Landlord',
  admin: 'Admin',
};

const USERS_KEY = 'bedspacelink_users_v2';
const SESSION_KEY = 'bedspacelink_session_v2';

/** Keys written by older versions (they held demo accounts). Removed on load. */
const LEGACY_KEYS = ['bedspacelink_users_v1', 'bedspacelink_session_v1'];

function purgeLegacyData(): void {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of LEGACY_KEYS) {
      try {
        store.removeItem(key);
      } catch {
        // ignore
      }
    }
  }
}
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

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return toHex(bytes);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return toHex(new Uint8Array(digest));
  }
  // Fallback for non-secure contexts (plain http). Not cryptographic.
  let h = 0x811c9dc5;
  for (let i = 0; i < data.length; i += 1) {
    h ^= data[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `fnv-${h.toString(16)}`;
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function makeId(): string {
  return `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function toPublicUser(u: StoredUser): AuthUser {
  const { salt: _salt, passwordHash: _hash, ...rest } = u;
  return rest;
}

// ------------------------------------------------- storage (DATABASE SWAP)

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Storage full or blocked (private mode) - nothing more we can do here.
  }
}

interface StoredSession {
  userId: string;
}

function readSession(): StoredSession | null {
  for (const store of [localStorage, sessionStorage]) {
    try {
      const raw = store.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredSession;
        if (parsed && typeof parsed.userId === 'string') return parsed;
      }
    } catch {
      // ignore and try the next store
    }
  }
  return null;
}

function writeSession(userId: string, remember: boolean): void {
  clearSession();
  try {
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify({ userId }));
  } catch {
    // ignore
  }
}

function clearSession(): void {
  for (const store of [localStorage, sessionStorage]) {
    try {
      store.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }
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
  /** Called by the admin screen when a landlord application is verified. */
  approveLandlordByEmail: (email: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(true);
  const failedAttempts = useRef<Map<string, { count: number; lockedUntil: number }>>(new Map());

  useEffect(() => {
    let cancelled = false;
    purgeLegacyData();
    const users = readUsers();
    setHasAdmin(users.some((u) => u.role === 'admin'));
    const session = readSession();
    if (session) {
      const found = users.find((u) => u.id === session.userId);
      if (found && found.status === 'active') {
        setUser(toPublicUser(found));
      } else {
        clearSession();
      }
    }
    if (!cancelled) setReady(true);
    return () => {
      cancelled = true;
    };
  }, []);

  // DATABASE SWAP: replace the body with a call to your sign-in endpoint.
  const login = useCallback<AuthContextValue['login']>(async (emailInput, password, role, remember) => {
    const email = normalizeEmail(emailInput);
    if (!email || !password) return { ok: false, error: 'Enter your email and password.' };

    const attempt = failedAttempts.current.get(email);
    if (attempt && attempt.lockedUntil > Date.now()) {
      const seconds = Math.ceil((attempt.lockedUntil - Date.now()) / 1000);
      return { ok: false, error: `Too many failed attempts. Try again in ${seconds} seconds.` };
    }

    const found = readUsers().find((u) => u.email === email);
    const hash = found ? await hashPassword(password, found.salt) : null;

    if (!found || !hash || !sameString(hash, found.passwordHash)) {
      const count = (attempt?.count ?? 0) + 1;
      failedAttempts.current.set(email, {
        count: count >= MAX_FAILED_ATTEMPTS ? 0 : count,
        lockedUntil: count >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0,
      });
      return { ok: false, error: 'Incorrect email or password.' };
    }

    if (found.role !== role) {
      return {
        ok: false,
        error: `This account is registered as ${ROLE_LABEL[found.role]}. Select the ${ROLE_LABEL[found.role]} role to sign in.`,
      };
    }
    if (found.status === 'pending') {
      return {
        ok: false,
        error: 'Your landlord account is still waiting for admin verification.',
      };
    }

    failedAttempts.current.delete(email);
    writeSession(found.id, remember);
    const publicUser = toPublicUser(found);
    setUser(publicUser);
    return { ok: true, user: publicUser };
  }, []);

  // DATABASE SWAP: replace the body with a call to your registration endpoint.
  const register = useCallback<AuthContextValue['register']>(async (input) => {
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

    if (input.role === 'admin' && readUsers().some((u) => u.role === 'admin')) {
      return { ok: false, error: 'An admin account already exists.' };
    }

    const salt = randomSalt();
    const passwordHash = await hashPassword(input.password, salt);

    // Check-and-write in one synchronous block so two quick submits can't both pass.
    const users = readUsers();
    if (users.some((u) => u.email === email)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    if (input.role === 'admin' && users.some((u) => u.role === 'admin')) {
      return { ok: false, error: 'An admin account already exists.' };
    }
    const created: StoredUser = {
      id: makeId(),
      fullName,
      email,
      role: input.role,
      mobile: input.mobile.trim(),
      propertyName: input.role === 'landlord' ? propertyName : undefined,
      status: input.role === 'landlord' ? 'pending' : 'active',
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    writeUsers([...users, created]);
    if (created.role === 'admin') setHasAdmin(true);
    return { ok: true, user: toPublicUser(created) };
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const approveLandlordByEmail = useCallback((emailInput: string) => {
    const email = normalizeEmail(emailInput);
    const users = readUsers();
    let changed = false;
    const next = users.map((u) => {
      if (u.email === email && u.role === 'landlord' && u.status !== 'active') {
        changed = true;
        return { ...u, status: 'active' as AccountStatus };
      }
      return u;
    });
    if (changed) writeUsers(next);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, ready, hasAdmin, login, register, logout, approveLandlordByEmail }),
    [user, ready, hasAdmin, login, register, logout, approveLandlordByEmail]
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
