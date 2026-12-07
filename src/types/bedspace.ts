<<<<<<< HEAD
export type ActiveScreen = 'finder' | 'landlord' | 'admin' | 'verification';
=======
export type ActiveScreen = 'finder' | 'landlord' | 'admin' | 'verification' | 'reservations';
>>>>>>> 197174b (Tenant)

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
  image: string;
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
