import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, ImagePlus, Images, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import { ACCEPTED_IMAGE_TYPES, MAX_PHOTOS_PER_ROOM } from '../lib/images';
import type { ManagedRoom, RoomInput, RoommatePref, RoomPolicy } from '../types/bedspace';

const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[14px] text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none';
const labelCls = 'font-label text-[12px] font-semibold text-light-on-surface';
const ghostBtn =
  'px-3 py-1.5 rounded border border-light-outline-variant text-light-primary hover:bg-ice-tint font-label text-[12px] font-semibold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed';
const primaryBtn =
  'px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[14px] font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

const PREFS: { id: RoommatePref; label: string }[] = [
  { id: 'quiet', label: 'Quiet study hours' },
  { id: 'nonsmoking', label: 'Non-smoking' },
  { id: 'early', label: 'Early riser' },
];

// ------------------------------------------------------------ modal shell

function ModalShell({
  title,
  subtitle,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} max-h-[90vh] overflow-y-auto rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4 shadow-xl`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              {title}
            </h2>
            {subtitle && (
              <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 shrink-0 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// -------------------------------------------------------- file selection

/** Keeps only image files and drops duplicates; returns the merged list. */
function mergeFiles(current: File[], incoming: FileList | File[]): File[] {
  const merged = [...current];
  for (const f of Array.from(incoming)) {
    if (!ACCEPTED_IMAGE_TYPES.includes(f.type)) continue;
    if (merged.some((m) => m.name === f.name && m.size === f.size)) continue;
    merged.push(f);
  }
  return merged;
}

function DropZone({
  onFiles,
  disabled,
  hint,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) onFiles(Array.from(e.dataTransfer.files));
      }}
      className={`rounded-md border-2 border-dashed p-5 text-center flex flex-col items-center gap-2 transition-colors ${
        over ? 'border-royal-blue bg-ice-tint' : 'border-light-outline-variant bg-light-surface-container-low'
      }`}
    >
      <ImagePlus className="w-7 h-7 text-deep-cobalt/70" aria-hidden="true" />
      <p className="font-body text-[14px] text-light-on-surface">
        Drag photos here or{' '}
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="text-light-primary font-semibold underline cursor-pointer disabled:opacity-50"
        >
          browse
        </button>
      </p>
      <p className="font-label text-[11px] text-light-on-surface-variant">
        {hint ?? `JPG, PNG or WebP · up to ${MAX_PHOTOS_PER_ROOM} photos · resized automatically`}
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files) onFiles(Array.from(e.target.files));
          e.target.value = ''; // allow re-picking the same file
        }}
      />
    </div>
  );
}

// -------------------------------------------------------- create / edit

function RoomFormModal({ room, onClose }: { room: ManagedRoom | null; onClose: () => void }) {
  const { createRoom, updateRoom, showToast } = useBedspace();
  const isNew = room === null;

  const [name, setName] = useState(room?.name ?? '');
  const [shortLabel, setShortLabel] = useState(room?.shortLabel ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [policy, setPolicy] = useState<RoomPolicy>(room?.policy ?? 'Co-ed');
  const [rate, setRate] = useState(room ? String(room.rate) : '');
  const [deposit, setDeposit] = useState(room ? String(room.deposit) : '');
  const [amenities, setAmenities] = useState(room?.amenities ?? '');
  const [tags, setTags] = useState<RoommatePref[]>(room?.tags ?? []);
  const [bedCount, setBedCount] = useState('4');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const addFiles = (incoming: File[]) => {
    const merged = mergeFiles(files, incoming);
    if (merged.length === files.length && incoming.length > 0) {
      showToast('Only new JPG, PNG or WebP images were added.');
    }
    if (merged.length > MAX_PHOTOS_PER_ROOM) {
      showToast(`Only the first ${MAX_PHOTOS_PER_ROOM} photos were kept.`);
    }
    setFiles(merged.slice(0, MAX_PHOTOS_PER_ROOM));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input: RoomInput = {
      name,
      shortLabel,
      location,
      policy,
      rate: Number(rate),
      deposit: Number(deposit || 0),
      amenities,
      tags,
    };
    setSaving(true);
    const ok = room ? await updateRoom(room.id, input) : await createRoom(input, Number(bedCount), files);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <ModalShell
      title={isNew ? 'Add a room' : 'Edit room details'}
      subtitle={isNew ? 'Tenants see this listing once your account is verified.' : room.name}
      onClose={onClose}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={labelCls}>Room name</span>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Katipunan Female Dorm - Room 2" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelCls}>Short label</span>
            <input className={`${inputCls} font-mono uppercase`} value={shortLabel} onChange={(e) => setShortLabel(e.target.value)} required maxLength={12} placeholder="KAT-2" />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Location</span>
          <input className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} required maxLength={120} placeholder="Katipunan Ave, Quezon City" />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className={labelCls}>Room policy</span>
            <select className={inputCls} value={policy} onChange={(e) => setPolicy(e.target.value as RoomPolicy)}>
              <option value="Female-only">Female-only</option>
              <option value="Male-only">Male-only</option>
              <option value="Co-ed">Co-ed</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelCls}>Monthly rate (₱)</span>
            <input className={`${inputCls} font-mono tabular-nums`} type="number" min={1} step={100} value={rate} onChange={(e) => setRate(e.target.value)} required />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelCls}>Deposit (₱)</span>
            <input className={`${inputCls} font-mono tabular-nums`} type="number" min={0} step={100} value={deposit} onChange={(e) => setDeposit(e.target.value)} />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Amenities</span>
          <input className={inputCls} value={amenities} onChange={(e) => setAmenities(e.target.value)} maxLength={200} placeholder="Wi-Fi, aircon, shared kitchen" />
        </label>

        <fieldset className="flex flex-col gap-1.5">
          <legend className={labelCls}>House vibe (used for roommate matching)</legend>
          <div className="flex flex-wrap gap-2">
            {PREFS.map((p) => {
              const on = tags.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTags((prev) => (on ? prev.filter((t) => t !== p.id) : [...prev, p.id]))}
                  className={`px-3 py-1 rounded-full border font-label text-[11px] font-semibold cursor-pointer ${
                    on
                      ? 'bg-ice-tint text-deep-cobalt border-soft-azure'
                      : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:border-royal-blue'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {isNew && (
          <>
            <label className="flex flex-col gap-1.5 sm:w-48">
              <span className={labelCls}>Number of bedspaces</span>
              <input className={`${inputCls} font-mono tabular-nums`} type="number" min={1} max={20} value={bedCount} onChange={(e) => setBedCount(e.target.value)} required />
              <span className="font-label text-[11px] text-light-on-surface-variant">Named A1, A2, B1, B2… You can edit them later.</span>
            </label>

            <div className="flex flex-col gap-2">
              <span className={labelCls}>Photos of the bedspace (optional)</span>
              <DropZone onFiles={addFiles} disabled={saving || files.length >= MAX_PHOTOS_PER_ROOM} />
              {files.length > 0 && (
                <ul className="grid grid-cols-4 gap-2">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${f.size}`} className="relative aspect-[4/3] rounded overflow-hidden border border-light-outline-variant bg-light-surface-container">
                      <img src={previews[i]} alt={f.name} className="w-full h-full object-cover" />
                      {i === 0 && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full bg-ice-tint text-deep-cobalt font-label text-[10px] font-semibold">Cover</span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${f.name}`}
                        onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-light-surface-container-lowest/95 flex items-center justify-center text-light-error cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-light-outline-variant">
          <button type="button" onClick={onClose} className={ghostBtn} disabled={saving}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? (isNew ? 'Adding…' : 'Saving…') : isNew ? 'Add room' : 'Save changes'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// ---------------------------------------------------------------- photos

function RoomPhotosModal({ room, onClose }: { room: ManagedRoom; onClose: () => void }) {
  const { addRoomPhotos, deleteRoomPhoto, setCoverPhoto } = useBedspace();
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const full = room.photos.length >= MAX_PHOTOS_PER_ROOM;

  const upload = async (files: File[]) => {
    const images = files.filter((f) => ACCEPTED_IMAGE_TYPES.includes(f.type));
    if (images.length === 0) return;
    setUploading(true);
    await addRoomPhotos(room.id, images);
    setUploading(false);
  };

  return (
    <ModalShell
      wide
      title="Bedspace photos"
      subtitle={`${room.name} · ${room.photos.length} of ${MAX_PHOTOS_PER_ROOM} photos. The first photo is the cover tenants see.`}
      onClose={onClose}
    >
      <DropZone
        onFiles={upload}
        disabled={uploading || full}
        hint={
          full
            ? `Limit reached (${MAX_PHOTOS_PER_ROOM}). Delete a photo to add another.`
            : 'JPG, PNG or WebP · resized automatically before upload'
        }
      />
      {uploading && (
        <p role="status" className="font-label text-[12px] font-semibold text-deep-cobalt">
          Uploading photos…
        </p>
      )}

      {room.photos.length === 0 ? (
        <p className="font-body text-[14px] text-light-on-surface-variant text-center py-4">
          No photos yet. Listings with photos get far more reservations.
        </p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {room.photos.map((photo, i) => (
            <li key={photo.id} className="rounded-md border border-light-outline-variant overflow-hidden bg-light-surface-container-low flex flex-col">
              <div className="relative aspect-[4/3] bg-light-surface-container">
                <img src={photo.url} alt={`${room.name} photo ${i + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-ice-tint text-deep-cobalt border border-soft-azure font-label text-[10px] font-semibold">
                    <Star className="w-3 h-3" aria-hidden="true" /> Cover
                  </span>
                )}
              </div>
              <div className="p-2 flex items-center justify-between gap-2">
                {confirmId === photo.id ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === photo.id}
                      onClick={async () => {
                        setBusyId(photo.id);
                        await deleteRoomPhoto(photo);
                        setBusyId(null);
                        setConfirmId(null);
                      }}
                      className="px-2.5 py-1 rounded bg-light-error text-light-on-error font-label text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Delete photo
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)} className="font-label text-[11px] font-semibold text-light-on-surface-variant cursor-pointer">
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    {i === 0 ? (
                      <span className="font-label text-[11px] text-light-on-surface-variant">Cover photo</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === photo.id}
                        onClick={async () => {
                          setBusyId(photo.id);
                          await setCoverPhoto(room.id, photo.id);
                          setBusyId(null);
                        }}
                        className="font-label text-[11px] font-semibold text-light-primary hover:underline cursor-pointer disabled:opacity-60"
                      >
                        Make cover
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmId(photo.id)}
                      aria-label={`Delete photo ${i + 1}`}
                      className="w-7 h-7 rounded flex items-center justify-center text-light-error hover:bg-light-error-container cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-end pt-2 border-t border-light-outline-variant">
        <button type="button" onClick={onClose} className={primaryBtn}>Done</button>
      </div>
    </ModalShell>
  );
}

// ------------------------------------------------------------------ beds

function nextBedCode(room: ManagedRoom): string {
  for (let i = room.beds.length; i < 60; i += 1) {
    const code = `${String.fromCharCode(65 + Math.floor(i / 2))}${(i % 2) + 1}`;
    if (!room.beds.some((b) => b.code === code)) return code;
  }
  return '';
}

function RoomBedsModal({ room, onClose }: { room: ManagedRoom; onClose: () => void }) {
  const { addBed, deleteBed } = useBedspace();
  const [code, setCode] = useState(() => nextBedCode(room));
  const [busy, setBusy] = useState(false);

  return (
    <ModalShell title="Manage bedspaces" subtitle={room.name} onClose={onClose}>
      <ul className="flex flex-col gap-2">
        {room.beds.map((bed) => (
          <li key={bed.code} className="flex items-center justify-between gap-3 rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2">
            <div className="min-w-0">
              <span className="font-mono text-[13px] font-semibold text-deep-cobalt">{bed.code}</span>
              <span className="ml-2 font-body text-[13px] text-light-on-surface-variant truncate">
                {bed.status === 'Available' ? 'Open slot' : `${bed.status} · ${bed.tenant}`}
              </span>
            </div>
            <button
              type="button"
              disabled={busy || bed.status !== 'Available'}
              title={bed.status !== 'Available' ? 'Only available bedspaces can be removed' : `Remove ${bed.code}`}
              aria-label={`Remove bedspace ${bed.code}`}
              onClick={async () => {
                setBusy(true);
                await deleteBed(room.id, bed.code);
                setBusy(false);
              }}
              className="w-8 h-8 rounded flex items-center justify-center text-light-error hover:bg-light-error-container cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <form
        className="flex items-end gap-2 pt-3 border-t border-light-outline-variant"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ok = await addBed(room.id, code);
          setBusy(false);
          if (ok) setCode('');
        }}
      >
        <label className="flex flex-col gap-1.5 flex-1">
          <span className={labelCls}>New bedspace code</span>
          <input className={`${inputCls} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} placeholder="B3" required />
        </label>
        <button type="submit" disabled={busy} className={primaryBtn}>Add bedspace</button>
      </form>
    </ModalShell>
  );
}

// ---------------------------------------------------------------- delete

function DeleteRoomModal({ room, onClose }: { room: ManagedRoom; onClose: () => void }) {
  const { deleteRoom } = useBedspace();
  const [busy, setBusy] = useState(false);
  const blocking = room.beds.filter((b) => b.status !== 'Available');

  return (
    <ModalShell title="Delete this room?" subtitle={room.name} onClose={onClose}>
      {blocking.length > 0 ? (
        <p className="font-body text-[14px] text-light-on-surface">
          {blocking.length} bedspace{blocking.length === 1 ? ' is' : 's are'} still reserved or occupied (
          {blocking.map((b) => b.code).join(', ')}). Set them back to Available in the availability grid
          before deleting the room.
        </p>
      ) : (
        <p className="font-body text-[14px] text-light-on-surface">
          This permanently removes the room, its {room.beds.length} bedspace{room.beds.length === 1 ? '' : 's'}
          {room.photos.length > 0 ? ` and ${room.photos.length} photo${room.photos.length === 1 ? '' : 's'}` : ''}.
          Past invoices and receipts are kept.
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2 border-t border-light-outline-variant">
        <button type="button" onClick={onClose} className={ghostBtn}>
          {blocking.length > 0 ? 'Close' : 'Cancel'}
        </button>
        {blocking.length === 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await deleteRoom(room.id);
              setBusy(false);
              if (ok) onClose();
            }}
            className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-[14px] font-semibold cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Deleting…' : 'Delete room'}
          </button>
        )}
      </div>
    </ModalShell>
  );
}

// --------------------------------------------------------------- section

type ModalState =
  | { kind: 'form'; roomId: string | null }
  | { kind: 'photos'; roomId: string }
  | { kind: 'beds'; roomId: string }
  | { kind: 'delete'; roomId: string }
  | null;

export function RoomsManager() {
  const { managedRooms } = useBedspace();
  const [modal, setModal] = useState<ModalState>(null);
  const close = () => setModal(null);

  // Look the room up by id so modals always show fresh data after a refresh.
  const target = modal && modal.kind !== 'form' ? managedRooms.find((r) => r.id === modal.roomId) : null;
  const formRoom = modal?.kind === 'form' && modal.roomId ? managedRooms.find((r) => r.id === modal.roomId) ?? null : null;

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
            My Rooms &amp; Photos
          </h2>
          <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
            Add rooms, upload bedspace photos, and manage the bedspaces tenants can reserve.
          </p>
        </div>
        <button type="button" onClick={() => setModal({ kind: 'form', roomId: null })} className={`${primaryBtn} inline-flex items-center gap-1.5`}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Add room
        </button>
      </div>

      {managedRooms.length === 0 ? (
        <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low p-8 text-center">
          <p className="font-headline text-[16px] font-semibold text-light-on-surface">No rooms yet</p>
          <p className="font-body text-[14px] text-light-on-surface-variant mt-1">
            Add your first room with photos so tenants can find and reserve a bedspace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {managedRooms.map((room) => {
            const cover = room.photos[0]?.url ?? room.legacyImage;
            const available = room.beds.filter((b) => b.status === 'Available').length;
            return (
              <article key={room.id} className="rounded-md border border-light-outline-variant bg-light-surface-container-low overflow-hidden flex flex-col">
                <div className="relative h-36 bg-light-surface-container">
                  {cover ? (
                    <img src={cover} alt={`${room.name} cover`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setModal({ kind: 'photos', roomId: room.id })}
                      className="w-full h-full flex flex-col items-center justify-center gap-1 text-deep-cobalt/80 hover:bg-ice-tint cursor-pointer"
                    >
                      <ImagePlus className="w-7 h-7" aria-hidden="true" />
                      <span className="font-label text-[12px] font-semibold">Add photos</span>
                    </button>
                  )}
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant font-label text-[11px] font-semibold text-light-on-surface tabular-nums">
                    <Images className="w-3 h-3" aria-hidden="true" /> {room.photos.length}
                  </span>
                </div>
                <div className="p-4 flex flex-col gap-1 flex-1">
                  <h3 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">{room.name}</h3>
                  <p className="font-body text-[13px] text-light-on-surface-variant">{room.location}</p>
                  <p className="font-mono text-[12px] tabular-nums text-deep-cobalt mt-1">
                    ₱{room.rate.toLocaleString()}/mo · {room.policy} · {available}/{room.beds.length} open
                  </p>
                </div>
                <div className="px-4 pb-4 flex flex-wrap gap-2">
                  <button type="button" className={ghostBtn} onClick={() => setModal({ kind: 'photos', roomId: room.id })}>
                    <Images className="w-3.5 h-3.5" aria-hidden="true" /> Photos
                  </button>
                  <button type="button" className={ghostBtn} onClick={() => setModal({ kind: 'form', roomId: room.id })}>
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Edit
                  </button>
                  <button type="button" className={ghostBtn} onClick={() => setModal({ kind: 'beds', roomId: room.id })}>
                    <BedDouble className="w-3.5 h-3.5" aria-hidden="true" /> Beds
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${room.name}`}
                    onClick={() => setModal({ kind: 'delete', roomId: room.id })}
                    className="ml-auto w-8 h-8 rounded flex items-center justify-center text-light-error hover:bg-light-error-container cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal?.kind === 'form' && <RoomFormModal key={modal.roomId ?? 'new'} room={formRoom} onClose={close} />}
      {modal?.kind === 'photos' && target && <RoomPhotosModal room={target} onClose={close} />}
      {modal?.kind === 'beds' && target && <RoomBedsModal room={target} onClose={close} />}
      {modal?.kind === 'delete' && target && <DeleteRoomModal room={target} onClose={close} />}
    </section>
  );
}
