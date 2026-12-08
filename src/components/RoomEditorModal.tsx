import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import { photoProblem } from '../lib/roomPhotos';
import type { Listing, RoomPolicy, RoommatePref } from '../types/bedspace';
import { LocationPicker } from './map/LocationPicker';
import type { LatLng } from './map/LocationPicker';

const fieldClass =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none';

const PREFS: { id: RoommatePref; label: string }[] = [
  { id: 'quiet', label: 'Quiet study hours' },
  { id: 'nonsmoking', label: 'Non-smoking' },
  { id: 'early', label: 'Early riser' },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">{label}</span>
      {children}
    </label>
  );
}

/** Add a new room, or edit one of your rooms when `room` is given. */
export function RoomEditorModal({ room, onClose }: { room?: Listing; onClose: () => void }) {
  const { createRoom, updateRoom, showToast } = useBedspace();
  const editing = Boolean(room);
  const fileRef = useRef<HTMLInputElement>(null);

  const initialPin: LatLng | null =
    room && typeof room.latitude === 'number' && typeof room.longitude === 'number'
      ? { lat: room.latitude, lng: room.longitude }
      : null;

  const [name, setName] = useState(room?.title ?? '');
  const [shortLabel, setShortLabel] = useState(room?.shortLabel ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [policy, setPolicy] = useState<RoomPolicy>(room?.policy ?? 'Co-ed');
  const [rate, setRate] = useState(String(room?.rate ?? 3500));
  const [deposit, setDeposit] = useState(String(room?.deposit ?? 3500));
  const [bedCount, setBedCount] = useState(String(room?.beds.length ?? 4));
  const [amenities, setAmenities] = useState(room?.amenities ?? '');
  const [tags, setTags] = useState<RoommatePref[]>(room?.tags ?? []);
  const [pin, setPin] = useState<LatLng | null>(initialPin);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const shownPhoto = preview ?? (room?.image ? room.image : null);

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) {
      showToast(problem);
      return;
    }
    setPhoto(file);
  };

  const toggleTag = (id: RoommatePref) =>
    setTags((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = Number(rate);
    const depositNum = Number(deposit);
    const beds = Number(bedCount);
    const label = shortLabel.trim();

    if (name.trim().length < 3) return setError('Enter a room name (at least 3 characters).');
    if (!/^[A-Za-z0-9-]{2,12}$/.test(label)) {
      return setError('Short label must be 2–12 letters, numbers or dashes, e.g. KAT-2.');
    }
    if (location.trim().length < 3) return setError('Enter the room location.');
    if (!Number.isFinite(rateNum) || rateNum < 1) return setError('Enter a monthly rate above zero.');
    if (!Number.isFinite(depositNum) || depositNum < 0) return setError('Enter a valid deposit.');
    if (!Number.isInteger(beds) || beds < 1 || beds > 12) return setError('Bedspaces must be between 1 and 12.');

    setError(null);
    setSaving(true);
    const input = {
      name,
      shortLabel: label,
      location,
      policy,
      rate: rateNum,
      deposit: depositNum,
      amenities,
      tags,
      bedCount: beds,
      latitude: pin?.lat ?? null,
      longitude: pin?.lng ?? null,
    };
    const ok = room ? await updateRoom(room.id, input, photo) : await createRoom(input, photo);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-center justify-between">
          <h2 id="room-editor-title" className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
            {editing ? 'Edit room' : 'Add a room'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-ice-tint cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">Room photo</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                pickPhoto(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {shownPhoto ? (
              <div className="relative rounded-md overflow-hidden border border-light-outline-variant h-44">
                <img src={shownPhoto} alt="Room preview" className="w-full h-full object-cover" />
                <div className="absolute bottom-2 right-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-3 py-1 rounded bg-light-surface-container-lowest/95 border border-light-outline-variant font-label text-[12px] font-semibold cursor-pointer"
                  >
                    Change
                  </button>
                  {photo && (
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      className="px-3 py-1 rounded bg-light-surface-container-lowest/95 border border-light-outline-variant font-label text-[12px] font-semibold text-light-error cursor-pointer"
                    >
                      {editing && room?.image ? 'Undo' : 'Remove'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-32 rounded-md border-2 border-dashed border-light-outline-variant bg-light-surface-container-low flex flex-col items-center justify-center gap-1 text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
              >
                <ImagePlus className="w-7 h-7" aria-hidden="true" />
                <span className="font-label text-[13px] font-semibold">Upload a photo</span>
                <span className="font-body text-[12px]">JPG, PNG or WebP. Tenants see this on the listing.</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-3">
            <div className="min-[480px]:col-span-2">
              <Field label="Room name">
                <input value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} placeholder="Katipunan Female Dorm - Room 2" maxLength={80} />
              </Field>
            </div>
            <Field label="Short label">
              <input value={shortLabel} onChange={(e) => setShortLabel(e.target.value)} className={fieldClass} placeholder="KAT-2" maxLength={12} />
            </Field>
          </div>

          <Field label="Location">
            <input value={location} onChange={(e) => setLocation(e.target.value)} className={fieldClass} placeholder="Katipunan Ave, Quezon City" maxLength={120} />
          </Field>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Who can stay">
              <select value={policy} onChange={(e) => setPolicy(e.target.value as RoomPolicy)} className={fieldClass}>
                <option value="Co-ed">Co-ed</option>
                <option value="Female-only">Female-only</option>
                <option value="Male-only">Male-only</option>
              </select>
            </Field>
            <Field label="Monthly rate (₱)">
              <input type="number" min={1} value={rate} onChange={(e) => setRate(e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Deposit (₱)">
              <input type="number" min={0} value={deposit} onChange={(e) => setDeposit(e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Bedspaces">
              <input type="number" min={1} max={12} value={bedCount} onChange={(e) => setBedCount(e.target.value)} className={fieldClass} />
            </Field>
          </div>
          {editing && (
            <p className="font-body text-[12px] text-light-on-surface-variant -mt-2">
              Lowering the bedspace count only removes free beds. Reserved or occupied beds must be set to Available first.
            </p>
          )}

          <div className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Map location (optional)
            </span>
            <LocationPicker value={initialPin} onChange={setPin} height={220} />
          </div>

          <Field label="Amenities">
            <input value={amenities} onChange={(e) => setAmenities(e.target.value)} className={fieldClass} placeholder="Wi-Fi, aircon, shared kitchen" maxLength={160} />
          </Field>

          <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
            <legend className="font-label text-[12px] font-semibold text-light-on-surface-variant mb-1">House rules</legend>
            {PREFS.map((p) => (
              <label key={p.id} className="flex items-center gap-2 font-body text-[14px] text-light-on-surface cursor-pointer">
                <input type="checkbox" checked={tags.includes(p.id)} onChange={() => toggleTag(p.id)} className="w-4 h-4 accent-deep-cobalt" />
                {p.label}
              </label>
            ))}
          </fieldset>

          {error && (
            <p role="alert" className="font-body text-[13px] text-light-error">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded border border-light-outline-variant font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-ice-tint cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-cobalt cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'List room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
