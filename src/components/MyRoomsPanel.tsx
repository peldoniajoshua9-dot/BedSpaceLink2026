import { useState } from 'react';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import type { Listing } from '../types/bedspace';
import { PhotoCountBadge, RoomThumbnail } from './BedspaceFinderView';
import { RoomEditorModal } from './RoomEditorModal';
import { ConfirmDialog } from './admin/ui';

/** The landlord's own rooms: add, edit (photo, details, bedspaces, map pin) and delete. */
export function MyRoomsPanel() {
  const { myListings, deleteRoom } = useBedspace();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState<Listing | null>(null);

  return (
    <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-[18px] leading-[24px] font-semibold text-light-on-surface">My rooms</h2>
          <p className="font-body text-[13px] leading-[18px] text-light-on-surface-variant">
            What tenants see in the Bedspace Finder, including each room&apos;s photos and map pin.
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

      {myListings.length === 0 ? (
        <div className="p-8 text-center flex flex-col items-center gap-3">
          <p className="font-body text-[14px] text-light-on-surface-variant">
            You haven&apos;t listed a room yet. Add one with photos so tenants can find and reserve a bed.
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
          {myListings.map((room) => {
            const hasPin = typeof room.latitude === 'number' && typeof room.longitude === 'number';
            return (
              <li key={room.id} className="rounded-md border border-light-outline-variant overflow-hidden flex flex-col">
                <div className="h-36 bg-light-surface-container-low relative">
                  <RoomThumbnail listing={room} />
                  <PhotoCountBadge count={room.photos.length} />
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
                    ₱{room.rate.toLocaleString()}/mo · {room.beds.length} bedspace{room.beds.length === 1 ? '' : 's'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-label text-[11px] font-semibold ${
                      hasPin ? 'text-light-success' : 'text-light-on-surface-variant'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    {hasPin ? 'On the map' : 'No map pin yet'}
                  </span>
                  <div className="mt-auto flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(room)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded border border-light-outline-variant font-label text-[12px] font-semibold text-light-primary hover:bg-ice-tint cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(room)}
                      aria-label={`Delete ${room.title}`}
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {adding && <RoomEditorModal onClose={() => setAdding(false)} />}
      {editing && <RoomEditorModal room={editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this room?"
        message={
          deleting
            ? `${deleting.title} and all its bedspaces will be removed. Rooms with reserved or occupied beds can't be deleted. Existing invoices and receipts are kept.`
            : ''
        }
        confirmLabel="Delete room"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteRoom(deleting.id);
          setDeleting(null);
        }}
      />
    </section>
  );
}
