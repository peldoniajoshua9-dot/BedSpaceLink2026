export type ActiveScreen = 'finder' | 'landlord' | 'admin' | 'verification' | 'reservations';

export type BedStatus = 'Available' | 'Reserved' | 'Occupied';

export type RoomPolicy = 'Female-only' | 'Male-only' | 'Co-ed';

export type RoommatePref = 'quiet' | 'nonsmoking' | 'early';

export interface BedSlot {
  id: string;
  /** Database id (uuid) of the bed. `id` is the short bed code. */
  dbId?: string;
  label: string;
  status: BedStatus;
  /** This bedspace's own photo (empty when the landlord hasn't added one). */
  photo?: string;
}

export interface Listing {
  id: string;
  roomId?: string;
  /** Owner of the room (the landlord's user id). */
  landlordId?: string;
  shortLabel?: string;
  /** True when an admin has hidden this listing from tenants. */
  hidden?: boolean;
  /** Map pin, if the landlord has set one. */
  latitude?: number | null;
  longitude?: number | null;
  title: string;
  location: string;
  policy: RoomPolicy;
  rate: number;
  deposit: number;
  /** Cover photo (the first of `photos`). */
  image: string;
  /** Every photo of the room, in the order tenants see them. First is the cover. */
  photos: string[];
  fallbackImage: string;
  baseMatch: number;
  tags: RoommatePref[];
  amenities: string;
  beds: BedSlot[];
  selectedBed: string;
}

export interface MatrixBed {
  /** Database id (uuid) of the bed. */
  dbId?: string;
  code: string;
  tenant: string;
  status: BedStatus;
  photo?: string;
}

export interface RoomOccupancy {
  id: string;
  listingId: string;
  name: string;
  shortLabel: string;
  monthlyRate: number;
  beds: MatrixBed[];
}

export type InvoiceStatus = 'Paid' | 'Partial deposit' | 'Unpaid' | 'Overdue';

export interface Invoice {
  id: string;
  tenant: string;
  bed: string;
  due: string;
  billed: number;
  paid: number;
  status: InvoiceStatus;
  receiptNumber?: string;
  channel?: string;
}

export type VerificationStatus = 'Pending' | 'Verified';

export interface Applicant {
  id: string;
  name: string;
  owner: string;
  docs: string;
  status: VerificationStatus;
  submittedAt: string;
  email?: string;
}

export type NotificationChannel = 'SMS' | 'Email';

export interface NotificationLog {
  id: string;
  channel: NotificationChannel;
  time: string;
  text: string;
  read: boolean;
}

export interface ReceiptRecord {
  receiptNumber: string;
  bedLabel: string;
  tenantName: string;
  amount: number;
  channel: string;
  timestamp: string;
  invoiceId?: string;
}

export interface NewRoomInput {
  name: string;
  shortLabel: string;
  location: string;
  policy: RoomPolicy;
  rate: number;
  deposit: number;
  amenities: string;
  tags: RoommatePref[];
  bedCount: number;
  latitude?: number | null;
  longitude?: number | null;
}

/** One photo in the room editor: an already-saved photo (`url`) or a new one waiting to upload (`file`). */
export interface RoomPhotoItem {
  key: string;
  url?: string;
  file?: File;
}

/** Photo slot of each bedspace in the room editor, by bed code. `null` = no photo. */
export type BedPhotoMap = Record<string, RoomPhotoItem | null>;
