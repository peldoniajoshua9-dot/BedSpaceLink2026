import { useMemo } from 'react';
import type {
  AdminInvoice,
  AdminProperty,
  AdminResetRequest,
  AdminUser,
  AuditEntry,
  AccountAction,
} from '../../hooks/useAdminData';
import { ActionButton, Badge, Panel, StackedBar, StatCard, formatDateTime, peso } from './ui';
import { displayName } from './accountActions';

export function isOverdue(inv: AdminInvoice): boolean {
  if (inv.status === 'Paid') return false;
  const [y, m, d] = inv.dueDate.split('-').map(Number);
  return new Date(y, m - 1, d).getTime() < new Date().setHours(0, 0, 0, 0);
}

export function OverviewTab({
  users,
  properties,
  invoices,
  audit,
  resetRequests,
  onGoto,
  onAction,
}: {
  users: AdminUser[];
  properties: AdminProperty[];
  invoices: AdminInvoice[];
  audit: AuditEntry[];
  resetRequests: AdminResetRequest[];
  onGoto: (tab: 'verification' | 'billing' | 'activity') => void;
  onAction: (user: AdminUser, action: AccountAction) => void;
}) {
  const stats = useMemo(() => {
    const tenants = users.filter((u) => u.role === 'tenant').length;
    const landlords = users.filter((u) => u.role === 'landlord');
    const pending = landlords.filter((u) => u.status === 'pending');
    const live = properties.filter((p) => p.landlordStatus === 'active' && !p.hidden);
    const beds = live.reduce(
      (acc, p) => ({
        available: acc.available + p.available,
        reserved: acc.reserved + p.reserved,
        occupied: acc.occupied + p.occupied,
      }),
      { available: 0, reserved: 0, occupied: 0 }
    );
    const totalBeds = beds.available + beds.reserved + beds.occupied;
    const taken = beds.reserved + beds.occupied;
    const billed = invoices.reduce((s, i) => s + i.billed, 0);
    const collected = invoices.reduce((s, i) => s + i.paid, 0);
    const overdue = invoices.filter(isOverdue);
    return {
      tenants,
      landlords: landlords.length,
      verifiedLandlords: landlords.filter((u) => u.status === 'active').length,
      pending,
      unconfirmed: users.filter((u) => !u.emailConfirmed),
      suspended: users.filter((u) => u.status === 'suspended').length,
      liveProperties: live.length,
      beds,
      totalBeds,
      occupancy: totalBeds === 0 ? 0 : Math.round((taken / totalBeds) * 100),
      billed,
      collected,
      outstanding: billed - collected,
      overdueCount: overdue.length,
      overdueAmount: overdue.reduce((s, i) => s + (i.billed - i.paid), 0),
      statusCounts: {
        Paid: invoices.filter((i) => i.status === 'Paid').length,
        Partial: invoices.filter((i) => i.status === 'Partial deposit').length,
        Unpaid: invoices.filter((i) => i.status === 'Unpaid' && !isOverdue(i)).length,
        Overdue: overdue.length,
      },
    };
  }, [users, properties, invoices]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Total users" value={users.length} hint={`${stats.tenants} tenants · ${stats.landlords} landlords`} />
        <StatCard
          label="Pending verifications"
          value={stats.pending.length}
          tone={stats.pending.length > 0 ? 'warning' : 'neutral'}
          hint="Landlords awaiting review"
        />
        <StatCard
          label="Live properties"
          value={stats.liveProperties}
          tone="primary"
          hint={`${stats.verifiedLandlords} verified landlords`}
        />
        <StatCard label="Bed occupancy" value={`${stats.occupancy}%`} tone="primary" hint={`${stats.totalBeds} beds listed`} />
        <StatCard label="Collected" value={peso(stats.collected)} tone="success" hint={`of ${peso(stats.billed)} billed`} />
        <StatCard
          label="Outstanding"
          value={peso(stats.outstanding)}
          tone={stats.overdueCount > 0 ? 'error' : 'neutral'}
          hint={stats.overdueCount > 0 ? `${stats.overdueCount} overdue (${peso(stats.overdueAmount)})` : 'Nothing overdue'}
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="flex flex-col gap-6">
        <Panel
          title="Password reset requests"
          subtitle="People who forgot their password. Send them a reset link."
        >
          {resetRequests.length === 0 ? (
            <p className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
              No one is waiting for a password reset.
            </p>
          ) : (
            <ul className="divide-y divide-light-outline-variant">
              {resetRequests.slice(0, 5).map((r) => {
                const u = users.find((x) => x.id === r.profileId);
                if (!u) return null;
                return (
                  <li key={r.profileId} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="block font-body text-[14px] font-medium text-light-on-surface truncate">
                        {displayName(u)}
                      </span>
                      <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant truncate">
                        {u.email} · asked {formatDateTime(r.requestedAt)}
                      </span>
                    </div>
                    <ActionButton onClick={() => onAction(u, 'send_reset')}>Create reset link</ActionButton>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Email confirmations"
          subtitle="New accounts cannot sign in until you confirm their email"
        >
          {stats.unconfirmed.length === 0 ? (
            <p className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
              Every account has a confirmed email.
            </p>
          ) : (
            <ul className="divide-y divide-light-outline-variant">
              {stats.unconfirmed.slice(0, 5).map((u) => (
                <li key={u.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block font-body text-[14px] font-medium text-light-on-surface truncate">
                      {displayName(u)}
                    </span>
                    <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant truncate">
                      {u.role} · {u.email}
                    </span>
                  </div>
                  <ActionButton onClick={() => onAction(u, 'confirm_email')}>Confirm email</ActionButton>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Needs attention"
          subtitle="Landlord applications waiting for your decision"
          actions={
            stats.pending.length > 0 ? (
              <ActionButton variant="outline" onClick={() => onGoto('verification')}>
                Open queue
              </ActionButton>
            ) : undefined
          }
        >
          {stats.pending.length === 0 ? (
            <p className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
              All caught up. No applications are waiting.
            </p>
          ) : (
            <ul className="divide-y divide-light-outline-variant">
              {stats.pending.slice(0, 5).map((u) => (
                <li key={u.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block font-body text-[14px] font-medium text-light-on-surface truncate">
                      {displayName(u)}
                    </span>
                    <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant truncate">
                      {u.fullName} · {u.email}
                    </span>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <ActionButton onClick={() => onGoto('verification')}>Review</ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Bed status" subtitle="Across verified landlords' listings">
            <div className="p-4">
              <StackedBar
                parts={[
                  { label: 'Available', value: stats.beds.available, className: 'bg-light-success' },
                  { label: 'Reserved', value: stats.beds.reserved, className: 'bg-light-warning' },
                  { label: 'Occupied', value: stats.beds.occupied, className: 'bg-deep-cobalt' },
                ]}
              />
            </div>
          </Panel>
          <Panel
            title="Invoice status"
            subtitle={`${invoices.length} invoice${invoices.length === 1 ? '' : 's'} on the platform`}
            actions={
              <ActionButton variant="outline" onClick={() => onGoto('billing')}>
                View billing
              </ActionButton>
            }
          >
            <div className="p-4">
              <StackedBar
                parts={[
                  { label: 'Paid', value: stats.statusCounts.Paid, className: 'bg-light-success' },
                  { label: 'Partial', value: stats.statusCounts.Partial, className: 'bg-royal-blue' },
                  { label: 'Unpaid', value: stats.statusCounts.Unpaid, className: 'bg-light-warning' },
                  { label: 'Overdue', value: stats.statusCounts.Overdue, className: 'bg-light-error' },
                ]}
              />
            </div>
          </Panel>
        </div>
      </div>

      <Panel
        title="Recent admin activity"
        subtitle="Latest account decisions"
        actions={
          <ActionButton variant="outline" onClick={() => onGoto('activity')}>
            Full activity
          </ActionButton>
        }
      >
        {audit.length === 0 ? (
          <p className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
            No admin actions recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-light-outline-variant">
            {audit.slice(0, 5).map((a) => (
              <li key={a.id} className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Badge tone="primary">{a.action}</Badge>
                <span className="font-body text-[14px] text-light-on-surface">{a.target}</span>
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant ml-auto">
                  {a.actor} · {formatDateTime(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
