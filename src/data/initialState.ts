import type {
  Applicant,
  Invoice,
  Listing,
  NotificationLog,
  RoomOccupancy,
} from '../types/bedspace';

/**
 * Starting data for a brand-new workspace. All sample data has been removed.
 * When the database is ready, load these collections from it instead
 * (see BedspaceProvider in src/context/BedspaceContext.tsx).
 */
export const INITIAL_LISTINGS: Listing[] = [];
export const INITIAL_ROOMS: RoomOccupancy[] = [];
export const INITIAL_INVOICES: Invoice[] = [];
export const INITIAL_APPLICANTS: Applicant[] = [];
export const INITIAL_NOTIFICATIONS: NotificationLog[] = [];
