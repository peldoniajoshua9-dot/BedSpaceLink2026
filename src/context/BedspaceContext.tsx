import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import type {
  ActiveScreen,
  Applicant,
  BedStatus,
  Invoice,
  InvoiceStatus,
  Listing,
  ManagedRoom,
  NotificationLog,
  ReceiptRecord,
  RoomInput,
  RoomOccupancy,
  RoomPhoto,
  RoommatePref,
  RoomPolicy,
} from '../types/bedspace';
import { MAX_PHOTOS_PER_ROOM, PHOTO_BUCKET, prepareImage } from '../lib/images';

interface ToastState {
  message: string;
  tone: 'info' | 'success';
}

interface BedspaceContextValue {
  activeScreen: ActiveScreen;
  setActiveScreen: (screen: ActiveScreen) => void;
  listings: Listing[];
  rooms: RoomOccupancy[];
  /** Rooms owned by the signed-in landlord (empty for other roles). */
  managedRooms: ManagedRoom[];
  invoices: Invoice[];
  applicants: Applicant[];
  notifications: NotificationLog[];
  receiptsCount: number;
  hasUnreadNotifications: boolean;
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
  // Room / photo / bed management (landlords)
  createRoom: (input: RoomInput, bedCount: number, files: File[]) => Promise<boolean>;
  updateRoom: (roomId: string, input: RoomInput) => Promise<boolean>;
  deleteRoom: (roomId: string) => Promise<boolean>;
  addRoomPhotos: (roomId: string, files: File[]) => Promise<number>;
  deleteRoomPhoto: (photo: RoomPhoto) => Promise<boolean>;
  setCoverPhoto: (roomId: string, photoId: string) => Promise<boolean>;
  addBed: (roomId: string, code: string) => Promise<boolean>;
  deleteBed: (roomId: string, bedCode: string) => Promise<boolean>;
  recordInvoicePayment: (invoiceId: string, amount: number) => Promise<ReceiptRecord | null>;
  generateMonthlyInvoice: () => Promise<number>;
  verifyApplicant: (applicantId: string) => Promise<void>;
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
  bed_assignments: { tenant_name: string } | { tenant_name: string }[] | null;
}

interface RoomPhotoRow {
  id: string;
  room_id: string;
  storage_path: string;
  position: number;
}

interface RoomRow {
  id: string;
  landlord_id: string;
  name: string;
  short_label: string;
  location: string;
  policy: RoomPolicy;
  rate: number;
  deposit: number;
  image: string;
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

const MAX_BEDS_PER_ROOM = 20;

/** A1, A2, B1, B2, ... */
function defaultBedCode(index: number): string {
  return `${String.fromCharCode(65 + Math.floor(index / 2))}${(index % 2) + 1}`;
}

function validateRoomInput(input: RoomInput): string | null {
  if (!input.name.trim()) return 'Enter a room name.';
  if (!input.shortLabel.trim()) return 'Enter a short label (e.g. KAT-2).';
  if (!input.location.trim()) return 'Enter the room location.';
  if (!Number.isFinite(input.rate) || input.rate < 1) return 'Enter a monthly rate above zero.';
  if (!Number.isFinite(input.deposit) || input.deposit < 0) return 'Deposit cannot be negative.';
  return null;
}

function roomPayload(input: RoomInput) {
  return {
    name: input.name.trim(),
    short_label: input.shortLabel.trim().toUpperCase(),
    location: input.location.trim(),
    policy: input.policy,
    rate: Math.round(input.rate),
    deposit: Math.round(input.deposit),
    amenities: input.amenities.trim(),
    tags: input.tags,
  };
}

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
  const [photoRows, setPhotoRows] = useState<RoomPhotoRow[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [notificationRows, setNotificationRows] = useState<NotificationRow[]>([]);
  const [receiptsCount, setReceiptsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activePrefs, setActivePrefs] = useState<RoommatePref[]>(['quiet', 'nonsmoking']);
  const [selectedBeds, setSelectedBeds] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const photoErrorShownRef = useRef(false);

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

    const [roomsRes, photosRes, invoicesRes, notifsRes, receiptsRes, landlordsRes] = await Promise.all([
      supabase
        .from('rooms')
        .select(
          'id, landlord_id, name, short_label, location, policy, rate, deposit, image, fallback_image, base_match, tags, amenities, beds(id, code, status, bed_assignments(tenant_name))'
        )
        .order('created_at', { ascending: true }),
      // Separate query so listings still load if the photos migration has not been run yet.
      supabase
        .from('room_photos')
        .select('id, room_id, storage_path, position')
        .order('position', { ascending: true }),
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

    if (photosRes.error) {
      setPhotoRows([]);
      if (!photoErrorShownRef.current) {
        photoErrorShownRef.current = true;
        showToast(`Room photos could not be loaded: ${photosRes.error.message}. Run supabase/room_photos.sql in Supabase.`);
      }
    } else {
      setPhotoRows((photosRes.data ?? []) as RoomPhotoRow[]);
    }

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
      setPhotoRows([]);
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
    for (const table of ['rooms', 'room_photos', 'beds', 'bed_assignments', 'invoices', 'receipts', 'notifications', 'profiles']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, schedule);
    }
    channel.subscribe();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  // ------------------------------------------------------- derived views

  // A landlord's console only covers their own rooms (RLS also lets them read other
  // verified landlords' rooms, which tenants need but landlords should not manage).
  const rooms = useMemo(
    () => roomRows.filter((r) => role !== 'landlord' || r.landlord_id === userId).map(toRoom),
    [roomRows, role, userId]
  );

  const photosByRoom = useMemo(() => {
    const map = new Map<string, RoomPhoto[]>();
    for (const row of photoRows) {
      const photo: RoomPhoto = {
        id: row.id,
        roomId: row.room_id,
        path: row.storage_path,
        url: supabase.storage.from(PHOTO_BUCKET).getPublicUrl(row.storage_path).data.publicUrl,
        position: row.position,
      };
      const list = map.get(row.room_id);
      if (list) list.push(photo);
      else map.set(row.room_id, [photo]);
    }
    for (const list of map.values()) list.sort((a, b) => a.position - b.position);
    return map;
  }, [photoRows]);

  const managedRooms = useMemo<ManagedRoom[]>(
    () =>
      role !== 'landlord'
        ? []
        : roomRows
            .filter((r) => r.landlord_id === userId)
            .map((row) => ({
              id: row.id,
              name: row.name,
              shortLabel: row.short_label,
              location: row.location,
              policy: row.policy,
              rate: row.rate,
              deposit: row.deposit,
              amenities: row.amenities,
              tags: row.tags ?? [],
              photos: photosByRoom.get(row.id) ?? [],
              legacyImage: row.image,
              beds: toRoom(row).beds,
            })),
    [roomRows, photosByRoom, role, userId]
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
        }));
        const photos = (photosByRoom.get(row.id) ?? []).map((p) => p.url);
        const chosen = selectedBeds[row.id];
        const stillAvailable = beds.some((b) => b.id === chosen && b.status === 'Available');
        const firstAvailable = beds.find((b) => b.status === 'Available');
        return {
          id: row.id,
          roomId: row.id,
          title: row.name,
          location: row.location,
          policy: row.policy,
          rate: row.rate,
          deposit: row.deposit,
          image: photos[0] ?? row.image,
          photos,
          fallbackImage: row.fallback_image,
          baseMatch: row.base_match,
          tags: row.tags ?? [],
          amenities: row.amenities,
          beds,
          selectedBed: stillAvailable ? chosen : (firstAvailable?.id ?? ''),
        };
      }),
    [roomRows, photosByRoom, selectedBeds]
  );

  const notifications = useMemo<NotificationLog[]>(
    () =>
      notificationRows.map((n) => ({
        id: n.id,
        channel: n.channel,
        time: formatRelative(n.created_at),
        text: n.body,
      })),
    [notificationRows]
  );

  const hasUnreadNotifications = notificationRows.some((n) => !n.read);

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

  // ------------------------------------------- room / photo / bed management

  /** Uploads files to storage and records them; returns how many succeeded. */
  const uploadPhotos = useCallback(
    async (roomId: string, files: File[], startPosition: number): Promise<number> => {
      if (!userId) return 0;
      let added = 0;
      let position = startPosition;
      const problems: string[] = [];

      for (const file of files) {
        try {
          const blob = await prepareImage(file);
          const path = `${userId}/${roomId}/${crypto.randomUUID()}.jpg`;
          const up = await supabase.storage
            .from(PHOTO_BUCKET)
            .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
          if (up.error) throw new Error(`${file.name}: ${up.error.message}`);

          const ins = await supabase
            .from('room_photos')
            .insert({ room_id: roomId, storage_path: path, position });
          if (ins.error) {
            await supabase.storage.from(PHOTO_BUCKET).remove([path]);
            throw new Error(`${file.name}: ${ins.error.message}`);
          }
          position += 1;
          added += 1;
        } catch (err) {
          problems.push(err instanceof Error ? err.message : `${file.name}: upload failed.`);
        }
      }

      if (problems.length > 0) {
        showToast(
          problems.length === 1 ? problems[0] : `${problems.length} photos failed. ${problems[0]}`
        );
      }
      return added;
    },
    [userId, showToast]
  );

  const createRoom = useCallback<BedspaceContextValue['createRoom']>(
    async (input, bedCount, files) => {
      if (!userId || role !== 'landlord') {
        showToast('Only landlord accounts can add rooms.');
        return false;
      }
      const problem = validateRoomInput(input);
      if (problem) {
        showToast(problem);
        return false;
      }
      const count = Math.floor(bedCount);
      if (!(count >= 1 && count <= MAX_BEDS_PER_ROOM)) {
        showToast(`A room needs between 1 and ${MAX_BEDS_PER_ROOM} bedspaces.`);
        return false;
      }
      if (files.length > MAX_PHOTOS_PER_ROOM) {
        showToast(`You can upload up to ${MAX_PHOTOS_PER_ROOM} photos per room.`);
        return false;
      }

      const { data, error } = await supabase
        .from('rooms')
        .insert({ landlord_id: userId, ...roomPayload(input) })
        .select('id')
        .single();
      if (error || !data) {
        showToast(errorText(error, 'Could not add the room.'));
        return false;
      }
      const roomId = (data as { id: string }).id;

      const bedInsert = await supabase
        .from('beds')
        .insert(Array.from({ length: count }, (_, i) => ({ room_id: roomId, code: defaultBedCode(i) })));
      if (bedInsert.error) {
        await supabase.from('rooms').delete().eq('id', roomId);
        showToast(errorText(bedInsert.error, 'Could not create the bedspaces.'));
        return false;
      }

      const added = files.length > 0 ? await uploadPhotos(roomId, files, 0) : 0;
      showToast(
        files.length > 0
          ? `Room added with ${added} of ${files.length} photo${files.length === 1 ? '' : 's'}.`
          : 'Room added.',
        'success'
      );
      void refresh();
      return true;
    },
    [userId, role, uploadPhotos, refresh, showToast]
  );

  const updateRoom = useCallback<BedspaceContextValue['updateRoom']>(
    async (roomId, input) => {
      const problem = validateRoomInput(input);
      if (problem) {
        showToast(problem);
        return false;
      }
      const { data, error } = await supabase
        .from('rooms')
        .update(roomPayload(input))
        .eq('id', roomId)
        .select('id');
      if (error || !data || data.length === 0) {
        showToast(errorText(error, 'Could not save the room.'));
        return false;
      }
      showToast('Room details saved.', 'success');
      void refresh();
      return true;
    },
    [refresh, showToast]
  );

  const deleteRoom = useCallback<BedspaceContextValue['deleteRoom']>(
    async (roomId) => {
      const room = managedRooms.find((r) => r.id === roomId);
      if (!room) return false;
      if (room.beds.some((b) => b.status !== 'Available')) {
        showToast('Free up every reserved or occupied bedspace before deleting this room.');
        return false;
      }
      const paths = room.photos.map((p) => p.path);
      const { data, error } = await supabase.from('rooms').delete().eq('id', roomId).select('id');
      if (error || !data || data.length === 0) {
        showToast(errorText(error, 'Could not delete the room.'));
        return false;
      }
      if (paths.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
      showToast(`${room.name} deleted.`, 'success');
      void refresh();
      return true;
    },
    [managedRooms, refresh, showToast]
  );

  const addRoomPhotos = useCallback<BedspaceContextValue['addRoomPhotos']>(
    async (roomId, files) => {
      const existing = managedRooms.find((r) => r.id === roomId)?.photos ?? [];
      const remaining = MAX_PHOTOS_PER_ROOM - existing.length;
      if (remaining <= 0) {
        showToast(`This room already has ${MAX_PHOTOS_PER_ROOM} photos. Delete one to add another.`);
        return 0;
      }
      const batch = files.slice(0, remaining);
      const nextPosition = existing.length > 0 ? Math.max(...existing.map((p) => p.position)) + 1 : 0;
      const added = await uploadPhotos(roomId, batch, nextPosition);
      if (added > 0) {
        const skipped = files.length - batch.length;
        showToast(
          `${added} photo${added === 1 ? '' : 's'} uploaded${skipped > 0 ? `; ${skipped} skipped (limit ${MAX_PHOTOS_PER_ROOM})` : ''}.`,
          'success'
        );
        void refresh();
      }
      return added;
    },
    [managedRooms, uploadPhotos, refresh, showToast]
  );

  const deleteRoomPhoto = useCallback<BedspaceContextValue['deleteRoomPhoto']>(
    async (photo) => {
      const { data, error } = await supabase.from('room_photos').delete().eq('id', photo.id).select('id');
      if (error || !data || data.length === 0) {
        showToast(errorText(error, 'Could not delete the photo.'));
        return false;
      }
      await supabase.storage.from(PHOTO_BUCKET).remove([photo.path]);
      showToast('Photo deleted.');
      void refresh();
      return true;
    },
    [refresh, showToast]
  );

  const setCoverPhoto = useCallback<BedspaceContextValue['setCoverPhoto']>(
    async (roomId, photoId) => {
      const photos = managedRooms.find((r) => r.id === roomId)?.photos ?? [];
      if (photos.length === 0) return false;
      const lowest = Math.min(...photos.map((p) => p.position));
      const { data, error } = await supabase
        .from('room_photos')
        .update({ position: lowest - 1 })
        .eq('id', photoId)
        .select('id');
      if (error || !data || data.length === 0) {
        showToast(errorText(error, 'Could not change the cover photo.'));
        return false;
      }
      showToast('Cover photo updated.', 'success');
      void refresh();
      return true;
    },
    [managedRooms, refresh, showToast]
  );

  const addBed = useCallback<BedspaceContextValue['addBed']>(
    async (roomId, rawCode) => {
      const room = managedRooms.find((r) => r.id === roomId);
      if (!room) return false;
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9-]{1,6}$/.test(code)) {
        showToast('Bed code must be 1-6 letters, numbers or dashes (e.g. B2).');
        return false;
      }
      if (room.beds.some((b) => b.code === code)) {
        showToast(`Bedspace ${code} already exists in this room.`);
        return false;
      }
      if (room.beds.length >= MAX_BEDS_PER_ROOM) {
        showToast(`A room can have at most ${MAX_BEDS_PER_ROOM} bedspaces.`);
        return false;
      }
      const { error } = await supabase.from('beds').insert({ room_id: roomId, code });
      if (error) {
        showToast(errorText(error, 'Could not add the bedspace.'));
        return false;
      }
      showToast(`Bedspace ${code} added.`, 'success');
      void refresh();
      return true;
    },
    [managedRooms, refresh, showToast]
  );

  const deleteBed = useCallback<BedspaceContextValue['deleteBed']>(
    async (roomId, bedCode) => {
      const room = managedRooms.find((r) => r.id === roomId);
      const bed = room?.beds.find((b) => b.code === bedCode);
      if (!room || !bed?.dbId) return false;
      if (bed.status !== 'Available') {
        showToast('Only available bedspaces can be removed.');
        return false;
      }
      if (room.beds.length <= 1) {
        showToast('A room needs at least one bedspace. Delete the room instead.');
        return false;
      }
      const { data, error } = await supabase.from('beds').delete().eq('id', bed.dbId).select('id');
      if (error || !data || data.length === 0) {
        showToast(errorText(error, 'Could not remove the bedspace.'));
        return false;
      }
      showToast(`Bedspace ${bedCode} removed.`);
      void refresh();
      return true;
    },
    [managedRooms, refresh, showToast]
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
        rooms,
        managedRooms,
        invoices,
        applicants,
        notifications,
        receiptsCount,
        hasUnreadNotifications,
        markNotificationsRead,
        activePrefs,
        togglePref,
        selectListingBed,
        reserveBedspace,
        cycleRoomBedStatus,
        createRoom,
        updateRoom,
        deleteRoom,
        addRoomPhotos,
        deleteRoomPhoto,
        setCoverPhoto,
        addBed,
        deleteBed,
        recordInvoicePayment,
        generateMonthlyInvoice,
        verifyApplicant,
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
