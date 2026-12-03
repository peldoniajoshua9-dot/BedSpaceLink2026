import { BedDouble, Building2, Search, ShieldCheck } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
<<<<<<< HEAD
import type { ActiveScreen } from '../types/bedspace';
=======
import { ActiveScreen } from '../types/bedspace';
>>>>>>> 47a1f2caff120fe32a02604a50300a65aea43113

const NAV_ITEMS: {
  id: ActiveScreen;
  label: string;
  Icon: typeof Search;
}[] = [
  { id: 'finder', label: 'Bedspace Finder', Icon: Search },
  { id: 'landlord', label: 'Landlord Console', Icon: Building2 },
  { id: 'admin', label: 'Admin & Verify', Icon: ShieldCheck },
];

const PROFILE_BY_SCREEN: Record<
  ActiveScreen,
  { initials: string; name: string; role: string; avatarClass: string }
> = {
  finder: {
    initials: 'AR',
    name: 'Andrea Reyes',
    role: 'Verified Tenant',
    avatarClass: 'bg-ice-tint text-deep-cobalt',
  },
  landlord: {
    initials: 'MD',
    name: 'Mabini Dormitory',
    role: 'Verified Landlord',
    avatarClass: 'bg-ice-tint text-deep-cobalt',
  },
  admin: {
    initials: 'SA',
    name: 'System Admin',
    role: 'Compliance & Audit',
    avatarClass: 'bg-deep-cobalt text-light-on-primary',
  },
};

export function Sidebar() {
  const { activeScreen, setActiveScreen, applicants } = useBedspace();
  const profile = PROFILE_BY_SCREEN[activeScreen];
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
            {NAV_ITEMS.map(({ id, label, Icon }) => {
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
          {NAV_ITEMS.map(({ id, label }) => {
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
      </div>
    </>
  );
}
