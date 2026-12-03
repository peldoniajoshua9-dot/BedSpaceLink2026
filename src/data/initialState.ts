<<<<<<< HEAD
import type {
=======
import {
>>>>>>> 47a1f2caff120fe32a02604a50300a65aea43113
  Applicant,
  Invoice,
  Listing,
  NotificationLog,
  RoomOccupancy,
} from '../types/bedspace';

export const INITIAL_LISTINGS: Listing[] = [
  {
    id: 'sampaloc-204',
    roomId: 'room-204',
    title: 'Sampaloc Rm 204',
    location: 'Sampaloc, Manila',
    policy: 'Female-only',
    rate: 4200,
    deposit: 1500,
    image: '/src/assets/images/room_sampaloc_1796277992900.jpg',
    fallbackImage: '/src/assets/images/room_sampaloc_1796277992900.jpg',
    baseMatch: 86,
    tags: ['quiet', 'nonsmoking'],
    amenities: 'Wi-Fi · Study desk · Shared kitchen',
    beds: [
      { id: 'B1', label: 'B1 Upper', status: 'Occupied' },
      { id: 'B2', label: 'B2 Lower', status: 'Available' },
      { id: 'B3', label: 'B3 Upper', status: 'Occupied' },
      { id: 'B4', label: 'B4 Lower', status: 'Available' },
    ],
    selectedBed: 'B2',
  },
  {
    id: 'taft-301',
    roomId: 'room-301',
    title: 'Taft Ave Rm 301',
    location: 'Taft Ave, Malate',
    policy: 'Co-ed',
    rate: 4800,
    deposit: 1500,
    image: '/src/assets/images/room_taft_1796277992576.jpg',
    fallbackImage: '/src/assets/images/room_taft_1796277992576.jpg',
    baseMatch: 78,
    tags: ['quiet', 'early'],
    amenities: 'Aircon · Biometric lock · Laundry',
    beds: [
      { id: 'A1', label: 'A1 Single', status: 'Available' },
      { id: 'A2', label: 'A2 Single', status: 'Reserved' },
      { id: 'A3', label: 'A3 Single', status: 'Occupied' },
    ],
    selectedBed: 'A1',
  },
  {
    id: 'katipunan-108',
    title: 'Katipunan Rm 108',
    location: 'Katipunan, QC',
    policy: 'Female-only',
    rate: 3900,
    deposit: 1500,
    image: '/src/assets/images/room_katipunan_1796277994459.jpg',
    fallbackImage: '/src/assets/images/room_katipunan_1796277994459.jpg',
    baseMatch: 82,
    tags: ['nonsmoking', 'early'],
    amenities: 'Fiber Wi-Fi · Locker · CCTV',
    beds: [
      { id: 'C1', label: 'C1 Lower', status: 'Available' },
      { id: 'C2', label: 'C2 Upper', status: 'Available' },
      { id: 'C3', label: 'C3 Lower', status: 'Occupied' },
      { id: 'C4', label: 'C4 Upper', status: 'Occupied' },
    ],
    selectedBed: 'C1',
  },
];

export const INITIAL_ROOMS: RoomOccupancy[] = [
  {
    id: 'room-204',
    listingId: 'sampaloc-204',
    name: 'Room 204 — Sampaloc Residence',
    shortLabel: 'Rm 204',
    monthlyRate: 4200,
    beds: [
      { code: 'B1', tenant: 'Camille Santos', status: 'Occupied' },
      { code: 'B2', tenant: 'Andrea Reyes', status: 'Reserved' },
      { code: 'B3', tenant: 'Joy Villanueva', status: 'Occupied' },
      { code: 'B4', tenant: 'Open slot', status: 'Available' },
    ],
  },
  {
    id: 'room-301',
    listingId: 'taft-301',
    name: 'Room 301 — Taft Avenue Suites',
    shortLabel: 'Rm 301',
    monthlyRate: 4800,
    beds: [
      { code: 'A1', tenant: 'Open slot', status: 'Available' },
      { code: 'A2', tenant: 'Miguel Cruz', status: 'Occupied' },
      { code: 'A3', tenant: 'Paolo Lim', status: 'Occupied' },
      { code: 'A4', tenant: 'Liam Garcia', status: 'Occupied' },
    ],
  },
];

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'INV-2026-0418',
    tenant: 'Andrea Reyes',
    bed: 'Rm 204-B2',
    due: 'Dec 5, 2026',
    billed: 4200,
    paid: 1500,
    status: 'Partial deposit',
    receiptNumber: 'BSL-2026-0419',
    channel: 'GCash',
  },
  {
    id: 'INV-2026-0417',
    tenant: 'Camille Santos',
    bed: 'Rm 204-B1',
    due: 'Dec 1, 2026',
    billed: 4200,
    paid: 4200,
    status: 'Paid',
    receiptNumber: 'BSL-2026-0412',
    channel: 'Bank Transfer',
  },
  {
    id: 'INV-2026-0416',
    tenant: 'Miguel Cruz',
    bed: 'Rm 301-A2',
    due: 'Dec 1, 2026',
    billed: 4800,
    paid: 4800,
    status: 'Paid',
    receiptNumber: 'BSL-2026-0409',
    channel: 'Maya',
  },
  {
    id: 'INV-2026-0415',
    tenant: 'Paolo Lim',
    bed: 'Rm 301-A3',
    due: 'Nov 28, 2026',
    billed: 4800,
    paid: 600,
    status: 'Overdue',
    receiptNumber: 'BSL-2026-0398',
    channel: 'GCash',
  },
];

export const INITIAL_APPLICANTS: Applicant[] = [
  {
    id: 'APP-104',
    name: 'España Student Dorms',
    owner: 'Elena Navarro',
    docs: 'Mayor Permit + Gov ID',
    status: 'Pending',
    submittedAt: 'Dec 2, 2026',
  },
  {
    id: 'APP-103',
    name: 'Morayta Co-Living Hub',
    owner: 'Rafael Mendoza',
    docs: 'DTI Cert + Fire Safety',
    status: 'Pending',
    submittedAt: 'Dec 1, 2026',
  },
  {
    id: 'APP-102',
    name: 'Mabini Dormitory Corp.',
    owner: 'Lourdes Tan',
    docs: 'SEC + Barangay Clearance',
    status: 'Verified',
    submittedAt: 'Nov 29, 2026',
  },
];

export const INITIAL_NOTIFICATIONS: NotificationLog[] = [
  {
    id: 'notif-1',
    channel: 'SMS',
    time: '2m ago',
    text: 'Deposit of ₱1,500 recorded for Rm 204-B2 (BSL-2026-0419).',
  },
  {
    id: 'notif-2',
    channel: 'Email',
    time: '14m ago',
    text: 'Monthly invoice INV-2026-0418 sent to Andrea Reyes.',
  },
  {
    id: 'notif-3',
    channel: 'SMS',
    time: '1h ago',
    text: 'Reminder: INV-2026-0415 balance overdue for Paolo Lim.',
  },
];
