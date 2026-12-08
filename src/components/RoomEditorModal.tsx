import { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, ChevronLeft, ChevronRight, ImagePlus, X } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import { MAX_PHOTOS, photoProblem } from '../lib/roomPhotos';
import { plannedBedCodes } from '../lib/bedCodes';
import type { BedPhotoMap, Listing, RoomPhotoItem, RoomPolicy, RoommatePref } from '../types/bedspace';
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
  const [photos, setPhotos] = useState<RoomPhotoItem[]>(() =>
    (room?.photos ?? []).map((url) => ({ key: url, url }))
  );
  // One photo slot per bedspace, keyed by bed code.
  const [bedPhotos, setBedPhotos] = useState<BedPhotoMap>(() =>
    Object.fromEntries(
      (room?.beds ?? []).filter((b) => b.photo).map((b) => [b.id, { key: b.photo as string, url: b.photo }])
    )
  );
  const bedFileRef = useRef<HTMLInputElement>(null);
  const pickingBed = useRef<string | null>(null);
  // Preview addresses for photos picked this session (not uploaded yet).
  const previews = useRef(new Map<string, string>());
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
    const map = previews.current;
    return () => map.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const srcOf = (item: RoomPhotoItem) => item.url ?? previews.current.get(item.key) ?? '';

  const addPhotos = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    const slots = MAX_PHOTOS - photos.length;
    if (files.length > slots) showToast(`A room can have up to ${MAX_PHOTOS} photos.`);
    const added: RoomPhotoItem[] = [];
    for (const file of files.slice(0, Math.max(slots, 0))) {
      const problem = photoProblem(file);
      if (problem) {
        showToast(`${file.name}: ${problem}`);
        continue;
      }
      const key = crypto.randomUUID();
      previews.current.set(key, URL.createObjectURL(file));
      added.push({ key, file });
    }
    if (added.length > 0) setPhotos((prev) => [...prev, ...added]);
  };

  const removePhoto = (index: number) => {
    const item = photos[index];
    if (!item) return;
    const preview = previews.current.get(item.key);
    if (preview) {
      URL.revokeObjectURL(preview);
      previews.current.delete(item.key);
    }
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const movePhoto = (index: number, delta: -1 | 1) =>
    setPhotos((prev) => {
      const to = index + delta;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  // The bed codes this room will have, following the "Bedspaces" number.
  const bedCodes = useMemo(() => {
    const n = Number(bedCount);
    if (!Number.isInteger(n) || n < 1 || n > 12) return [];
    return plannedBedCodes((room?.beds ?? []).map((b) => ({ code: b.id, status: b.status })), n);
  }, [bedCount, room]);

  const setBedPhoto = (code: string, file: File | undefined) => {
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) {
      showToast(`${file.name}: ${problem}`);
      return;
    }
    const old = bedPhotos[code];
    if (old) {
      const oldPreview = previews.current.get(old.key);
      if (oldPreview) {
        URL.revokeObjectURL(oldPreview);
        previews.current.delete(old.key);
      }
    }
    const key = crypto.randomUUID();
    previews.current.set(key, URL.createObjectURL(file));
    setBedPhotos((prev) => ({ ...prev, [code]: { key, file } }));
  };

  const clearBedPhoto = (code: string) => {
    const old = bedPhotos[code];
    const preview = old ? previews.current.get(old.key) : undefined;
    if (old && preview) {
      URL.revokeObjectURL(preview);
      previews.current.delete(old.key);
    }
    setBedPhotos((prev) => ({ ...prev, [code]: null }));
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
    const bedPhotoMap: BedPhotoMap = Object.fromEntries(bedCodes.map((c) => [c, bedPhotos[c] ?? null]));
    const ok = room
      ? await updateRoom(room.id, input, photos, bedPhotoMap)
      : await createRoom(input, photos, bedPhotoMap);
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
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">Room photos</span>
              <span className="font-label text-[12px] text-light-on-surface-variant tabular-nums">
                {photos.length} / {MAX_PHOTOS}
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                addPhotos(e.target.files);
                e.target.value = '';
              }}
            />
            {photos.length === 0 ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-32 rounded-md border-2 border-dashed border-light-outline-variant bg-light-surface-container-low flex flex-col items-center justify-center gap-1 text-light-on-surface-variant hover:bg-ice-tint cursor-pointer"
              >
                <ImagePlus className="w-7 h-7" aria-hidden="true" />
                <span className="font-label text-[13px] font-semibold">Upload photos</span>
                <span className="font-body text-[12px] px-3 text-center">
                  Pick several at once. JPG, PNG or WebP, up to {MAX_PHOTOS}.
                </span>
              </button>
            ) : (
              <>
                <ul className="grid grid-cols-3 gap-2">
                  {photos.map((item, i) => (
                    <li
                      key={item.key}
                      className="relative aspect-[4/3] rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container"
                    >
                      <img src={srcOf(item)} alt={`Room photo ${i + 1}`} className="w-full h-full object-cover" />
                      {i === 0 && (
                        <span className="absolute top-1 left-1 px-2 py-0.5 rounded-full bg-royal-blue text-white font-label text-[10px] font-semibold">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        disabled={saving}
                        aria-label={`Remove photo ${i + 1}`}
                        className="absolute top-1 right-1 w-7 h-7 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant flex items-center justify-center text-light-error cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                      {photos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => movePhoto(i, -1)}
                            disabled={saving || i === 0}
                            aria-label={`Move photo ${i + 1} earlier`}
                            className="absolute bottom-1 left-1 w-7 h-7 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant flex items-center justify-center text-light-on-surface cursor-pointer disabled:opacity-30 disabled:cursor-default"
                          >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePhoto(i, 1)}
                            disabled={saving || i === photos.length - 1}
                            aria-label={`Move photo ${i + 1} later`}
                            className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant flex items-center justify-center text-light-on-surface cursor-pointer disabled:opacity-30 disabled:cursor-default"
                          >
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <li>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        disabled={saving}
                        className="w-full aspect-[4/3] rounded-md border-2 border-dashed border-light-outline-variant bg-light-surface-container-low flex flex-col items-center justify-center gap-0.5 text-light-on-surface-variant hover:bg-ice-tint cursor-pointer disabled:opacity-50"
                      >
                        <ImagePlus className="w-5 h-5" aria-hidden="true" />
                        <span className="font-label text-[12px] font-semibold">Add</span>
                      </button>
                    </li>
                  )}
                </ul>
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  The first photo is the cover tenants see on the listing. Use the arrows to reorder.
                </p>
              </>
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

          {bedCodes.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                Bedspace photos (optional)
              </span>
              <input
                ref={bedFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (pickingBed.current) setBedPhoto(pickingBed.current, e.target.files?.[0]);
                  pickingBed.current = null;
                  e.target.value = '';
                }}
              />
              <ul className="grid grid-cols-2 min-[480px]:grid-cols-3 gap-2">
                {bedCodes.map((code) => {
                  const item = bedPhotos[code];
                  const src = item ? srcOf(item) : '';
                  return (
                    <li key={code} className="flex flex-col gap-1">
                      <div className="relative aspect-[4/3] rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                        {src ? (
                          <>
                            <img src={src} alt={`Bedspace ${code}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => clearBedPhoto(code)}
                              disabled={saving}
                              aria-label={`Remove photo of bedspace ${code}`}
                              className="absolute top-1 right-1 w-7 h-7 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant flex items-center justify-center text-light-error cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            pickingBed.current = code;
                            bedFileRef.current?.click();
                          }}
                          className={
                            src
                              ? 'absolute bottom-1 right-1 px-2.5 py-1 rounded bg-light-surface-container-lowest/95 border border-light-outline-variant font-label text-[11px] font-semibold cursor-pointer disabled:opacity-50'
                              : 'absolute inset-0 w-full h-full flex flex-col items-center justify-center gap-0.5 text-light-on-surface-variant hover:bg-ice-tint cursor-pointer disabled:opacity-50'
                          }
                        >
                          {src ? (
                            'Change'
                          ) : (
                            <>
                              <ImagePlus className="w-5 h-5" aria-hidden="true" />
                              <span className="font-label text-[12px] font-semibold">Add photo</span>
                            </>
                          )}
                        </button>
                      </div>
                      <span className="inline-flex items-center gap-1 font-label text-[12px] font-semibold text-light-on-surface">
                        <BedDouble className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />
                        Bed {code}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Each bedspace has its own photo, so tenants can see exactly what they are reserving.
              </p>
            </div>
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
