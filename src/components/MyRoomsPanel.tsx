import { useRef, useState } from 'react';
import { ImagePlus, MapPin, Plus } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import { photoProblem } from '../lib/roomPhotos';
import { RoomThumbnail } from './BedspaceFinderView';
import { RoomEditorModal } from './RoomEditorModal';
import { RoomLocationModal } from './RoomLocationModal';
import type { Listing } from '../types/bedspace';

/** The landlord's own rooms: add a room, or change a room's photo. */
export function MyRoomsPanel() {
  const { myListings, updateRoomPhoto, showToast } = useBedspace();
  const [adding, setAdding] = useState(false);
  const [locating, setLocating] = useState<Listing | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<string | null>(null);

  const onFile = async (file: File | undefined) => {
    const roomId = targetRef.current;
    if (!file || !roomId) return;
    const problem = photoProblem(file);
    if (problem) {
      showToast(problem);
      return;
    }
    setBusyId(roomId);
    await updateRoomPhoto(roomId, file);
    setBusyId(null);
  };

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-[18px] leading-[24px] font-semibold text-light-on-surface">My rooms</h2>
          <p className="font-body text-[13px] leading-[18px] text-light-on-surface-variant">
            What tenants see in the Bedspace Finder, including each room&apos;s photo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-deep-cobalt cursor-pointer"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          Add room
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {myListings.length === 0 ? (
        <div className="p-8 text-center flex flex-col items-center gap-3">
          <p className="font-body text-[14px] text-light-on-surface-variant">
            You haven&apos;t listed a room yet. Add one with a photo so tenants can find and reserve a bed.
          </p>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="px-4 py-2 rounded border border-light-outline-variant font-label text-[14px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer"
          >
            Add your first room
          </button>
        </div>
      ) : (
        <ul className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myListings.map((room) => (
            <li key={room.id} className="rounded-md border border-light-outline-variant overflow-hidden flex flex-col">
              <div className="h-36 bg-light-surface-container-low relative">
                <RoomThumbnail listing={room} />
                {room.hidden && (
                  <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-[11px] font-semibold">
                    Hidden from tenants by admin
                  </span>
                )}
              </div>
              <div className="p-3 flex flex-col gap-2 flex-1">
                <div>
                  <span className="block font-headline text-[15px] font-semibold text-light-on-surface">{room.title}</span>
                  <span className="block font-body text-[13px] text-light-on-surface-variant">{room.location}</span>
                </div>
                <span className="font-body text-[13px] text-light-on-surface-variant tabular-nums">
                  ₱{room.rate.toLocaleString()}/mo · {room.beds.length} bedspaces
                </span>
                <button
                  type="button"
                  onClick={() => setLocating(room)}
                  className="inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded border border-light-outline-variant font-label text-[12px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer"
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  {typeof room.latitude === 'number' ? 'Edit map pin' : 'Set map pin'}
                </button>
                <button
                  type="button"
                  disabled={busyId === room.id}
                  onClick={() => {
                    targetRef.current = room.id;
                    fileRef.current?.click();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded border border-light-outline-variant font-label text-[12px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  {busyId === room.id ? 'Uploading…' : room.image ? 'Change photo' : 'Upload photo'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding && <RoomEditorModal onClose={() => setAdding(false)} />}
      {locating && <RoomLocationModal room={locating} onClose={() => setLocating(null)} />}
    </section>
  );
}
