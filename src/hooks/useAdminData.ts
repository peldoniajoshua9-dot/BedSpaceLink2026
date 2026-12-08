import { useCallback, useEffect, useRef, useState } from 'react';
import { siteUrl, supabase } from '../lib/supabase';
import { removeRoomPhoto } from '../lib/roomPhotos';
import type { AccountStatus, Role } from '../context/AuthContext';
import type { InvoiceStatus } from '../types/bedspace';

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  role: Role;
  propertyName: string | null;
  status: AccountStatus;
  emailConfirmed: boolean;
  createdAt: string;
}

export interface AdminProperty {
  id: string;
  image: string;
  photoCount: number;
  hidden: boolean;
  name: string;
  shortLabel: string;
  location: string;
  rate: number;
  landlordId: string;
  landlordName: string;
  landlordStatus: AccountStatus;
  available: number;
  reserved: number;
  occupied: number;
}

export interface AdminInvoice {
  invoiceNo: string;
  landlordId: string;
  tenant: string;
  bed: string;
  dueDate: string;
  billed: number;
  paid: number;
  status: InvoiceStatus;
  createdAt: string;
}

export interface AdminDoc {
  landlordId: string;
  kind: 'business_permit' | 'government_id';
  path: string;
  fileName: string;
  uploadedAt: string;
}

export interface AdminResetRequest {
  profileId: string;
  requestedAt: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  role: Role;
  property_name: string | null;
  status: AccountStatus;
  email_confirmed: boolean;
  created_at: string;
}

interface RoomRow {
  id: string;
  image: string;
  photos: string[] | null;
  is_hidden: boolean;
  name: string;
  short_label: string;
  location: string;
  rate: number;
  landlord_id: string;
  beds: { status: 'Available' | 'Reserved' | 'Occupied'; photo: string | null }[] | null;
}

interface InvoiceRow {
  invoice_no: string;
  landlord_id: string;
  tenant_name: string;
  bed_label: string;
  due_date: string;
  billed: number;
  paid: number;
  status: InvoiceStatus;
  created_at: string;
}

interface DocRow {
  landlord_id: string;
  kind: 'business_permit' | 'government_id';
  path: string;
  file_name: string;
  uploaded_at: string;
}

interface AuditRow {
  id: string;
  actor_name: string;
  action: string;
  target_name: string;
  detail: string;
  created_at: string;
}

export type AccountAction = 'verify' | 'reject' | 'suspend' | 'reactivate' | 'confirm_email' | 'send_reset';
export interface ResetLink {
  link: string;
  email: string;
  name: string;
}

export type ActionResult = { ok: true; resetLink?: ResetLink } | { ok: false; error: string };

/** Platform-wide data for the admin dashboard, kept fresh with Realtime. */
export function useAdminData() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [properties, setProperties] = useState<AdminProperty[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoice[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [documents, setDocuments] = useState<AdminDoc[]>([]);
  const [resetRequests, setResetRequests] = useState<AdminResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    try {
      const [profilesRes, roomsRes, invoicesRes, auditRes, docsRes, resetRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, email, mobile, role, property_name, status, email_confirmed, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('rooms')
          .select('id, image, photos, is_hidden, name, short_label, location, rate, landlord_id, beds(status, photo)')
          .order('created_at', { ascending: false }),
        supabase
          .from('invoices')
          .select('invoice_no, landlord_id, tenant_name, bed_label, due_date, billed, paid, status, created_at')
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('audit_log')
          .select('id, actor_name, action, target_name, detail, created_at')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.from('landlord_documents').select('landlord_id, kind, path, file_name, uploaded_at'),
        supabase
          .from('password_reset_requests')
          .select('profile_id, requested_at')
          .is('handled_at', null)
          .order('requested_at', { ascending: false }),
      ]);
      if (!mounted.current) return;

      const firstError = profilesRes.error || roomsRes.error || invoicesRes.error || auditRes.error || docsRes.error || resetRes.error;
      setError(firstError ? firstError.message : null);

      const profiles = (profilesRes.data ?? []) as ProfileRow[];
      const userList: AdminUser[] = profiles.map((p) => ({
        id: p.id,
        fullName: p.full_name,
        email: p.email,
        mobile: p.mobile,
        role: p.role,
        propertyName: p.property_name,
        status: p.status,
        emailConfirmed: p.email_confirmed,
        createdAt: p.created_at,
      }));
      setUsers(userList);

      const byId = new Map(userList.map((u) => [u.id, u]));
      setProperties(
        ((roomsRes.data ?? []) as unknown as RoomRow[]).map((r) => {
          const beds = r.beds ?? [];
          const landlord = byId.get(r.landlord_id);
          return {
            id: r.id,
            image: r.photos?.[0] ?? r.image,
            photoCount:
              (r.photos && r.photos.length > 0 ? r.photos.length : r.image ? 1 : 0) + beds.filter((b) => b.photo).length,
            hidden: r.is_hidden,
            name: r.name,
            shortLabel: r.short_label,
            location: r.location,
            rate: r.rate,
            landlordId: r.landlord_id,
            landlordName: landlord?.propertyName || landlord?.fullName || 'Unknown landlord',
            landlordStatus: landlord?.status ?? 'active',
            available: beds.filter((b) => b.status === 'Available').length,
            reserved: beds.filter((b) => b.status === 'Reserved').length,
            occupied: beds.filter((b) => b.status === 'Occupied').length,
          };
        })
      );

      setInvoices(
        ((invoicesRes.data ?? []) as InvoiceRow[]).map((i) => ({
          invoiceNo: i.invoice_no,
          landlordId: i.landlord_id,
          tenant: i.tenant_name,
          bed: i.bed_label,
          dueDate: i.due_date,
          billed: i.billed,
          paid: i.paid,
          status: i.status,
          createdAt: i.created_at,
        }))
      );

      setResetRequests(
        ((resetRes.data ?? []) as { profile_id: string; requested_at: string }[]).map((r) => ({
          profileId: r.profile_id,
          requestedAt: r.requested_at,
        }))
      );

      setDocuments(
        ((docsRes.data ?? []) as DocRow[]).map((d) => ({
          landlordId: d.landlord_id,
          kind: d.kind,
          path: d.path,
          fileName: d.file_name,
          uploadedAt: d.uploaded_at,
        }))
      );

      setAudit(
        ((auditRes.data ?? []) as AuditRow[]).map((a) => ({
          id: a.id,
          actor: a.actor_name,
          action: a.action,
          target: a.target_name,
          detail: a.detail,
          createdAt: a.created_at,
        }))
      );
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Network error. Check your connection.');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();

    let timer: number | null = null;
    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => void load(), 400);
    };
    const channel = supabase.channel('bedspacelink-admin-dashboard');
    for (const table of ['profiles', 'rooms', 'beds', 'invoices', 'audit_log', 'landlord_documents', 'password_reset_requests']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, schedule);
    }
    channel.subscribe();

    return () => {
      mounted.current = false;
      if (timer !== null) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  const usersRef = useRef<AdminUser[]>([]);
  usersRef.current = users;

  const act = useCallback(
    async (userId: string, action: AccountAction, reason = ''): Promise<ActionResult> => {
      if (action === 'send_reset') {
        // A server function creates the one-time link; the admin sends it from their own Gmail.
        const { data, error: fnError } = await supabase.functions.invoke('admin-reset-link', {
          body: { profileId: userId, redirectTo: siteUrl },
        });
        if (fnError || !data?.link) {
          let message = 'Could not create the reset link.';
          const response = (fnError as { context?: Response } | null)?.context;
          if (response && typeof response.json === 'function') {
            try {
              const parsed = (await response.json()) as { error?: string };
              if (parsed.error) message = parsed.error;
            } catch {
              /* keep the default message */
            }
          }
          if (/not found|404|failed to send/i.test(fnError?.message ?? '') && message.startsWith('Could not')) {
            message = 'The reset-link function is not deployed yet. Follow the setup steps for admin-reset-link.';
          }
          return { ok: false, error: message };
        }
        await supabase.rpc('log_password_reset_sent', { p_profile_id: userId });
        await load();
        return { ok: true, resetLink: { link: data.link as string, email: data.email as string, name: data.name as string } };
      }

      const { error: rpcError } =
        action === 'verify'
          ? await supabase.rpc('verify_landlord', { p_profile_id: userId })
          : action === 'confirm_email'
            ? await supabase.rpc('confirm_email', { p_profile_id: userId })
            : await supabase.rpc('set_account_status', {
                p_profile_id: userId,
                p_status: action === 'reject' ? 'rejected' : action === 'suspend' ? 'suspended' : 'active',
                p_reason: reason,
              });
      if (rpcError) return { ok: false, error: rpcError.message };
      await load();
      return { ok: true };
    },
    [load]
  );

  const setRoomHidden = useCallback(
    async (roomId: string, hidden: boolean, reason = ''): Promise<ActionResult> => {
      const { error: rpcError } = await supabase.rpc('set_room_hidden', {
        p_room: roomId,
        p_hidden: hidden,
        p_reason: reason,
      });
      if (rpcError) return { ok: false, error: rpcError.message };
      await load();
      return { ok: true };
    },
    [load]
  );

  const clearRoomPhoto = useCallback(
    async (roomId: string, reason = ''): Promise<ActionResult> => {
      const { data, error: rpcError } = await supabase.rpc('clear_room_photo', {
        p_room: roomId,
        p_reason: reason,
      });
      if (rpcError) return { ok: false, error: rpcError.message };
      (Array.isArray(data) ? data : []).forEach((url) => void removeRoomPhoto(String(url)));
      await load();
      return { ok: true };
    },
    [load]
  );

  return { users, properties, invoices, audit, documents, resetRequests, loading, error, reload: load, act, setRoomHidden, clearRoomPhoto };
}
