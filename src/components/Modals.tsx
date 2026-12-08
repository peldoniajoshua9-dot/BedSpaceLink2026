import React, { useEffect, useState } from 'react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBedspace } from '../context/BedspaceContext';
import type { Invoice, Listing, ReceiptRecord } from '../types/bedspace';
import { BedPhoto } from './BedPhoto';

interface ReservationModalProps {
  booking: { listing: Listing; bedId: string } | null;
  onClose: () => void;
}

export function ReservationModal({ booking, onClose }: ReservationModalProps) {
  const { reserveBedspace } = useBedspace();
  const { user } = useAuth();
  const accountMobile = user?.mobile ?? '';
  const [depositAmount, setDepositAmount] = useState('');
  const [channel, setChannel] = useState('GCash');
  const [phone, setPhone] = useState(accountMobile);
  const [receipt, setReceipt] = useState<ReceiptRecord | null>(null);

  useEffect(() => {
    if (booking) {
      setDepositAmount(String(booking.listing.deposit));
      setChannel('GCash');
      setPhone(accountMobile);
      setReceipt(null);
    }
  }, [booking, accountMobile]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (booking) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [booking, onClose]);

  if (!booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.max(1000, Number(depositAmount) || booking.listing.deposit);
    const result = await reserveBedspace({
      listingId: booking.listing.id,
      bedId: booking.bedId,
      amount: numericAmount,
      channel,
      phone,
    });
    if (result) {
      setReceipt(result);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserve-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="reserve-modal-title"
              className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface"
            >
              Confirm Bedspace Reservation
            </h2>
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
              {booking.listing.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {!receipt ? (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
              <div className="w-20 aspect-[4/3] rounded overflow-hidden border border-light-outline-variant bg-light-surface-container shrink-0">
                <BedPhoto
                  src={booking.listing.beds.find((b) => b.id === booking.bedId)?.photo}
                  code={booking.bedId}
                  compact
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant block">
                  Selected Bedspace
                </span>
                <span className="font-body text-[16px] font-semibold text-deep-cobalt">
                  Bedspace {booking.bedId}
                </span>
              </div>
              <div className="text-right">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant block">
                  Monthly Rate
                </span>
                <span className="font-mono text-[13px] font-medium tabular-nums text-light-on-surface">
                  ₱{booking.listing.rate.toLocaleString()}/mo
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Digital deposit or partial payment (₱)
              </span>
              <input
                type="number"
                min={1000}
                step={100}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-[13px] tabular-nums text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
              />
              <span className="font-label text-[11px] text-light-on-surface-variant">
                Minimum ₱1,500 deposit holds the bedspace for 48 hours.
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Payment channel
              </span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[14px] text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
              >
                <option value="GCash">GCash Instant Transfer</option>
                <option value="Maya">Maya Wallet</option>
                <option value="Bank Transfer">InstaPay / Bank Transfer</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Mobile number for SMS receipt
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-[13px] text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
              />
            </label>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-[14px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] font-semibold cursor-pointer"
              >
                Confirm &amp; record deposit
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="p-4 rounded-md bg-light-success-container text-light-on-success-container flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-body text-[16px] font-semibold leading-[22px]">
                  Reservation confirmed &amp; deposit recorded
                </p>
                <p className="font-body text-[14px] leading-[20px]">
                  Digital receipt generated and sent via SMS &amp; Email.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-2">
              <div className="flex justify-between gap-4">
                <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                  Receipt Number
                </span>
                <span className="font-mono text-[13px] font-medium text-deep-cobalt">
                  {receipt.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                  Bedspace
                </span>
                <span className="font-body text-[14px] text-light-on-surface">
                  {receipt.bedLabel}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                  Deposit Paid
                </span>
                <span className="font-mono text-[13px] font-medium tabular-nums text-light-success">
                  ₱{receipt.amount.toLocaleString()}.00
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                  Channel
                </span>
                <span className="font-body text-[14px] text-light-on-surface">
                  {receipt.channel}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface RegisterModalProps {
  open: boolean;
  onClose: () => void;
}

export function RegisterModal({ open, onClose }: RegisterModalProps) {
  const { registerAccount } = useBedspace();
  const [role, setRole] = useState<'Tenant' | 'Landlord'>('Tenant');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [propertyName, setPropertyName] = useState('');

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (open) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    registerAccount({ role, fullName, email, propertyName });
    setFullName('');
    setEmail('');
    setPropertyName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-center justify-between">
          <h2
            id="register-modal-title"
            className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface"
          >
            Create BedspaceLink Account
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2">
            <label
              className={`flex items-center gap-2 p-2.5 rounded border cursor-pointer transition-colors ${
                role === 'Tenant'
                  ? 'border-royal-blue bg-ice-tint'
                  : 'border-light-outline-variant bg-light-surface-container-lowest'
              }`}
            >
              <input
                type="radio"
                name="role"
                value="Tenant"
                checked={role === 'Tenant'}
                onChange={() => setRole('Tenant')}
                className="text-royal-blue focus:ring-royal-blue"
              />
              <span
                className={`font-label text-[12px] font-semibold ${
                  role === 'Tenant' ? 'text-deep-cobalt' : 'text-light-on-surface'
                }`}
              >
                Tenant
              </span>
            </label>

            <label
              className={`flex items-center gap-2 p-2.5 rounded border cursor-pointer transition-colors ${
                role === 'Landlord'
                  ? 'border-royal-blue bg-ice-tint'
                  : 'border-light-outline-variant bg-light-surface-container-lowest'
              }`}
            >
              <input
                type="radio"
                name="role"
                value="Landlord"
                checked={role === 'Landlord'}
                onChange={() => setRole('Landlord')}
                className="text-royal-blue focus:ring-royal-blue"
              />
              <span
                className={`font-label text-[12px] font-semibold ${
                  role === 'Landlord' ? 'text-deep-cobalt' : 'text-light-on-surface'
                }`}
              >
                Landlord / Manager
              </span>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Full name
            </span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded border border-light-outline-variant px-3 py-2 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            />
          </label>

          {role === 'Landlord' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Dormitory / Residence name
              </span>
              <input
                type="text"
                required
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                placeholder="e.g. Dapitan Student Suites"
                className="w-full rounded border border-light-outline-variant px-3 py-2 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Email address
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="marco@example.ph"
              className="w-full rounded border border-light-outline-variant px-3 py-2 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] font-semibold cursor-pointer"
          >
            Register &amp; verify via SMS
          </button>
        </form>
      </div>
    </div>
  );
}

interface RecordPaymentModalProps {
  invoice: Invoice | null;
  onClose: () => void;
}

export function RecordPaymentModal({ invoice, onClose }: RecordPaymentModalProps) {
  const { recordInvoicePayment } = useBedspace();
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (invoice) {
      setAmount(String(Math.max(100, invoice.billed - invoice.paid)));
    }
  }, [invoice]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (invoice) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const remaining = Math.max(0, invoice.billed - invoice.paid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(100, Number(amount) || remaining);
    await recordInvoicePayment(invoice.id, numeric);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-center justify-between">
          <h2
            id="payment-modal-title"
            className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface"
          >
            Record Payment
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
            {invoice.id} · {invoice.tenant} ({invoice.bed}) — Remaining balance: ₱
            {remaining.toLocaleString()}
          </p>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Amount received (₱)
            </span>
            <input
              type="number"
              min={100}
              step={100}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full rounded border border-light-outline-variant px-3 py-2 font-mono text-[13px] tabular-nums focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] font-semibold cursor-pointer"
          >
            Save payment &amp; issue receipt
          </button>
        </form>
      </div>
    </div>
  );
}

interface ReceiptViewerModalProps {
  invoice: Invoice | null;
  onClose: () => void;
}

export function ReceiptViewerModal({ invoice, onClose }: ReceiptViewerModalProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (invoice) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [invoice, onClose]);

  if (!invoice) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-viewer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-center justify-between">
          <h2
            id="receipt-viewer-title"
            className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface"
          >
            Official Digital Receipt
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 rounded-md bg-light-success-container text-light-on-success-container flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-body text-[15px] font-semibold">Settled in full</p>
            <p className="font-body text-[13px]">
              Auto-dispatched to {invoice.tenant} via SMS &amp; Email.
            </p>
          </div>
        </div>

        <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-2.5">
          <div className="flex justify-between">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Receipt No.
            </span>
            <span className="font-mono text-[13px] font-medium text-deep-cobalt">
              {invoice.receiptNumber || '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Invoice ID
            </span>
            <span className="font-mono text-[13px] text-light-on-surface">{invoice.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Tenant &amp; Bedspace
            </span>
            <span className="font-body text-[14px] text-light-on-surface">
              {invoice.tenant} · {invoice.bed}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Payment Channel
            </span>
            <span className="font-body text-[14px] text-light-on-surface">
              {invoice.channel || 'GCash'}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-light-outline-variant">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Total Paid
            </span>
            <span className="font-mono text-[14px] font-semibold tabular-nums text-light-success">
              ₱{invoice.paid.toLocaleString()}.00
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 [&>button]:flex-1 sm:[&>button]:flex-none [&>button]:justify-center">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant text-light-primary hover:bg-ice-tint font-label text-[14px] font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
