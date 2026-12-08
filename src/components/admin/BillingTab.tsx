import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AdminInvoice, AdminUser } from '../../hooks/useAdminData';
import { Badge, DataTable, Panel, StatCard, Th, formatDueDate, inputClass, peso } from './ui';
import type { Tone } from './ui';
import { isOverdue } from './OverviewTab';

type Shown = 'Paid' | 'Partial deposit' | 'Unpaid' | 'Overdue';
const TONE: Record<Shown, Tone> = {
  Paid: 'success',
  'Partial deposit': 'primary',
  Unpaid: 'warning',
  Overdue: 'error',
};

function shownStatus(inv: AdminInvoice): Shown {
  return isOverdue(inv) ? 'Overdue' : inv.status;
}

export function BillingTab({ invoices, users }: { invoices: AdminInvoice[]; users: AdminUser[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | Shown>('all');

  const landlordName = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => map.set(u.id, u.propertyName || u.fullName));
    return map;
  }, [users]);

  const totals = useMemo(() => {
    const billed = invoices.reduce((s, i) => s + i.billed, 0);
    const collected = invoices.reduce((s, i) => s + i.paid, 0);
    return {
      billed,
      collected,
      outstanding: billed - collected,
      rate: billed === 0 ? 0 : Math.round((collected / billed) * 100),
    };
  }, [invoices]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((i) => {
      if (status !== 'all' && shownStatus(i) !== status) return false;
      if (!q) return true;
      return (
        i.invoiceNo.toLowerCase().includes(q) ||
        i.tenant.toLowerCase().includes(q) ||
        i.bed.toLowerCase().includes(q) ||
        (landlordName.get(i.landlordId) ?? '').toLowerCase().includes(q)
      );
    });
  }, [invoices, query, status, landlordName]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total billed" value={peso(totals.billed)} hint={`${invoices.length} invoices`} />
        <StatCard label="Collected" value={peso(totals.collected)} tone="success" />
        <StatCard label="Outstanding" value={peso(totals.outstanding)} tone={totals.outstanding > 0 ? 'warning' : 'neutral'} />
        <StatCard label="Collection rate" value={`${totals.rate}%`} tone="primary" />
      </section>

      <Panel
        title="Invoices"
        subtitle={`Showing ${rows.length} of ${invoices.length} (most recent 500)`}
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
                placeholder="Search invoice, tenant, landlord…"
                aria-label="Search invoices"
                className={`${inputClass} pl-8 w-full sm:w-60`}
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              aria-label="Filter by status"
              className={inputClass}
            >
              <option value="all">All statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial deposit">Partial deposit</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>
        }
      >
        <DataTable
          isEmpty={rows.length === 0}
          empty={invoices.length === 0 ? 'No invoices yet. They appear when tenants reserve a bed or landlords bill.' : 'No invoices match your filters.'}
          head={
            <>
              <Th>Invoice</Th>
              <Th>Tenant / Bed</Th>
              <Th>Landlord</Th>
              <Th>Due</Th>
              <Th right>Billed</Th>
              <Th right>Paid</Th>
              <Th>Status</Th>
            </>
          }
        >
          {rows.map((i) => {
            const s = shownStatus(i);
            return (
              <tr key={i.invoiceNo} className="hover:bg-light-surface-container-low transition-colors duration-150">
                <td className="px-4 py-3 font-mono text-[12px] text-light-on-surface whitespace-nowrap">{i.invoiceNo}</td>
                <td className="px-4 py-3">
                  <span className="block font-body text-[14px] text-light-on-surface">{i.tenant}</span>
                  <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">{i.bed}</span>
                </td>
                <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant">
                  {landlordName.get(i.landlordId) ?? '—'}
                </td>
                <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant whitespace-nowrap">
                  {formatDueDate(i.dueDate)}
                </td>
                <td className="px-4 py-3 font-body text-[14px] tabular-nums text-right">{peso(i.billed)}</td>
                <td className="px-4 py-3 font-body text-[14px] tabular-nums text-right">{peso(i.paid)}</td>
                <td className="px-4 py-3">
                  <Badge tone={TONE[s]}>{s}</Badge>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Panel>
    </div>
  );
}
