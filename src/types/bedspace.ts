export type ActiveScreen = 'finder' | 'landlord' | 'admin';

export type BedStatus = 'Available' | 'Reserved' | 'Occupied';

export type RoomPolicy = 'Female-only' | 'Male-only' | 'Co-ed';

export type RoommatePref = 'quiet' | 'nonsmoking' | 'early';

export interface BedSlot {
  id: string;
  /** Database id (uuid) of the bed. `id` is the short bed code. */
  dbId?: string;
  label: string;
  status: BedStatus;
}

export interface Listing {
  id: string;
  roomId?: string;
  title: string;
  location: string;
  policy: RoomPolicy;
  rate: number;
  deposit: number;
  /** Cover photo URL (first uploaded photo, or the legacy `image` column). */
  image: string;
  /** All uploaded photo URLs, cover first. */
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

export interface RoomPhoto {
  id: string;
  roomId: string;
  /** Path inside the `room-photos` storage bucket. */
  path: string;
  url: string;
  position: number;
}

/** Editable fields of a room (what the landlord types into the form). */
export interface RoomInput {
  name: string;
  shortLabel: string;
  location: string;
  policy: RoomPolicy;
  rate: number;
  deposit: number;
  amenities: string;
  tags: RoommatePref[];
}

/** A room owned by the signed-in landlord, with everything needed to manage it. */
export interface ManagedRoom extends RoomInput {
  id: string;
  /** Photos sorted cover-first. */
  photos: RoomPhoto[];
  /** Legacy single image URL, used only when there are no uploaded photos. */
  legacyImage: string;
  beds: MatrixBed[];
}
