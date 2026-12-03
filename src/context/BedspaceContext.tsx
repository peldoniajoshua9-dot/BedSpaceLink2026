import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_APPLICANTS,
  INITIAL_INVOICES,
  INITIAL_LISTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ROOMS,
} from '../data/initialState';
<<<<<<< HEAD
import type {
=======
import {
>>>>>>> 47a1f2caff120fe32a02604a50300a65aea43113
  ActiveScreen,
  Applicant,
  BedStatus,
  Invoice,
  Listing,
  NotificationChannel,
  NotificationLog,
  ReceiptRecord,
  RoomOccupancy,
  RoommatePref,
} from '../types/bedspace';

interface ToastState {
  message: string;
  tone: 'info' | 'success';
}

interface BedspaceContextValue {
  activeScreen: ActiveScreen;
  setActiveScreen: (screen: ActiveScreen) => void;
  listings: Listing[];
  rooms: RoomOccupancy[];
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
  }) => ReceiptRecord | null;
  cycleRoomBedStatus: (roomId: string, bedCode: string) => void;
  recordInvoicePayment: (invoiceId: string, amount: number) => ReceiptRecord | null;
  generateMonthlyInvoice: () => Invoice;
  verifyApplicant: (applicantId: string) => void;
  registerAccount: (params: {
    role: 'Tenant' | 'Landlord';
    fullName: string;
    email: string;
    propertyName?: string;
  }) => void;
  sendTestAlert: () => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'info' | 'success') => void;
  dismissToast: () => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'bedspacelink_state_v1';

interface PersistedState {
  listings: Listing[];
  rooms: RoomOccupancy[];
  invoices: Invoice[];
  applicants: Applicant[];
  notifications: NotificationLog[];
  receiptsCount: number;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.listings) &&
        Array.isArray(parsed.rooms) &&
        Array.isArray(parsed.invoices) &&
        Array.isArray(parsed.applicants) &&
        Array.isArray(parsed.notifications) &&
        typeof parsed.receiptsCount === 'number'
      ) {
        return {
          listings: parsed.listings,
          rooms: parsed.rooms,
          invoices: parsed.invoices,
          applicants: parsed.applicants,
          notifications: parsed.notifications,
          receiptsCount: parsed.receiptsCount,
        };
      }
    }
  } catch {
    // Fallback to initial seed data
  }
  return {
    listings: INITIAL_LISTINGS,
    rooms: INITIAL_ROOMS,
    invoices: INITIAL_INVOICES,
    applicants: INITIAL_APPLICANTS,
    notifications: INITIAL_NOTIFICATIONS,
    receiptsCount: 14,
  };
}

const BedspaceContext = createContext<BedspaceContextValue | undefined>(undefined);

export function BedspaceProvider({ children }: { children: React.ReactNode }) {
  const initialRef = useRef<PersistedState | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialState();
  }

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('finder');
  const [listings, setListings] = useState<Listing[]>(initialRef.current.listings);
  const [rooms, setRooms] = useState<RoomOccupancy[]>(initialRef.current.rooms);
  const [invoices, setInvoices] = useState<Invoice[]>(initialRef.current.invoices);
  const [applicants, setApplicants] = useState<Applicant[]>(initialRef.current.applicants);
  const [notifications, setNotifications] = useState<NotificationLog[]>(
    initialRef.current.notifications
  );
  const [receiptsCount, setReceiptsCount] = useState<number>(initialRef.current.receiptsCount);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState<boolean>(true);
  const [activePrefs, setActivePrefs] = useState<RoommatePref[]>(['quiet', 'nonsmoking']);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        listings,
        rooms,
        invoices,
        applicants,
        notifications,
        receiptsCount,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [listings, rooms, invoices, applicants, notifications, receiptsCount]);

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

  const pushNotification = useCallback((channel: NotificationChannel, text: string) => {
    const entry: NotificationLog = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      channel,
      time: 'Just now',
      text,
    };
    setNotifications((prev) => [entry, ...prev]);
    setHasUnreadNotifications(true);
  }, []);

  const markNotificationsRead = useCallback(() => {
    setHasUnreadNotifications(false);
  }, []);

  const togglePref = useCallback((pref: RoommatePref) => {
    setActivePrefs((prev) =>
      prev.includes(pref) ? prev.filter((item) => item !== pref) : [...prev, pref]
    );
  }, []);

  const selectListingBed = useCallback((listingId: string, bedId: string) => {
    setListings((prev) =>
      prev.map((item) => (item.id === listingId ? { ...item, selectedBed: bedId } : item))
    );
  }, []);

  const reserveBedspace = useCallback(
    ({
      listingId,
      bedId,
      amount,
      channel,
      phone,
      tenantName = 'Andrea Reyes',
    }: {
      listingId: string;
      bedId: string;
      amount: number;
      channel: string;
      phone: string;
      tenantName?: string;
    }): ReceiptRecord | null => {
      const targetListing = listings.find((l) => l.id === listingId);
      if (!targetListing) return null;

      const receiptNumber = `BSL-2026-${Math.floor(1000 + Math.random() * 8999)}`;
      const shortRoom = targetListing.title.replace('Sampaloc ', '').replace('Taft Ave ', '').replace('Katipunan ', '');
      const bedLabel = `${targetListing.title} (${bedId})`;

      setListings((prev) =>
        prev.map((item) => {
          if (item.id !== listingId) return item;
          const updatedBeds = item.beds.map((b) =>
            b.id === bedId ? { ...b, status: 'Reserved' as BedStatus } : b
          );
          const nextAvailable = updatedBeds.find((b) => b.status === 'Available');
          return {
            ...item,
            beds: updatedBeds,
            selectedBed: nextAvailable ? nextAvailable.id : '',
          };
        })
      );

      setRooms((prev) =>
        prev.map((room) => {
          if (room.listingId !== listingId) return room;
          return {
            ...room,
            beds: room.beds.map((b) =>
              b.code === bedId ? { ...b, status: 'Reserved', tenant: tenantName } : b
            ),
          };
        })
      );

      const nextInvId = `INV-2026-0${419 + invoices.length}`;
      const isPaidInFull = amount >= targetListing.rate;
      const newInvoice: Invoice = {
        id: nextInvId,
        tenant: tenantName,
        bed: `${shortRoom}-${bedId}`,
        due: 'Dec 10, 2026',
        billed: targetListing.rate,
        paid: Math.min(targetListing.rate, amount),
        status: isPaidInFull ? 'Paid' : 'Partial deposit',
        receiptNumber,
        channel,
      };
      setInvoices((prev) => [newInvoice, ...prev]);
      setReceiptsCount((prev) => prev + 1);

      pushNotification(
        'SMS',
        `Deposit of ₱${amount.toLocaleString()} recorded for ${shortRoom}-${bedId} (${receiptNumber}) to ${phone}.`
      );
      showToast(`SMS & Email sent: Deposit of ₱${amount.toLocaleString()} recorded (${receiptNumber}).`, 'success');

      return {
        receiptNumber,
        bedLabel,
        tenantName,
        amount,
        channel,
        timestamp: 'Just now',
        invoiceId: nextInvId,
      };
    },
    [invoices.length, listings, pushNotification, showToast]
  );

  const cycleRoomBedStatus = useCallback(
    (roomId: string, bedCode: string) => {
      const order: BedStatus[] = ['Available', 'Reserved', 'Occupied'];
      let nextStatus: BedStatus = 'Available';
      let targetListingId = '';

      setRooms((prev) =>
        prev.map((room) => {
          if (room.id !== roomId) return room;
          targetListingId = room.listingId;
          return {
            ...room,
            beds: room.beds.map((bed) => {
              if (bed.code !== bedCode) return bed;
              nextStatus = order[(order.indexOf(bed.status) + 1) % order.length];
              const tenant =
                nextStatus === 'Available'
                  ? 'Open slot'
                  : bed.tenant === 'Open slot'
                    ? 'Assigned Tenant'
                    : bed.tenant;
              return { ...bed, status: nextStatus, tenant };
            }),
          };
        })
      );

      if (targetListingId) {
        setListings((prev) =>
          prev.map((listing) => {
            if (listing.id !== targetListingId) return listing;
            const updatedBeds = listing.beds.map((b) =>
              b.id === bedCode ? { ...b, status: nextStatus } : b
            );
            const selectedStillAvail = updatedBeds.some(
              (b) => b.id === listing.selectedBed && b.status === 'Available'
            );
            const firstAvail = updatedBeds.find((b) => b.status === 'Available');
            return {
              ...listing,
              beds: updatedBeds,
              selectedBed: selectedStillAvail ? listing.selectedBed : firstAvail?.id || '',
            };
          })
        );
      }

      showToast(`Bedspace ${bedCode} updated to ${nextStatus}.`);
    },
    [showToast]
  );

  const recordInvoicePayment = useCallback(
    (invoiceId: string, amount: number): ReceiptRecord | null => {
      const target = invoices.find((inv) => inv.id === invoiceId);
      if (!target) return null;

      const newPaid = Math.min(target.billed, target.paid + amount);
      const newStatus = newPaid >= target.billed ? 'Paid' : 'Partial deposit';
      const receiptNumber = `BSL-2026-${Math.floor(1000 + Math.random() * 8999)}`;

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                paid: newPaid,
                status: newStatus,
                receiptNumber,
                channel: inv.channel || 'GCash',
              }
            : inv
        )
      );
      setReceiptsCount((prev) => prev + 1);
      pushNotification(
        'SMS',
        `Payment of ₱${amount.toLocaleString()} recorded for ${invoiceId} (${receiptNumber}).`
      );
      showToast(
        `Payment of ₱${amount.toLocaleString()} recorded. SMS receipt sent to ${target.tenant}.`,
        'success'
      );

      return {
        receiptNumber,
        bedLabel: target.bed,
        tenantName: target.tenant,
        amount,
        channel: target.channel || 'GCash',
        timestamp: 'Just now',
        invoiceId: target.id,
      };
    },
    [invoices, pushNotification, showToast]
  );

  const generateMonthlyInvoice = useCallback(() => {
    const nextNum = 419 + invoices.length;
    const newInv: Invoice = {
      id: `INV-2026-0${nextNum}`,
      tenant: 'Joy Villanueva',
      bed: 'Rm 204-B3',
      due: 'Jan 1, 2027',
      billed: 4200,
      paid: 0,
      status: 'Partial deposit',
      channel: 'GCash',
    };
    setInvoices((prev) => [newInv, ...prev]);
    pushNotification('Email', `Monthly invoice ${newInv.id} sent to ${newInv.tenant}.`);
    showToast(`Generated ${newInv.id} and sent SMS/Email billing notice.`, 'success');
    return newInv;
  }, [invoices.length, pushNotification, showToast]);

  const verifyApplicant = useCallback(
    (applicantId: string) => {
      const target = applicants.find((a) => a.id === applicantId);
      if (!target) return;

      setApplicants((prev) =>
        prev.map((app) => (app.id === applicantId ? { ...app, status: 'Verified' } : app))
      );
      pushNotification('Email', `Landlord account ${target.name} verified and activated.`);
      showToast(`${target.name} verified. Approval email dispatched.`, 'success');
    },
    [applicants, pushNotification, showToast]
  );

  const registerAccount = useCallback(
    ({
      role,
      fullName,
      email,
      propertyName,
    }: {
      role: 'Tenant' | 'Landlord';
      fullName: string;
      email: string;
      propertyName?: string;
    }) => {
      if (role === 'Landlord') {
        const nextId = `APP-${105 + applicants.length}`;
        const newApp: Applicant = {
          id: nextId,
          name: propertyName?.trim() || `${fullName} Residence`,
          owner: fullName,
          docs: 'Business Permit + Gov ID',
          status: 'Pending',
          submittedAt: 'Just now',
          email,
        };
        setApplicants((prev) => [newApp, ...prev]);
        pushNotification(
          'Email',
          `New landlord registration ${newApp.name} (${nextId}) queued for verification.`
        );
        showToast('Verification SMS sent. Account submitted for admin review.', 'success');
      } else {
        pushNotification('SMS', `Tenant account verified via SMS for ${fullName} (${email}).`);
        showToast(`Welcome ${fullName}! SMS verification sent to your mobile.`, 'success');
      }
    },
    [applicants.length, pushNotification, showToast]
  );

  const sendTestAlert = useCallback(() => {
    pushNotification('SMS', 'System health check: SMS & Email gateway operational.');
    showToast('Test SMS alert dispatched and logged.');
  }, [pushNotification, showToast]);

  const resetDemoData = useCallback(() => {
    setListings(INITIAL_LISTINGS);
    setRooms(INITIAL_ROOMS);
    setInvoices(INITIAL_INVOICES);
    setApplicants(INITIAL_APPLICANTS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setReceiptsCount(14);
    setHasUnreadNotifications(true);
    setActivePrefs(['quiet', 'nonsmoking']);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    showToast('Workspace restored to initial sample state.');
  }, [showToast]);

  return (
    <BedspaceContext.Provider
      value={{
        activeScreen,
        setActiveScreen,
        listings,
        rooms,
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
        recordInvoicePayment,
        generateMonthlyInvoice,
        verifyApplicant,
        registerAccount,
        sendTestAlert,
        toast,
        showToast,
        dismissToast,
        resetDemoData,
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
