/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import { AdminVerifyView } from './components/AdminVerifyView';
import { BedspaceFinderView } from './components/BedspaceFinderView';
import { Header } from './components/Header';
import { LandlordConsoleView } from './components/LandlordConsoleView';
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { AuthProvider, screensFor, useAuth } from './context/AuthContext';
import type { AuthUser } from './context/AuthContext';
import { BedspaceProvider, useBedspace } from './context/BedspaceContext';
import { ResetPasswordView } from './components/ResetPasswordView';
import { MyReservationsView } from './components/MyReservationsView';
import { LandlordVerificationView } from './components/LandlordVerificationView';
import { missingEnvVars, supabaseConfigured } from './lib/supabase';

function AppShell({ user }: { user: AuthUser }) {
  const { activeScreen, setActiveScreen } = useBedspace();
  const allowedScreens = screensFor(user);

  // Land on the right screen for this role whenever someone signs in.
  useEffect(() => {
    setActiveScreen(screensFor({ role: user.role, status: user.status })[0]);
  }, [user.id, user.role, user.status, setActiveScreen]);

  // Never stay on a screen this role is not allowed to open.
  useEffect(() => {
    if (!allowedScreens.includes(activeScreen)) {
      setActiveScreen(allowedScreens[0]);
    }
  }, [activeScreen, allowedScreens, setActiveScreen]);

  const canView = allowedScreens.includes(activeScreen);

  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-[240px_1fr] bg-light-surface text-light-on-surface">
      <Sidebar />

      <div className="flex flex-col min-h-dvh min-w-0">
        <Header />

        <main className="flex-1">
          {canView && activeScreen === 'finder' && <BedspaceFinderView />}
          {canView && activeScreen === 'reservations' && <MyReservationsView />}
          {canView && activeScreen === 'landlord' && <LandlordConsoleView />}
          {canView && activeScreen === 'admin' && <AdminVerifyView />}
          {canView && activeScreen === 'verification' && <LandlordVerificationView />}
        </main>
      </div>
    </div>
  );
}

/** True when the address is /admin (the admin sign-in page). */
const ON_ADMIN_PATH = typeof window !== 'undefined' && /^\/admin(\/|$)/i.test(window.location.pathname);

function Root() {
  const { user, ready, recovering, logout } = useAuth();

  // Opening /admin while signed in as a tenant or landlord signs that person out,
  // so the admin sign-in page shows instead of the page they were on. This happens once, when
  // the page opens: a sign-in that happens later in another tab is left alone (the session is
  // shared between tabs), and this tab just shows the admin sign-in page.
  const leavingForAdmin = ON_ADMIN_PATH && !recovering && user !== null && user.role !== 'admin';
  const checkedOnOpen = useRef(false);
  useEffect(() => {
    if (!ready || checkedOnOpen.current) return;
    checkedOnOpen.current = true;
    if (leavingForAdmin) logout();
  }, [ready, leavingForAdmin, logout]);

  // The admin dashboard only opens at /admin. A new tab at the normal address shares the admin's
  // saved sign-in, but it shows the public sign-in page (the admin is not signed out in the other tab).
  const adminOffAdminPath = !ON_ADMIN_PATH && user !== null && user.role === 'admin';
  const showApp = user !== null && !leavingForAdmin && !adminOffAdminPath;

  if (!ready) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-[14px]">
        Loading…
      </div>
    );
  }

  return (
    <>
      {recovering ? <ResetPasswordView /> : showApp && user ? <AppShell user={user} /> : <LoginView />}
      <Toast />
    </>
  );
}

function SetupNotice() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-light-surface text-light-on-surface p-6">
      <div className="max-w-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-3">
        <h1 className="font-headline text-[20px] font-semibold">Supabase is not configured</h1>
        <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
          Copy <code>.env.example</code> to <code>.env</code>, set <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev server. See the README for the
          one-time database setup.
        </p>
        <p className="font-body text-[13px] leading-[18px] text-light-on-surface-variant">
          Not found by the app: <code>{missingEnvVars.join(', ')}</code>. If the file is saved, restart the dev
          server (Ctrl+C, then <code>npm run dev</code>). If this runs on a hosting site, add these as Environment
          Variables there and redeploy.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  if (!supabaseConfigured) return <SetupNotice />;
  return (
    <AuthProvider>
      <BedspaceProvider>
        <Root />
      </BedspaceProvider>
    </AuthProvider>
  );
}
