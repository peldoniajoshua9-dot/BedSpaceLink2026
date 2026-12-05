import { useMemo, useState } from 'react';
import { useBedspace } from '../context/BedspaceContext';
import type { Invoice } from '../types/bedspace';
import { ReceiptViewerModal, RecordPaymentModal } from './Modals';
import { RoomsManager } from './RoomManagement';

export function LandlordConsoleView() {
  const { rooms, invoices, receiptsCount, cycleRoomBedStatus } = useBedspace();
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [viewingReceiptInvoice, setViewingReceiptInvoice] = useState<Invoice | null>(null);

  const kpis = useMemo(() => {
    const allBeds = rooms.flatMap((r) => r.beds);
    const activeBeds = allBeds.filter((b) => b.status !== 'Available').length;
    const occupancyPct = allBeds.length > 0 ? Math.round((activeBeds / allBeds.length) * 100) : 0;
    const collected = invoices.reduce((sum, inv) => sum + inv.paid, 0);
    const pending = invoices.reduce(
      (sum, inv) => sum + Math.max(0, inv.billed - inv.paid),
      0
    );

    return {
      occupancyPct,
      activeBeds,
      totalBeds: allBeds.length,
      collected,
      pending,
    };
  }, [invoices, rooms]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesQuery =
        !q ||
        inv.id.toLowerCase().includes(q) ||
        inv.tenant.toLowerCase().includes(q) ||
        inv.bed.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [invoiceSearch, invoices, statusFilter]);

  return (
    <div className="p-6 pb-24 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Live Occupancy
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-deep-cobalt">
            {kpis.occupancyPct}%
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
            {kpis.activeBeds} of {kpis.totalBeds} bedspaces active
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Revenue Collected (Dec)
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-light-success">
            ₱{kpis.collected.toLocaleString()}
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Deposits &amp; monthly rent
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Pending Balances
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-light-warning">
            ₱{kpis.pending.toLocaleString()}
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Partial deposits &amp; due
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Receipts Issued
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-light-on-surface">
            {receiptsCount}
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Auto-sent via SMS/Email
          </span>
        </article>
      </section>

      {/* Rooms, photos and bedspaces (create / edit / delete) */}
      <RoomsManager />

      {/* Individual Bedspace Availability Matrix */}
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              Individual Bedspace Availability
            </h2>
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
              Click any bedspace slot to cycle status between Available, Reserved, and Occupied.
            </p>
          </div>
          <div className="flex items-center gap-3 font-label text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-deep-cobalt">
              <span className="w-2.5 h-2.5 rounded-full bg-ice-tint border border-royal-blue" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5 text-light-warning">
              <span className="w-2.5 h-2.5 rounded-full bg-light-warning-container" />
              Reserved
            </span>
            <span className="inline-flex items-center gap-1.5 text-light-success">
              <span className="w-2.5 h-2.5 rounded-full bg-light-success-container" />
              Occupied
            </span>
          </div>
        </div>

        {rooms.length === 0 && (
          <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low p-8 text-center">
            <p className="font-headline text-[16px] font-semibold text-light-on-surface">
              No rooms yet
            </p>
            <p className="font-body text-[14px] text-light-on-surface-variant mt-1">
              Add a room in “My Rooms & Photos” above and its bedspaces will appear here.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3"
            >
              <h3 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
                {room.name}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {room.beds.map((bed) => {
                  const statusClass =
                    bed.status === 'Available'
                      ? 'bg-ice-tint border-royal-blue text-deep-cobalt'
                      : bed.status === 'Reserved'
                        ? 'bg-light-warning-container border-light-warning text-light-on-warning-container'
                        : 'bg-light-success-container border-light-success text-light-on-success-container';

                  return (
                    <button
                      key={bed.code}
                      type="button"
                      onClick={() => cycleRoomBedStatus(room.id, bed.code)}
                      className={`p-2.5 rounded border text-left transition-transform active:scale-[0.98] cursor-pointer ${statusClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-semibold">{bed.code}</span>
                        <span className="font-label text-[11px] font-semibold">{bed.status}</span>
                      </div>
                      <span className="block font-body text-[12px] truncate mt-0.5">
                        {bed.status === 'Available' ? 'Open slot' : bed.tenant}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monthly Billing & Payment Tracking Table */}
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
        <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              Monthly Billing &amp; Payment Tracking
            </h2>
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
              Record partial deposits, settle invoices, and open digital receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              placeholder="Search tenant or invoice..."
              className="w-56 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial deposit">Partial deposit</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Invoice ID
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Tenant &amp; Bedspace
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Due Date
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant text-right"
                >
                  Billed / Paid
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant text-right"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center font-body text-[14px] text-light-on-surface-variant"
                  >
                    {invoices.length === 0
                      ? 'No invoices yet. They appear here when tenants reserve a bedspace or you generate monthly invoices.'
                      : 'No invoices match the current filter.'}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const badgeClass =
                    inv.status === 'Paid'
                      ? 'bg-light-success-container text-light-on-success-container'
                      : inv.status === 'Partial deposit'
                        ? 'bg-light-warning-container text-light-on-warning-container'
                        : inv.status === 'Unpaid'
                          ? 'bg-light-surface-container-high text-light-on-surface-variant'
                          : 'bg-light-error-container text-light-on-error-container';

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-150"
                    >
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-deep-cobalt whitespace-nowrap">
                        {inv.id}
                      </td>
                      <td className="px-4 py-3">
                        <span className="block font-body text-[14px] text-light-on-surface">
                          {inv.tenant}
                        </span>
                        <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                          {inv.bed}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-body text-[14px] text-light-on-surface-variant whitespace-nowrap">
                        {inv.due}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[13px] font-medium tabular-nums whitespace-nowrap">
                        <span className="text-light-on-surface">
                          ₱{inv.paid.toLocaleString()}
                        </span>
                        <span className="text-light-on-surface-variant">
                          {' '}
                          / ₱{inv.billed.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold ${badgeClass}`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {inv.status !== 'Paid' ? (
                          <button
                            type="button"
                            onClick={() => setPayingInvoice(inv)}
                            className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[11px] font-semibold cursor-pointer"
                          >
                            Record payment
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setViewingReceiptInvoice(inv)}
                            className="px-2.5 py-1 rounded border border-light-outline-variant text-light-primary hover:bg-ice-tint font-label text-[11px] font-semibold cursor-pointer"
                          >
                            View receipt
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <RecordPaymentModal
        invoice={payingInvoice}
        onClose={() => setPayingInvoice(null)}
      />

      <ReceiptViewerModal
        invoice={viewingReceiptInvoice}
        onClose={() => setViewingReceiptInvoice(null)}
      />
    </div>
  );
}
