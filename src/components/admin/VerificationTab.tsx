import { useMemo, useState } from 'react';
import type { AccountAction, AdminDoc, AdminUser } from '../../hooks/useAdminData';
import type { AccountStatus } from '../../context/AuthContext';
import { ActionButton, Badge, DataTable, Panel, Th, formatDate, inputClass } from './ui';
import type { Tone } from './ui';
import { displayName } from './accountActions';
import { DocumentsDialog } from './DocumentsDialog';

export const STATUS_TONE: Record<AccountStatus, Tone> = {
  active: 'success',
  pending: 'warning',
  rejected: 'error',
  suspended: 'error',
};

const FILTERS: { value: 'pending' | 'all' | AccountStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'active', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'all', label: 'All' },
];

export function VerificationTab({
  users,
  documents,
  onAction,
}: {
  users: AdminUser[];
  documents: AdminDoc[];
  onAction: (user: AdminUser, action: AccountAction) => void;
}) {
  const [reviewing, setReviewing] = useState<AdminUser | null>(null);
  const docCount = (id: string) => documents.filter((d) => d.landlordId === id).length;
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('pending');
  const landlords = useMemo(() => users.filter((u) => u.role === 'landlord'), [users]);
  const rows = useMemo(
    () => (filter === 'all' ? landlords : landlords.filter((u) => u.status === filter)),
    [landlords, filter]
  );

  return (
    <Panel
      title="Landlord Verification Queue"
      subtitle="Verify business permits and government IDs before listings go live."
      actions={
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          aria-label="Filter applications"
          className={inputClass}
        >
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label} ({f.value === 'all' ? landlords.length : landlords.filter((u) => u.status === f.value).length})
            </option>
          ))}
        </select>
      }
    >
      <DataTable
        isEmpty={rows.length === 0}
        empty={filter === 'pending' ? 'No applications are waiting for review.' : 'No landlords match this filter.'}
        head={
          <>
            <Th>Applicant / Property</Th>
            <Th>Contact</Th>
            <Th>Documents</Th>
            <Th>Applied</Th>
            <Th>Status</Th>
            <Th right>Action</Th>
          </>
        }
      >
        {rows.map((u) => (
          <tr key={u.id} className="hover:bg-light-surface-container-low transition-colors duration-150">
            <td className="px-4 py-3">
              <span className="block font-body text-[14px] font-medium text-light-on-surface">{displayName(u)}</span>
              <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                {u.fullName}
              </span>
              {!u.emailConfirmed && (
                <span className="mt-1 inline-block">
                  <Badge tone="warning">Email not confirmed</Badge>
                </span>
              )}
            </td>
            <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant">
              <span className="block">{u.email}</span>
              <span className="block">{u.mobile}</span>
            </td>
            <td className="px-4 py-3">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <Badge tone={docCount(u.id) === 2 ? 'success' : 'warning'}>{docCount(u.id)}/2 uploaded</Badge>
                <ActionButton variant="outline" onClick={() => setReviewing(u)}>
                  Review
                </ActionButton>
              </div>
            </td>
            <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant whitespace-nowrap">
              {formatDate(u.createdAt)}
            </td>
            <td className="px-4 py-3">
              <Badge tone={STATUS_TONE[u.status]}>
                {u.status === 'active' ? 'Verified' : u.status[0].toUpperCase() + u.status.slice(1)}
              </Badge>
            </td>
            <td className="px-4 py-3 text-right whitespace-nowrap">
              <div className="inline-flex gap-2">
                {!u.emailConfirmed && (
                  <ActionButton onClick={() => onAction(u, 'confirm_email')}>Confirm email</ActionButton>
                )}
                {u.emailConfirmed && u.status === 'pending' && (
                  <>
                    <ActionButton disabled={docCount(u.id) < 2} onClick={() => onAction(u, 'verify')}>
                      Verify
                    </ActionButton>
                    <ActionButton variant="danger" onClick={() => onAction(u, 'reject')}>
                      Reject
                    </ActionButton>
                  </>
                )}
                {u.emailConfirmed && u.status === 'rejected' && (
                  <ActionButton disabled={docCount(u.id) < 2} onClick={() => onAction(u, 'verify')}>
                    Approve
                  </ActionButton>
                )}
                {u.emailConfirmed && u.status === 'active' && (
                  <ActionButton variant="danger" onClick={() => onAction(u, 'suspend')}>
                    Suspend
                  </ActionButton>
                )}
                {u.emailConfirmed && u.status === 'suspended' && (
                  <ActionButton variant="outline" onClick={() => onAction(u, 'reactivate')}>
                    Reactivate
                  </ActionButton>
                )}
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
      {reviewing && <DocumentsDialog landlord={reviewing} documents={documents} onClose={() => setReviewing(null)} />}
    </Panel>
  );
}
