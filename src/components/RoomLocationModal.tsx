import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import type { Listing } from '../types/bedspace';
import { LocationPicker } from './map/LocationPicker';
import type { LatLng } from './map/LocationPicker';

/** Lets a landlord set or move the map pin of an existing room. */
export function RoomLocationModal({ room, onClose }: { room: Listing; onClose: () => void }) {
  const { updateRoomLocation } = useBedspace();
  const initial: LatLng | null =
    typeof room.latitude === 'number' && typeof room.longitude === 'number'
      ? { lat: room.latitude, lng: room.longitude }
      : null;
  const [point, setPoint] = useState<LatLng | null>(initial);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const save = async () => {
    if (!point) return;
    setSaving(true);
    const ok = await updateRoomLocation(room.id, point.lat, point.lng);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-location-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="room-location-title" className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              Map location
            </h2>
            <p className="font-body text-[13px] text-light-on-surface-variant">{room.title}</p>
          </div>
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

        <LocationPicker value={initial} onChange={setPoint} height={300} />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded border border-light-outline-variant font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-ice-tint cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !point}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-cobalt cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save location'}
          </button>
        </div>
      </div>
    </div>
  );
}
