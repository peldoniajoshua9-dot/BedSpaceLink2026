import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';
import { useAdminData } from '../hooks/useAdminData';
import { ActivityTab } from './admin/ActivityTab';
import { BillingTab } from './admin/BillingTab';
import { OverviewTab } from './admin/OverviewTab';
import { PropertiesTab } from './admin/PropertiesTab';
import { UsersTab } from './admin/UsersTab';
import { VerificationTab } from './admin/VerificationTab';
import { useAccountActions } from './admin/accountActions';

type TabId = 'overview' | 'verification' | 'users' | 'properties' | 'billing' | 'activity';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'verification', label: 'Verification' },
  { id: 'users', label: 'Users' },
  { id: 'properties', label: 'Properties' },
  { id: 'billing', label: 'Billing' },
  { id: 'activity', label: 'Activity' },
];

export function AdminVerifyView() {
  const { user } = useAuth();
  const { notifications, showToast, adminTabRequest, clearAdminTabRequest } = useBedspace();
  const { users, properties, invoices, audit, documents, resetRequests, loading, error, reload, act, setRoomHidden, clearRoomPhoto } =
    useAdminData();
  const { request, dialog } = useAccountActions(act, showToast);
  const [tab, setTab] = useState<TabId>('overview');

  // The notification bell can ask for a specific tab.
  useEffect(() => {
    if (!adminTabRequest) return;
    if (TABS.some((t) => t.id === adminTabRequest)) setTab(adminTabRequest as TabId);
    clearAdminTabRequest();
  }, [adminTabRequest, clearAdminTabRequest]);

  const pending = users.filter((u) => u.role === 'landlord' && u.status === 'pending').length;

  return (
    <div className="p-4 sm:p-6 pb-24 max-w-[1280px] w-full mx-auto flex flex-col gap-4 sm:gap-6">
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex gap-1 overflow-x-auto border-b border-light-outline-variant"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`admin-tab-${t.id}`}
              aria-selected={active}
              aria-controls="admin-tabpanel"
              onClick={() => setTab(t.id)}
              className={`relative px-4 py-3 sm:py-2.5 font-label text-[14px] font-semibold whitespace-nowrap cursor-pointer border-b-2 -mb-px transition-colors duration-150 ${
                active
                  ? 'border-light-primary text-light-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {t.label}
              {t.id === 'verification' && pending > 0 && (
                <span className="ml-2 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-[11px] font-semibold">
                  {pending}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-light-outline-variant bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-[14px] flex items-center justify-between gap-3"
        >
          <span>Some data could not be loaded: {error}</span>
          <button
            type="button"
            onClick={() => void reload()}
            className="font-label text-[12px] font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div id="admin-tabpanel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`}>
        {loading ? (
          <p className="py-16 text-center font-body text-[14px] text-light-on-surface-variant">Loading dashboard…</p>
        ) : (
          <>
            {tab === 'overview' && (
              <OverviewTab
                users={users}
                properties={properties}
                invoices={invoices}
                audit={audit}
                resetRequests={resetRequests}
                onGoto={setTab}
                onAction={request}
              />
            )}
            {tab === 'verification' && <VerificationTab users={users} documents={documents} onAction={request} />}
            {tab === 'users' && <UsersTab users={users} resetRequests={resetRequests} currentUserId={user?.id ?? ''} onAction={request} />}
            {tab === 'properties' && (
              <PropertiesTab
                properties={properties}
                onSetHidden={setRoomHidden}
                onClearPhoto={clearRoomPhoto}
                showToast={showToast}
              />
            )}
            {tab === 'billing' && <BillingTab invoices={invoices} users={users} />}
            {tab === 'activity' && <ActivityTab audit={audit} notifications={notifications} />}
          </>
        )}
      </div>

      {dialog}
    </div>
  );
}
