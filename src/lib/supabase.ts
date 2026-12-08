import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Read the email-link details now: the client removes them from the address bar once it starts.
const linkHash = typeof window !== 'undefined' ? window.location.hash : '';
const linkParams = new URLSearchParams(linkHash.replace(/^#/, ''));

/** True when this page was opened from a "reset your password" email link. */
export const openedFromRecoveryLink = linkParams.get('type') === 'recovery';

/** Set when an email link is invalid or has expired. */
export const emailLinkProblem: string | null = linkParams.get('error_code')
  ? 'That email link is invalid or has expired. Request a new one.'
  : null;

/** Where email links should send people. Set VITE_SITE_URL to your live site so links never point at localhost. */
export const siteUrl: string =
  ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').trim().replace(/\/$/, '') ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export const supabaseConfigured = Boolean(url && anonKey);

/** Names (never values) of the variables that are empty, for the setup notice. */
export const missingEnvVars: string[] = [
  ...(url ? [] : ['VITE_SUPABASE_URL']),
  ...(anonKey ? [] : ['VITE_SUPABASE_ANON_KEY']),
];

// Normally the login is saved for the whole browser, so every tab of the site shares it.
// For testing several roles at once, set VITE_PER_TAB_LOGIN=true in .env.local: each tab then
// keeps its own login, and closing the tab signs you out.
const perTabLogin = (import.meta.env.VITE_PER_TAB_LOGIN as string | undefined) === 'true';

const authOptions = {
  persistSession: true,
  autoRefreshToken: true,
  ...(perTabLogin ? { storage: window.sessionStorage } : {}),
};

// Falls back to placeholders so the app can render a "not configured" screen
// instead of crashing on import.
export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'missing-anon-key', {
  auth: authOptions,
});
