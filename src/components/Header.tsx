import { useEffect, useRef, useState } from 'react';
import { Bell, MessageSquare, Receipt, UserPlus } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';

interface HeaderProps {
  onOpenRegister: () => void;
}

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
  admin: {
    title: 'Admin Verification & System Monitor',
    subtitle:
      'Approve landlord registrations and audit automated SMS and Email transaction alerts.',
  },
};

export function Header({ onOpenRegister }: HeaderProps) {
  const {
    activeScreen,
    setActiveScreen,
    notifications,
    hasUnreadNotifications,
    markNotificationsRead,
    generateMonthlyInvoice,
    sendTestAlert,
  } = useBedspace();

  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    if (notifOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const copy = HEADER_COPY[activeScreen];

  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20">
      <div className="min-w-0">
        <h1 className="font-headline text-[24px] leading-[30px] tracking-[-0.15px] font-semibold text-light-on-surface">
          {copy.title}
        </h1>
        <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
          {copy.subtitle}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {activeScreen !== 'admin' && (
          <div className="relative" ref={notifContainerRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                markNotificationsRead();
              }}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-ice-tint hover:text-light-primary transition-colors duration-150 cursor-pointer"
              aria-label="Transaction notifications"
              aria-expanded={notifOpen}
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {hasUnreadNotifications && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-royal-blue" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg z-30 overflow-hidden">
                <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between">
                  <span className="font-headline text-[14px] font-semibold text-light-on-surface">
                    Recent Alerts
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      setActiveScreen('admin');
                    }}
                    className="font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
                  >
                    View full log
                  </button>
                </div>
                <ul className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
                  {notifications.slice(0, 5).map((item) => (
                    <li key={item.id} className="px-4 py-3 flex items-start gap-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-ice-tint text-deep-cobalt font-mono text-[11px] font-medium shrink-0">
                        {item.channel}
                      </span>
                      <div className="min-w-0">
                        <p className="font-body text-[13px] leading-[18px] text-light-on-surface">
                          {item.text}
                        </p>
                        <span className="font-label text-[11px] text-light-on-surface-variant">
                          {item.time}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeScreen === 'finder' && (
          <button
            type="button"
            onClick={onOpenRegister}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-ice-tint transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-[14px] font-semibold">Register account</span>
          </button>
        )}

        {activeScreen === 'landlord' && (
          <button
            type="button"
            onClick={generateMonthlyInvoice}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Receipt className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-[14px] font-semibold">
              Generate monthly invoices
            </span>
          </button>
        )}

        {activeScreen === 'admin' && (
          <button
            type="button"
            onClick={sendTestAlert}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-ice-tint transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-[14px] font-semibold">Send test alert</span>
          </button>
        )}
      </div>
    </header>
  );
}
