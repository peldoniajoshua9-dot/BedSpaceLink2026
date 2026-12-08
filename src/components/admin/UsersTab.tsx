import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AccountAction, AdminResetRequest, AdminUser } from '../../hooks/useAdminData';
import type { Role } from '../../context/AuthContext';
import { ROLE_LABEL } from '../../context/AuthContext';
import { ActionButton, Badge, DataTable, Panel, Th, formatDate, inputClass } from './ui';
import { STATUS_TONE } from './VerificationTab';

export function UsersTab({
  users,
  resetRequests,
  currentUserId,
  onAction,
}: {
  users: AdminUser[];
  resetRequests: AdminResetRequest[];
  currentUserId: string;
  onAction: (user: AdminUser, action: AccountAction) => void;
}) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'all' | Role>('all');
  const [status, setStatus] = useState<'all' | AdminUser['status']>('all');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (role !== 'all' && u.role !== role) return false;
      if (status !== 'all' && u.status !== status) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mobile.replace(/[\s-]/g, '').includes(q.replace(/[\s-]/g, '')) ||
        (u.propertyName ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, query, role, status]);

  return (
    <Panel
      title="All users"
      subtitle={`${rows.length} of ${users.length} account${users.length === 1 ? '' : 's'}`}
      actions={
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search
              className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, phone…"
              aria-label="Search users"
              className={`${inputClass} pl-8 w-full sm:w-56`}
            />
          </div>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            aria-label="Filter by role"
            className={inputClass}
          >
            <option value="all">All roles</option>
            <option value="tenant">Tenants</option>
            <option value="landlord">Landlords</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            aria-label="Filter by status"
            className={inputClass}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      }
    >
      <DataTable
        isEmpty={rows.length === 0}
        empty={users.length === 0 ? 'No accounts yet.' : 'No users match your filters.'}
        head={
          <>
            <Th>User</Th>
            <Th>Role</Th>
            <Th>Mobile</Th>
            <Th>Joined</Th>
            <Th>Status</Th>
            <Th right>Action</Th>
          </>
        }
      >
        {rows.map((u) => {
          const isSelf = u.id === currentUserId;
          return (
            <tr key={u.id} className="hover:bg-light-surface-container-low transition-colors duration-150">
              <td className="px-4 py-3">
                <span className="block font-body text-[14px] font-medium text-light-on-surface">
                  {u.fullName}
                  {isSelf && <span className="ml-1.5 font-label text-[11px] text-light-on-surface-variant">(you)</span>}
                </span>
                <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                  {u.email}
                  {u.role === 'landlord' && u.propertyName ? ` · ${u.propertyName}` : ''}
                </span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {!u.emailConfirmed && <Badge tone="warning">Email not confirmed</Badge>}
                  {resetRequests.some((r) => r.profileId === u.id) && <Badge tone="primary">Reset requested</Badge>}
                </span>
              </td>
              <td className="px-4 py-3">
                <Badge tone={u.role === 'admin' ? 'primary' : 'neutral'}>{ROLE_LABEL[u.role]}</Badge>
              </td>
              <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant whitespace-nowrap">
                {u.mobile || '—'}
              </td>
              <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant whitespace-nowrap">
                {formatDate(u.createdAt)}
              </td>
              <td className="px-4 py-3">
                <Badge tone={STATUS_TONE[u.status]}>{u.status[0].toUpperCase() + u.status.slice(1)}</Badge>
              </td>
              <td className="px-4 py-3 text-right">
                {u.role === 'admin' || isSelf ? (
                  <span className="font-label text-[11px] text-light-on-surface-variant">—</span>
                ) : (
                  <div className="inline-flex flex-wrap justify-end gap-2">
                    {!u.emailConfirmed && (
                      <ActionButton onClick={() => onAction(u, 'confirm_email')}>Confirm email</ActionButton>
                    )}
                    <ActionButton variant="outline" onClick={() => onAction(u, 'send_reset')}>
                      Create reset link
                    </ActionButton>
                    {u.status === 'active' ? (
                      <ActionButton variant="danger" onClick={() => onAction(u, 'suspend')}>
                        Suspend
                      </ActionButton>
                    ) : u.status === 'suspended' ? (
                      <ActionButton variant="outline" onClick={() => onAction(u, 'reactivate')}>
                        Reactivate
                      </ActionButton>
                    ) : (
                      <ActionButton onClick={() => onAction(u, 'verify')}>
                        {u.status === 'pending' ? 'Verify' : 'Approve'}
                      </ActionButton>
                    )}
                  </div>
                )}
              </td>
            </tr>
          );
        })}
      </DataTable>
    </Panel>
  );
}
