import { useMemo, useState } from 'react';
import { BedDouble, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';
import { useMyReservations } from '../hooks/useMyReservations';
import type { MyBedspace, MyInvoice } from '../hooks/useMyReservations';
import type { Invoice } from '../types/bedspace';
import { Badge, DataTable, Panel, StatCard, Th, formatDateTime, formatDueDate, peso } from './admin/ui';
import type { Tone } from './admin/ui';
import { ReceiptViewerModal } from './Modals';

type Shown = 'Paid' | 'Partial deposit' | 'Unpaid' | 'Overdue';
const TONE: Record<Shown, Tone> = { Paid: 'success', 'Partial deposit': 'primary', Unpaid: 'warning', Overdue: 'error' };

function shownStatus(inv: MyInvoice): Shown {
  if (inv.status === 'Paid') return 'Paid';
  const [y, m, d] = inv.dueDate.split('-').map(Number);
  return new Date(y, m - 1, d).getTime() < new Date().setHours(0, 0, 0, 0) ? 'Overdue' : inv.status;
}

function Photo({ bed }: { bed: MyBedspace }) {
  const [failed, setFailed] = useState(false);
  if (!bed.image || failed) {
    return (
      <div className="w-full h-full bg-ice-tint flex items-center justify-center" aria-label="No photo">
        <BedDouble className="w-8 h-8 text-deep-cobalt/70" aria-hidden="true" />
      </div>
    );
  }
  return <img src={bed.image} alt={bed.roomName} onError={() => setFailed(true)} className="w-full h-full object-cover" />;
}

/** The tenant's bedspaces, invoices and payment history. */
export function MyReservationsView() {
  const { user } = useAuth();
  const { setActiveScreen } = useBedspace();
  const { beds, invoices, receipts, loading, error, reload } = useMyReservations(user?.id ?? null);
  const [receiptFor, setReceiptFor] = useState<Invoice | null>(null);

  const totals = useMemo(() => {
    const paid = invoices.reduce((s, i) => s + i.paid, 0);
    const balance = invoices.reduce((s, i) => s + (i.billed - i.paid), 0);
    return { paid, balance };
  }, [invoices]);

  if (!user) return null;

  const openReceipt = (inv: MyInvoice) =>
    setReceiptFor({
      id: inv.invoiceNo,
      tenant: inv.tenantName,
      bed: inv.bedLabel,
      due: formatDueDate(inv.dueDate),
      billed: inv.billed,
      paid: inv.paid,
      status: inv.status,
      receiptNumber: inv.receiptNumber ?? undefined,
      channel: inv.channel ?? undefined,
    });

  if (loading) {
    return <p className="py-16 text-center font-body text-[14px] text-light-on-surface-variant">Loading your reservations…</p>;
  }

  return (
    <div className="p-4 sm:p-6 pb-24 max-w-[1100px] w-full mx-auto flex flex-col gap-4 sm:gap-6">
      {error && (
        <div
          role="alert"
          className="rounded-md border border-light-outline-variant bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-[14px] flex items-center justify-between gap-3"
        >
          <span>Some data could not be loaded: {error}</span>
          <button type="button" onClick={() => void reload()} className="font-label text-[12px] font-semibold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="My bedspaces" value={beds.length} tone="primary" />
        <StatCard label="Total paid" value={peso(totals.paid)} tone="success" />
        <StatCard
          label="Balance due"
          value={peso(totals.balance)}
          tone={totals.balance > 0 ? 'warning' : 'neutral'}
          hint={totals.balance > 0 ? 'Pay your landlord to settle it' : 'You are all paid up'}
        />
      </section>

      <Panel title="My bedspaces" subtitle="Where you are staying or have a reservation">
        {beds.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-3">
            <p className="font-body text-[14px] text-light-on-surface-variant">You haven&apos;t reserved a bedspace yet.</p>
            <button
              type="button"
              onClick={() => setActiveScreen('finder')}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-cobalt cursor-pointer"
            >
              Find a bedspace
            </button>
          </div>
        ) : (
          <ul className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {beds.map((b) => {
              const hasPin = typeof b.latitude === 'number' && typeof b.longitude === 'number';
              return (
                <li key={b.bedId} className="rounded-md border border-light-outline-variant overflow-hidden flex flex-col sm:flex-row">
                  <div className="sm:w-40 h-36 sm:h-auto shrink-0 bg-light-surface-container-low">
                    <Photo bed={b} />
                  </div>
                  <div className="p-4 flex flex-col gap-2 min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="block font-headline text-[16px] font-semibold text-light-on-surface">{b.roomName}</span>
                        <span className="block font-body text-[13px] text-light-on-surface-variant">{b.location}</span>
                      </div>
                      <Badge tone={b.status === 'Occupied' ? 'success' : 'warning'}>
                        {b.status === 'Occupied' ? 'Moved in' : 'Reserved'}
                      </Badge>
                    </div>
                    <span className="font-body text-[13px] text-light-on-surface tabular-nums">
                      Bed {b.shortLabel}-{b.bedCode} · {peso(b.rate)}/month
                    </span>
                    {b.status === 'Reserved' && (
                      <p className="font-body text-[12px] text-light-on-surface-variant">
                        Your landlord confirms your move-in. Contact them to arrange it.
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-1">
                      <span className="font-body text-[13px] text-light-on-surface-variant">{b.landlordName}</span>
                      {b.landlordMobile && (
                        <a
                          href={`tel:${b.landlordMobile.replace(/[\s-]/g, '')}`}
                          className="inline-flex items-center gap-1 font-label text-[12px] font-semibold text-light-primary hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          {b.landlordMobile}
                        </a>
                      )}
                      {hasPin && (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=17/${b.latitude}/${b.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-label text-[12px] font-semibold text-light-primary hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                          View on map
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Invoices" subtitle="What you were billed and what you have paid">
        <DataTable
          isEmpty={invoices.length === 0}
          empty="No invoices yet. One is created when you reserve a bedspace."
          head={
            <>
              <Th>Invoice</Th>
              <Th>Bed</Th>
              <Th>Due</Th>
              <Th right>Billed</Th>
              <Th right>Paid</Th>
              <Th right>Balance</Th>
              <Th>Status</Th>
              <Th right>Receipt</Th>
            </>
          }
        >
          {invoices.map((i) => {
            const s = shownStatus(i);
            return (
              <tr key={i.invoiceNo} className="hover:bg-light-surface-container-low transition-colors duration-150">
                <td className="px-4 py-3 font-mono text-[12px] text-light-on-surface whitespace-nowrap">{i.invoiceNo}</td>
                <td className="px-4 py-3 font-body text-[14px] text-light-on-surface">{i.bedLabel}</td>
                <td className="px-4 py-3 font-body text-[13px] text-light-on-surface-variant whitespace-nowrap">{formatDueDate(i.dueDate)}</td>
                <td className="px-4 py-3 font-body text-[14px] tabular-nums text-right">{peso(i.billed)}</td>
                <td className="px-4 py-3 font-body text-[14px] tabular-nums text-right">{peso(i.paid)}</td>
                <td className="px-4 py-3 font-body text-[14px] tabular-nums text-right">{peso(i.billed - i.paid)}</td>
                <td className="px-4 py-3">
                  <Badge tone={TONE[s]}>{s}</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  {i.receiptNumber ? (
                    <button
                      type="button"
                      onClick={() => openReceipt(i)}
                      className="px-3 py-1 rounded border border-light-outline-variant font-label text-[11px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer"
                    >
                      View
                    </button>
                  ) : (
                    <span className="font-label text-[11px] text-light-on-surface-variant">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Panel>

      <Panel title="Payment history" subtitle="Every payment recorded for you">
        {receipts.length === 0 ? (
          <p className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">No payments recorded yet.</p>
        ) : (
          <ul className="divide-y divide-light-outline-variant">
            {receipts.map((r) => (
              <li key={r.receiptNumber} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block font-mono text-[12px] text-light-on-surface">{r.receiptNumber}</span>
                  <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                    {r.bedLabel} · {r.channel} · {formatDateTime(r.createdAt)}
                  </span>
                </div>
                <span className="font-headline text-[16px] font-semibold tabular-nums text-light-success">{peso(r.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ReceiptViewerModal invoice={receiptFor} onClose={() => setReceiptFor(null)} />
    </div>
  );
}
