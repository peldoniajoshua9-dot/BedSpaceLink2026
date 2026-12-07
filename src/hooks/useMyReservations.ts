import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { InvoiceStatus } from '../types/bedspace';

export interface MyBedspace {
  bedId: string;
  bedCode: string;
  status: 'Available' | 'Reserved' | 'Occupied';
  roomId: string;
  roomName: string;
  shortLabel: string;
  location: string;
  image: string;
  rate: number;
  deposit: number;
  landlordName: string;
  landlordMobile: string;
  latitude: number | null;
  longitude: number | null;
}

export interface MyInvoice {
  invoiceNo: string;
  tenantName: string;
  bedLabel: string;
  dueDate: string;
  billed: number;
  paid: number;
  status: InvoiceStatus;
  receiptNumber: string | null;
  channel: string | null;
}

export interface MyReceipt {
  receiptNumber: string;
  bedLabel: string;
  amount: number;
  channel: string;
  createdAt: string;
  invoiceNo: string | null;
}

interface BedRow {
  bed_id: string;
  bed_code: string;
  bed_status: MyBedspace['status'];
  room_id: string;
  room_name: string;
  short_label: string;
  location: string;
  image: string;
  rate: number;
  deposit: number;
  landlord_name: string;
  landlord_mobile: string;
  latitude: number | null;
  longitude: number | null;
}

interface InvoiceRow {
  invoice_no: string;
  tenant_name: string;
  bed_label: string;
  due_date: string;
  billed: number;
  paid: number;
  status: InvoiceStatus;
  receipt_number: string | null;
  channel: string | null;
}

interface ReceiptRow {
  receipt_number: string;
  bed_label: string;
  amount: number;
  channel: string;
  created_at: string;
  invoices: { invoice_no: string } | { invoice_no: string }[] | null;
}

/** The signed-in tenant's bedspaces, invoices and receipts, kept fresh with Realtime. */
export function useMyReservations(userId: string | null) {
  const [beds, setBeds] = useState<MyBedspace[]>([]);
  const [invoices, setInvoices] = useState<MyInvoice[]>([]);
  const [receipts, setReceipts] = useState<MyReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [bedsRes, invoicesRes, receiptsRes] = await Promise.all([
        supabase.rpc('my_reservations'),
        supabase
          .from('invoices')
          .select('invoice_no, tenant_name, bed_label, due_date, billed, paid, status, receipt_number, channel')
          .order('created_at', { ascending: false }),
        supabase
          .from('receipts')
          .select('receipt_number, bed_label, amount, channel, created_at, invoices(invoice_no)')
          .order('created_at', { ascending: false }),
      ]);
      if (!mounted.current) return;

      const firstError = bedsRes.error || invoicesRes.error || receiptsRes.error;
      setError(firstError ? firstError.message : null);

      setBeds(
        ((bedsRes.data ?? []) as BedRow[]).map((b) => ({
          bedId: b.bed_id,
          bedCode: b.bed_code,
          status: b.bed_status,
          roomId: b.room_id,
          roomName: b.room_name,
          shortLabel: b.short_label,
          location: b.location,
          image: b.image,
          rate: b.rate,
          deposit: b.deposit,
          landlordName: b.landlord_name,
          landlordMobile: b.landlord_mobile,
          latitude: b.latitude,
          longitude: b.longitude,
        }))
      );
      setInvoices(
        ((invoicesRes.data ?? []) as InvoiceRow[]).map((i) => ({
          invoiceNo: i.invoice_no,
          tenantName: i.tenant_name,
          bedLabel: i.bed_label,
          dueDate: i.due_date,
          billed: i.billed,
          paid: i.paid,
          status: i.status,
          receiptNumber: i.receipt_number,
          channel: i.channel,
        }))
      );
      setReceipts(
        ((receiptsRes.data ?? []) as unknown as ReceiptRow[]).map((r) => ({
          receiptNumber: r.receipt_number,
          bedLabel: r.bed_label,
          amount: r.amount,
          channel: r.channel,
          createdAt: r.created_at,
          invoiceNo: Array.isArray(r.invoices) ? (r.invoices[0]?.invoice_no ?? null) : (r.invoices?.invoice_no ?? null),
        }))
      );
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Network error. Check your connection.');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    mounted.current = true;
    void load();

    let timer: number | null = null;
    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => void load(), 400);
    };
    const channel = supabase.channel(`bedspacelink-reservations-${userId ?? 'none'}`);
    for (const table of ['beds', 'bed_assignments', 'invoices', 'receipts']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, schedule);
    }
    channel.subscribe();

    return () => {
      mounted.current = false;
      if (timer !== null) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [load, userId]);

  return { beds, invoices, receipts, loading, error, reload: load };
}
