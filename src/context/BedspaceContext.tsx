import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { removeRoomPhoto, uploadPhotoItems } from '../lib/roomPhotos';
import { bedCodeAt } from '../lib/bedCodes';
import type {
  ActiveScreen,
  Applicant,
  BedStatus,
  Invoice,
  InvoiceStatus,
  Listing,
  NewRoomInput,
  RoomPhotoItem,
  BedPhotoMap,
  NotificationLog,
  ReceiptRecord,
  RoomOccupancy,
  RoommatePref,
  RoomPolicy,
} from '../types/bedspace';

interface ToastState {
  message: string;
  tone: 'info' | 'success';
}

interface BedspaceContextValue {
  activeScreen: ActiveScreen;
  setActiveScreen: (screen: ActiveScreen) => void;
  listings: Listing[];
  /** Rooms owned by the signed-in landlord. */
  myListings: Listing[];
  rooms: RoomOccupancy[];
  invoices: Invoice[];
  applicants: Applicant[];
  notifications: NotificationLog[];
  receiptsCount: number;
  hasUnreadNotifications: boolean;
  unreadCount: number;
  /** Admin only: jump to a dashboard tab (used by the notification bell). */
  openAdminTab: (tab: string) => void;
  adminTabRequest: string | null;
  clearAdminTabRequest: () => void;
  markNotificationsRead: () => void;
  activePrefs: RoommatePref[];
  togglePref: (pref: RoommatePref) => void;
  selectListingBed: (listingId: string, bedId: string) => void;
  reserveBedspace: (params: {
    listingId: string;
    bedId: string;
    amount: number;
    channel: string;
    phone: string;
    tenantName?: string;
  }) => Promise<ReceiptRecord | null>;
  cycleRoomBedStatus: (roomId: string, bedCode: string) => Promise<void>;
  recordInvoicePayment: (invoiceId: string, amount: number) => Promise<ReceiptRecord | null>;
  generateMonthlyInvoice: () => Promise<number>;
  verifyApplicant: (applicantId: string) => Promise<void>;
  createRoom: (input: NewRoomInput, photos: RoomPhotoItem[], bedPhotos: BedPhotoMap) => Promise<boolean>;
  updateRoom: (roomId: string, input: NewRoomInput, photos: RoomPhotoItem[], bedPhotos: BedPhotoMap) => Promise<boolean>;
  deleteRoom: (roomId: string) => Promise<boolean>;
  updateRoomLocation: (roomId: string, latitude: number, longitude: number) => Promise<boolean>;
  /** Accounts are now created on the sign-in screen; this only shows a hint. */
  registerAccount: (params: {
    role: 'Tenant' | 'Landlord';
    fullName: string;
    email: string;
    propertyName?: string;
  }) => void;
  sendTestAlert: () => Promise<void>;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'info' | 'success') => void;
  dismissToast: () => void;
  /** True while the first load from the database is in progress. */
  loading: boolean;
}

// ----------------------------------------------------------- DB row shapes

interface BedRow {
  id: string;
  code: string;
  status: BedStatus;
  photo: string | null;
  bed_assignments: { tenant_name: string } | { tenant_name: string }[] | null;
}

interface RoomRow {
  id: string;
  landlord_id: string;
  is_hidden: boolean;
  latitude: number | null;
  longitude: number | null;
  name: string;
  short_label: string;
  location: string;
  policy: RoomPolicy;
  rate: number;
  deposit: number;
  image: string;
  photos: string[] | null;
  fallback_image: string;
  base_match: number;
  tags: RoommatePref[] | null;
  amenities: string;
  beds: BedRow[] | null;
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

interface LandlordProfileRow {
  id: string;
  full_name: string;
  email: string;
  property_name: string | null;
  status: 'active' | 'pending';
  created_at: string;
}

interface NotificationRow {
  id: string;
  channel: 'SMS' | 'Email';
  body: string;
  read: boolean;
  created_at: string;
}

interface ReceiptJson {
  receiptNumber: string;
  bedLabel: string;
  tenantName: string;
  amount: number;
  channel: string;
  timestamp: string;
  invoiceId: string;
}

// ---------------------------------------------------------------- helpers

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor((Date.now() - then) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "2027-01-10" -> "Jan 10, 2027" (read as a local date, no timezone shift). */
function formatDueDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** First day of next month as YYYY-MM-DD. */
function nextMonthFirstDay(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-01`;
}

function assignmentName(a: BedRow['bed_assignments']): string | null {
  if (!a) return null;
  return Array.isArray(a) ? (a[0]?.tenant_name ?? null) : a.tenant_name;
}

function toRoom(row: RoomRow): RoomOccupancy {
  const beds = [...(row.beds ?? [])].sort((a, b) =>
    a.code.localeCompare(b.code, undefined, { numeric: true })
  );
  return {
    id: row.id,
    listingId: row.id,
    name: row.name,
    shortLabel: row.short_label,
    monthlyRate: row.rate,
    beds: beds.map((b) => ({
      dbId: b.id,
      code: b.code,
      status: b.status,
      photo: b.photo ?? '',
      tenant: b.status === 'Available' ? 'Open slot' : (assignmentName(b.bed_assignments) ?? 'Assigned Tenant'),
    })),
  };
}

function toInvoice(row: InvoiceRow): Invoice {
  return {
    id: row.invoice_no,
    tenant: row.tenant_name,
    bed: row.bed_label,
    due: formatDueDate(row.due_date),
    billed: row.billed,
    paid: row.paid,
    status: row.status,
    receiptNumber: row.receipt_number ?? undefined,
    channel: row.channel ?? undefined,
  };
}

function toApplicant(row: LandlordProfileRow): Applicant {
  return {
    id: row.id,
    name: row.property_name || `${row.full_name} Residence`,
    owner: row.full_name,
    docs: 'Business Permit + Gov ID',
    status: row.status === 'active' ? 'Verified' : 'Pending',
    submittedAt: formatRelative(row.created_at),
    email: row.email,
  };
}

function toReceipt(json: ReceiptJson): ReceiptRecord {
  return {
    receiptNumber: json.receiptNumber,
    bedLabel: json.bedLabel,
    tenantName: json.tenantName,
    amount: json.amount,
    channel: json.channel,
    timestamp: formatRelative(json.timestamp),
    invoiceId: json.invoiceId,
  };
}

function errorText(error: { message?: string } | null | undefined, fallback: string): string {
  return error?.message ? error.message : fallback;
}

// --------------------------------------------------------------- provider

const BedspaceContext = createContext<BedspaceContextValue | undefined>(undefined);

export function BedspaceProvider({ children }: { children: React.ReactNode }) {
  const { user: authUser } = useAuth();
  const userId = authUser?.id ?? null;
  const role = authUser?.role ?? null;

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('finder');
  const [roomRows, setRoomRows] = useState<RoomRow[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [notificationRows, setNotificationRows] = useState<NotificationRow[]>([]);
  const [receiptsCount, setReceiptsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activePrefs, setActivePrefs] = useState<RoommatePref[]>(['quiet', 'nonsmoking']);
  const [selectedBeds, setSelectedBeds] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // ------------------------------------------------------------- toasts

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, tone: 'info' | 'success' = 'info') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4200);
  }, []);

  // --------------------------------------------------------- data loading

  const refresh = useCallback(async () => {
    if (!userId) return;

    const [roomsRes, invoicesRes, notifsRes, receiptsRes, landlordsRes] = await Promise.all([
      supabase
        .from('rooms')
        .select(
          'id, landlord_id, is_hidden, latitude, longitude, name, short_label, location, policy, rate, deposit, image, photos, fallback_image, base_match, tags, amenities, beds(id, code, status, photo, bed_assignments(tenant_name))'
        )
        .order('created_at', { ascending: true }),
      supabase
        .from('invoices')
        .select('invoice_no, tenant_name, bed_label, due_date, billed, paid, status, receipt_number, channel')
        .order('created_at', { ascending: false }),
      supabase
        .from('notifications')
        .select('id, channel, body, read, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('receipts').select('id', { count: 'exact', head: true }),
      role === 'admin'
        ? supabase
            .from('profiles')
            .select('id, full_name, email, property_name, status, created_at')
            .eq('role', 'landlord')
            .in('status', ['pending', 'active'])
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as LandlordProfileRow[], error: null }),
    ]);

    if (roomsRes.error) showToast(errorText(roomsRes.error, 'Could not load listings.'));
    else setRoomRows((roomsRes.data ?? []) as unknown as RoomRow[]);

    if (!invoicesRes.error) setInvoices(((invoicesRes.data ?? []) as InvoiceRow[]).map(toInvoice));
    if (!notifsRes.error) setNotificationRows((notifsRes.data ?? []) as NotificationRow[]);
    if (!receiptsRes.error) setReceiptsCount(receiptsRes.count ?? 0);
    if (!landlordsRes.error) {
      setApplicants(((landlordsRes.data ?? []) as LandlordProfileRow[]).map(toApplicant));
    }
  }, [userId, role, showToast]);

  // Load on sign-in, clear on sign-out.
  useEffect(() => {
    if (!userId) {
      setRoomRows([]);
      setInvoices([]);
      setApplicants([]);
      setNotificationRows([]);
      setReceiptsCount(0);
      setSelectedBeds({});
      return;
    }
    let cancelled = false;
    setLoading(true);
    refresh().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, refresh]);

  // Live updates: any change the user is allowed to see triggers a (debounced) reload.
  useEffect(() => {
    if (!userId) return;
    let timer: number | null = null;
    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), 400);
    };
    const channel = supabase.channel(`bedspacelink-${userId}`);
    for (const table of ['rooms', 'beds', 'bed_assignments', 'invoices', 'receipts', 'notifications', 'profiles']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, schedule);
    }
    channel.subscribe();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  // ------------------------------------------------------- derived views

  // A landlord's console only ever shows their own rooms.
  const rooms = useMemo(
    () => (role === 'landlord' ? roomRows.filter((r) => r.landlord_id === userId) : roomRows).map(toRoom),
    [roomRows, role, userId]
  );

  const listings = useMemo<Listing[]>(
    () =>
      roomRows.map((row) => {
        const room = toRoom(row);
        const beds = room.beds.map((b) => ({
          id: b.code,
          dbId: b.dbId,
          label: b.code,
          status: b.status,
          photo: b.photo,
        }));
        const chosen = selectedBeds[row.id];
        const stillAvailable = beds.some((b) => b.id === chosen && b.status === 'Available');
        const firstAvailable = beds.find((b) => b.status === 'Available');
        // Rooms saved before galleries existed only have `image`; treat it as a one-photo gallery.
        const photoList = row.photos && row.photos.length > 0 ? row.photos : row.image ? [row.image] : [];
        return {
          id: row.id,
          roomId: row.id,
          landlordId: row.landlord_id,
          shortLabel: row.short_label,
          hidden: row.is_hidden,
          latitude: row.latitude,
          longitude: row.longitude,
          title: row.name,
          location: row.location,
          policy: row.policy,
          rate: row.rate,
          deposit: row.deposit,
          image: photoList[0] ?? '',
          photos: photoList,
          fallbackImage: row.fallback_image,
          baseMatch: row.base_match,
          tags: row.tags ?? [],
          amenities: row.amenities,
          beds,
          selectedBed: stillAvailable ? chosen : (firstAvailable?.id ?? ''),
        };
      }),
    [roomRows, selectedBeds]
  );

  const myListings = useMemo(() => listings.filter((l) => l.landlordId === userId), [listings, userId]);

  const notifications = useMemo<NotificationLog[]>(
    () =>
      notificationRows.map((n) => ({
        id: n.id,
        channel: n.channel,
        time: formatRelative(n.created_at),
        text: n.body,
        read: n.read,
      })),
    [notificationRows]
  );

  const unreadCount = notificationRows.filter((n) => !n.read).length;
  const hasUnreadNotifications = unreadCount > 0;

  const [adminTabRequest, setAdminTabRequest] = useState<string | null>(null);
  const openAdminTab = useCallback((tab: string) => {
    setAdminTabRequest(tab);
    setActiveScreen('admin');
  }, []);
  const clearAdminTabRequest = useCallback(() => setAdminTabRequest(null), []);

  // -------------------------------------------------------------- actions

  const markNotificationsRead = useCallback(() => {
    setNotificationRows((prev) => prev.map((n) => ({ ...n, read: true })));
    void supabase.rpc('mark_notifications_read');
  }, []);

  const togglePref = useCallback((pref: RoommatePref) => {
    setActivePrefs((prev) =>
      prev.includes(pref) ? prev.filter((item) => item !== pref) : [...prev, pref]
    );
  }, []);

  const selectListingBed = useCallback((listingId: string, bedId: string) => {
    setSelectedBeds((prev) => ({ ...prev, [listingId]: bedId }));
  }, []);

  const reserveBedspace = useCallback<BedspaceContextValue['reserveBedspace']>(
    async ({ listingId, bedId, amount, channel, phone }) => {
      const bed = rooms
        .find((r) => r.listingId === listingId)
        ?.beds.find((b) => b.code === bedId);
      if (!bed?.dbId) {
        showToast('That bedspace could not be found. Please refresh.');
        return null;
      }
      const { data, error } = await supabase.rpc('reserve_bed', {
        p_bed_id: bed.dbId,
        p_amount: Math.round(amount),
        p_channel: channel,
        p_phone: phone,
      });
      if (error || !data) {
        showToast(errorText(error, 'Could not complete the reservation.'));
        void refresh();
        return null;
      }
      const receipt = toReceipt(data as ReceiptJson);
      showToast(
        `Deposit of ₱${receipt.amount.toLocaleString()} recorded (${receipt.receiptNumber}).`,
        'success'
      );
      void refresh();
      return receipt;
    },
    [rooms, refresh, showToast]
  );

  const cycleRoomBedStatus = useCallback<BedspaceContextValue['cycleRoomBedStatus']>(
    async (roomId, bedCode) => {
      const bed = rooms.find((r) => r.id === roomId)?.beds.find((b) => b.code === bedCode);
      if (!bed?.dbId) return;
      const { data, error } = await supabase.rpc('cycle_bed_status', { p_bed_id: bed.dbId });
      if (error) {
        showToast(errorText(error, 'Could not update the bedspace.'));
        return;
      }
      showToast(`Bedspace ${bedCode} updated to ${String(data)}.`);
      void refresh();
    },
    [rooms, refresh, showToast]
  );

  const recordInvoicePayment = useCallback<BedspaceContextValue['recordInvoicePayment']>(
    async (invoiceId, amount) => {
      const { data, error } = await supabase.rpc('record_payment', {
        p_invoice_no: invoiceId,
        p_amount: Math.round(amount),
      });
      if (error || !data) {
        showToast(errorText(error, 'Could not record the payment.'));
        return null;
      }
      const receipt = toReceipt(data as ReceiptJson);
      showToast(
        `Payment of ₱${receipt.amount.toLocaleString()} recorded (${receipt.receiptNumber}).`,
        'success'
      );
      void refresh();
      return receipt;
    },
    [refresh, showToast]
  );

  const generateMonthlyInvoice = useCallback(async (): Promise<number> => {
    const due = nextMonthFirstDay();
    const { data, error } = await supabase.rpc('generate_monthly_invoices', { p_due: due });
    if (error) {
      showToast(errorText(error, 'Could not generate invoices.'));
      return 0;
    }
    const count = Number(data) || 0;
    if (count === 0) {
      showToast('No new invoices to generate. Occupied bedspaces are already billed, or none are occupied yet.');
    } else {
      showToast(`Generated ${count} monthly invoice${count === 1 ? '' : 's'} due ${formatDueDate(due)}.`, 'success');
      void refresh();
    }
    return count;
  }, [refresh, showToast]);

  const verifyApplicant = useCallback<BedspaceContextValue['verifyApplicant']>(
    async (applicantId) => {
      const target = applicants.find((a) => a.id === applicantId);
      const { error } = await supabase.rpc('verify_landlord', { p_profile_id: applicantId });
      if (error) {
        showToast(errorText(error, 'Could not verify this application.'));
        return;
      }
      showToast(`${target?.name ?? 'Landlord'} verified. Approval email dispatched.`, 'success');
      void refresh();
    },
    [applicants, refresh, showToast]
  );

  const createRoom = useCallback<BedspaceContextValue['createRoom']>(
    async (input, photos, bedPhotos) => {
      if (!userId) return false;
      let uploaded: string[] = [];
      try {
        // Room photos and bedspace photos go up together; split the results afterwards.
        const codes = Array.from({ length: input.bedCount }, (_, i) => bedCodeAt(i));
        const result = await uploadPhotoItems(userId, [...photos, ...codes.map((c) => bedPhotos[c] ?? { key: c })]);
        uploaded = result.uploaded;
        const urls = result.urls.slice(0, photos.length);
        const bedUrls = result.urls.slice(photos.length);

        const { data: room, error: roomError } = await supabase
          .from('rooms')
          .insert({
            landlord_id: userId,
            name: input.name.trim(),
            short_label: input.shortLabel.trim().toUpperCase(),
            location: input.location.trim(),
            policy: input.policy,
            rate: Math.round(input.rate),
            deposit: Math.round(input.deposit),
            amenities: input.amenities.trim(),
            tags: input.tags,
            image: urls[0] ?? '',
            photos: urls,
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
          })
          .select('id')
          .single();
        if (roomError || !room) throw new Error(roomError?.message ?? 'Could not save the room.');

        const beds = codes.map((code, i) => ({
          room_id: room.id as string,
          code,
          photo: bedUrls[i] ?? '',
        }));
        const { error: bedsError } = await supabase.from('beds').insert(beds);
        if (bedsError) throw new Error(bedsError.message);

        showToast(`${input.name.trim()} is now listed with ${input.bedCount} bedspaces.`, 'success');
        void refresh();
        return true;
      } catch (e) {
        uploaded.forEach((url) => void removeRoomPhoto(url));
        showToast(e instanceof Error ? e.message : 'Could not save the room.');
        return false;
      }
    },
    [userId, refresh, showToast]
  );

  const updateRoom = useCallback<BedspaceContextValue['updateRoom']>(
    async (roomId, input, photos, bedPhotos) => {
      if (!userId) return false;
      const current = roomRows.find((r) => r.id === roomId);
      if (!current) return false;
      let uploaded: string[] = [];
      try {
        const bedCodes = Object.keys(bedPhotos);
        const result = await uploadPhotoItems(userId, [...photos, ...bedCodes.map((c) => bedPhotos[c] ?? { key: c })]);
        uploaded = result.uploaded;
        const urls = result.urls.slice(0, photos.length);
        const bedUrls = result.urls.slice(photos.length);

        const staleFiles: string[] = [];
        if (input.bedCount !== (current.beds?.length ?? 0)) {
          const { data, error } = await supabase.rpc('set_room_bed_count', { p_room: roomId, p_count: input.bedCount });
          if (error) throw new Error(error.message);
          // Photos of bedspaces that were removed.
          if (Array.isArray(data)) staleFiles.push(...data.map(String));
        }

        const patch: Record<string, unknown> = {
          name: input.name.trim(),
          short_label: input.shortLabel.trim().toUpperCase(),
          location: input.location.trim(),
          policy: input.policy,
          rate: Math.round(input.rate),
          deposit: Math.round(input.deposit),
          amenities: input.amenities.trim(),
          tags: input.tags,
          image: urls[0] ?? '',
          photos: urls,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
        };
        const { error } = await supabase.from('rooms').update(patch).eq('id', roomId);
        if (error) throw new Error(error.message);

        // Save each bedspace's photo (beds are matched by code).
        const bedMap: Record<string, string> = {};
        bedCodes.forEach((code, i) => {
          bedMap[code] = bedUrls[i] ?? '';
        });
        const { data: replaced, error: bedPhotoError } = await supabase.rpc('set_bed_photos', {
          p_room: roomId,
          p_photos: bedMap,
        });
        if (bedPhotoError) throw new Error(bedPhotoError.message);
        if (Array.isArray(replaced)) staleFiles.push(...replaced.map(String));

        // Delete the files of photos the landlord took out of the gallery or replaced.
        const before = [...(current.photos ?? []), ...(current.image ? [current.image] : [])];
        before.filter((url) => !urls.includes(url)).forEach((url) => staleFiles.push(url));
        new Set(staleFiles).forEach((url) => void removeRoomPhoto(url));

        showToast(`${input.name.trim()} updated.`, 'success');
        void refresh();
        return true;
      } catch (e) {
        uploaded.forEach((url) => void removeRoomPhoto(url));
        showToast(e instanceof Error ? e.message : 'Could not update the room.');
        void refresh();
        return false;
      }
    },
    [userId, roomRows, refresh, showToast]
  );

  const deleteRoom = useCallback<BedspaceContextValue['deleteRoom']>(
    async (roomId) => {
      const name = roomRows.find((r) => r.id === roomId)?.name ?? 'Room';
      const { data, error } = await supabase.rpc('delete_room', { p_room: roomId });
      if (error) {
        showToast(error.message || 'Could not delete the room.');
        return false;
      }
      (Array.isArray(data) ? data : []).forEach((url) => void removeRoomPhoto(String(url)));
      showToast(`${name} deleted.`, 'success');
      void refresh();
      return true;
    },
    [roomRows, refresh, showToast]
  );

  const updateRoomLocation = useCallback<BedspaceContextValue['updateRoomLocation']>(
    async (roomId, latitude, longitude) => {
      const { error } = await supabase.from('rooms').update({ latitude, longitude }).eq('id', roomId);
      if (error) {
        showToast(error.message || 'Could not save the map location.');
        return false;
      }
      showToast('Map location saved. Tenants can now find this room on the map.', 'success');
      void refresh();
      return true;
    },
    [refresh, showToast]
  );

  const registerAccount = useCallback<BedspaceContextValue['registerAccount']>(() => {
    showToast('To add another account, sign out and use "Create account" on the sign-in screen.');
  }, [showToast]);

  const sendTestAlert = useCallback(async () => {
    const { error } = await supabase.rpc('send_test_alert');
    if (error) {
      showToast(errorText(error, 'Could not send the test alert.'));
      return;
    }
    showToast('Test alert logged.');
    void refresh();
  }, [refresh, showToast]);

  return (
    <BedspaceContext.Provider
      value={{
        activeScreen,
        setActiveScreen,
        listings,
        myListings,
        rooms,
        invoices,
        applicants,
        notifications,
        receiptsCount,
        hasUnreadNotifications,
        unreadCount,
        openAdminTab,
        adminTabRequest,
        clearAdminTabRequest,
        markNotificationsRead,
        activePrefs,
        togglePref,
        selectListingBed,
        reserveBedspace,
        cycleRoomBedStatus,
        recordInvoicePayment,
        generateMonthlyInvoice,
        verifyApplicant,
        createRoom,
        updateRoom,
        deleteRoom,
        updateRoomLocation,
        registerAccount,
        sendTestAlert,
        toast,
        showToast,
        dismissToast,
        loading,
      }}
    >
      {children}
    </BedspaceContext.Provider>
  );
}

export function useBedspace() {
  const ctx = useContext(BedspaceContext);
  if (!ctx) {
    throw new Error('useBedspace must be used inside BedspaceProvider');
  }
  return ctx;
}
