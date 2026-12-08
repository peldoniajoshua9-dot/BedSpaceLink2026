import { useEffect, useRef, useState } from 'react';
import { Bell, MessageSquare, Receipt } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';

const HEADER_COPY = {
  finder: {
    title: 'Bedspace Finder & Roommate Match',
    subtitle:
      'Select an available bedspace, check compatibility, and record your reservation deposit.',
  },
  landlord: {
    title: 'Occupancy, Billing & Payment Console',
    subtitle:
      'Manage individual bedspace availability, generate monthly invoices, and issue digital receipts.',
  },
  reservations: {
    title: 'My Reservations',
    subtitle: 'Your bedspaces, invoices and payment history in one place.',
  },
  verification: {
    title: 'Landlord Verification',
    subtitle: 'Upload your business permit and government ID so an admin can verify your account.',
  },
  admin: {
    title: 'Admin Dashboard',
    subtitle:
      'Verify landlords, manage accounts, and monitor platform activity, billing and alerts.',
  },
};

/** Where an admin should land when they click a notification. */
function adminTabFor(text: string): string {
  if (/waiting for email confirmation/i.test(text)) return 'users';
  if (/password reset requested/i.test(text)) return 'users';
  if (/verification documents/i.test(text)) return 'verification';
  if (/listed a new room/i.test(text)) return 'properties';
  return 'activity';
}

export function Header() {
  const { user } = useAuth();
  const {
    activeScreen,
    notifications,
    hasUnreadNotifications,
    unreadCount,
    markNotificationsRead,
    openAdminTab,
    generateMonthlyInvoice,
    sendTestAlert,
  } = useBedspace();

  const isAdmin = user?.role === 'admin';
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  // Alerts stay highlighted while the list is open and are marked read when it closes.
  const closeNotifs = () => {
    setNotifOpen(false);
    if (hasUnreadNotifications) markNotificationsRead();
  };

  useEffect(() => {
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
        if (hasUnreadNotifications) markNotificationsRead();
      }
    }
    if (notifOpen) document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside as EventListener);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside as EventListener);
    };
  }, [notifOpen, hasUnreadNotifications, markNotificationsRead]);

  const copy = HEADER_COPY[activeScreen];
  const visible = notifications.slice(0, isAdmin ? 8 : 5);

  return (
    <header className="relative bg-light-surface-container-lowest border-b border-light-outline-variant px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-4 sm:sticky sm:top-0 z-20">
      <div className="min-w-0 flex-1">
        <h1 className="font-headline text-[18px] leading-[24px] sm:text-[24px] sm:leading-[30px] tracking-[-0.15px] font-semibold text-light-on-surface">
          {copy.title}
        </h1>
        <p className="hidden sm:block font-body text-[14px] leading-[20px] text-light-on-surface-variant">{copy.subtitle}</p>
      </div>

      <div className="contents sm:flex sm:items-center sm:gap-2 sm:shrink-0">
        <div className="sm:relative" ref={notifContainerRef}>
          <button
            type="button"
            onClick={() => (notifOpen ? closeNotifs() : setNotifOpen(true))}
            className="relative inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-ice-tint hover:text-light-primary transition-colors duration-150 cursor-pointer"
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={notifOpen}
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-light-error text-light-on-error font-label text-[10px] leading-[18px] font-semibold text-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute inset-x-3 top-full mt-1 sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[22rem] rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg z-30 overflow-hidden">
              <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2">
                <span className="font-headline text-[14px] font-semibold text-light-on-surface">
                  Notifications{unreadCount > 0 ? ` (${unreadCount} new)` : ''}
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      closeNotifs();
                      openAdminTab('activity');
                    }}
                    className="font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                )}
              </div>

              {visible.length === 0 ? (
                <p className="px-4 py-8 text-center font-body text-[13px] text-light-on-surface-variant">
                  You have no notifications yet.
                </p>
              ) : (
                <ul className="divide-y divide-light-outline-variant max-h-[60dvh] sm:max-h-96 overflow-y-auto">
                  {visible.map((item) => {
                    const content = (
                      <>
                        <span className="px-1.5 py-0.5 rounded bg-ice-tint text-deep-cobalt font-mono text-[11px] font-medium shrink-0">
                          {item.channel}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-body text-[13px] leading-[18px] text-light-on-surface ${
                              item.read ? '' : 'font-semibold'
                            }`}
                          >
                            {item.text}
                          </p>
                          <span className="font-label text-[11px] text-light-on-surface-variant">{item.time}</span>
                        </div>
                        {!item.read && (
                          <span className="mt-1.5 w-2 h-2 rounded-full bg-royal-blue shrink-0" aria-label="Unread" />
                        )}
                      </>
                    );
                    const rowClass = `w-full px-4 py-3 flex items-start gap-2.5 text-left ${
                      item.read ? '' : 'bg-ice-tint/40'
                    }`;
                    return (
                      <li key={item.id}>
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => {
                              closeNotifs();
                              openAdminTab(adminTabFor(item.text));
                            }}
                            className={`${rowClass} hover:bg-ice-tint cursor-pointer`}
                          >
                            {content}
                          </button>
                        ) : (
                          <div className={rowClass}>{content}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {activeScreen === 'landlord' && (
          <button
            type="button"
            onClick={generateMonthlyInvoice}
            className="order-last w-full sm:w-auto sm:order-none justify-center inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt transition-colors duration-150 cursor-pointer sm:whitespace-nowrap shrink-0"
          >
            <Receipt className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-[14px] font-semibold">Generate monthly invoices</span>
          </button>
        )}

        {activeScreen === 'admin' && (
          <button
            type="button"
            onClick={sendTestAlert}
            className="order-last w-full sm:w-auto sm:order-none justify-center inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-ice-tint transition-colors duration-150 cursor-pointer sm:whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-[14px] font-semibold">Send test alert</span>
          </button>
        )}
      </div>
    </header>
  );
}
