<<<<<<< HEAD
import { BedDouble, Building2, FileCheck, LogOut, Search, ShieldCheck } from 'lucide-react';
=======
import { BedDouble, Building2, ClipboardList, FileCheck, LogOut, Search, ShieldCheck } from 'lucide-react';
>>>>>>> 197174b (Tenant)
import { screensFor, useAuth } from '../context/AuthContext';
import type { Role } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';
import type { ActiveScreen } from '../types/bedspace';

const NAV_ITEMS: {
  id: ActiveScreen;
  label: string;
  Icon: typeof Search;
}[] = [
  { id: 'finder', label: 'Bedspace Finder', Icon: Search },
  { id: 'reservations', label: 'My Reservations', Icon: ClipboardList },
  { id: 'landlord', label: 'Landlord Console', Icon: Building2 },
  { id: 'admin', label: 'Admin Dashboard', Icon: ShieldCheck },
  { id: 'verification', label: 'Verification', Icon: FileCheck },
];

const ROLE_DESCRIPTION: Record<Role, string> = {
  tenant: 'Tenant',
  landlord: 'Verified Landlord',
  admin: 'Platform Administrator',
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return (first + last).toUpperCase();
}

export function Sidebar() {
  const { activeScreen, setActiveScreen, applicants } = useBedspace();
  const { user, logout } = useAuth();
  if (!user) return null;

  const navItems = NAV_ITEMS.filter(({ id }) => screensFor(user).includes(id));
  const profile = {
    initials: getInitials(user.fullName),
    name: user.fullName,
    role: user.role === 'landlord' && user.status === 'pending' ? 'Awaiting verification' : ROLE_DESCRIPTION[user.role],
    avatarClass:
      user.role === 'admin'
        ? 'bg-deep-cobalt text-light-on-primary'
        : 'bg-ice-tint text-deep-cobalt',
  };
  const pendingVerifyCount = applicants.filter((a) => a.status === 'Pending').length;

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex min-h-screen bg-light-surface-container-low border-r border-light-outline-variant p-4 flex-col justify-between gap-6 sticky top-0 h-screen">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <BedDouble className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="font-headline text-[20px] font-semibold text-deep-cobalt block leading-none whitespace-nowrap">
                BedspaceLink
              </span>
              <span className="font-label text-[11px] font-semibold tracking-[0.3px] text-light-on-surface-variant block mt-0.5 whitespace-nowrap">
                Reservation &amp; Ops
              </span>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {navItems.map(({ id, label, Icon }) => {
              const isActive = activeScreen === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveScreen(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded font-label text-[14px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-ice-tint text-deep-cobalt'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </span>
                  {id === 'admin' && pendingVerifyCount > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-light-warning shrink-0">
                      {pendingVerifyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2">
          <div className="p-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center font-headline text-[14px] font-semibold shrink-0 ${profile.avatarClass}`}
            >
              {profile.initials}
            </div>
            <div className="min-w-0">
              <p className="font-label text-[14px] font-semibold text-light-on-surface truncate">
                {profile.name}
              </p>
              <p className="font-label text-[11px] font-semibold text-light-on-surface-variant truncate">
                {profile.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-ice-tint hover:text-light-primary font-label text-[14px] font-semibold transition-colors duration-150 cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Navigation Strip */}
      <div className="lg:hidden bg-light-surface-container-low border-b border-light-outline-variant px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <BedDouble className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-headline text-[17px] font-semibold text-deep-cobalt whitespace-nowrap">
            BedspaceLink
          </span>
        </div>
        <nav aria-label="Mobile navigation" className="flex items-center gap-1 overflow-x-auto">
          {navItems.map(({ id, label }) => {
            const isActive = activeScreen === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveScreen(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-1.5 rounded font-label text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-ice-tint text-deep-cobalt'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={logout}
          aria-label="Sign out"
          className="p-2 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-primary shrink-0 cursor-pointer"
        >
          <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
