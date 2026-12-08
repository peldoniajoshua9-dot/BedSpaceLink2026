import { useEffect } from 'react';
import { BedDouble, Check, ExternalLink, MapPin, X } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import type { Listing, RoommatePref } from '../types/bedspace';
import { RoomThumbnail } from './BedspaceFinderView';
import { RoomMiniMap } from './map/RoomMiniMap';

const PREF_LABEL: Record<RoommatePref, string> = {
  quiet: 'Quiet study hours',
  nonsmoking: 'Non-smoking',
  early: 'Early riser',
};

interface Props {
  listing: Listing | null;
  matchPct: number;
  activePrefs: RoommatePref[];
  onClose: () => void;
  onReserve: (listing: Listing, bedId: string) => void;
  onViewOnMap: (listing: Listing) => void;
}

export function RoomDetailModal({ listing, matchPct, activePrefs, onClose, onReserve, onViewOnMap }: Props) {
  const { selectListingBed } = useBedspace();

  useEffect(() => {
    if (!listing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // keep the page behind from scrolling
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [listing?.id, onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!listing) return null;

  const availCount = listing.beds.filter((b) => b.status === 'Available').length;
  const selected = listing.beds.find((b) => b.id === listing.selectedBed && b.status === 'Available');
  const amenities = listing.amenities
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  const hasPin = typeof listing.latitude === 'number' && typeof listing.longitude === 'number';

  return (
    <div
      className="fixed inset-0 z-40 bg-light-scrim/40 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl my-auto rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl overflow-hidden">
        {/* Photo */}
        <div className="relative h-52 sm:h-72 bg-light-surface-container">
          <RoomThumbnail listing={listing} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-ice-tint cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="absolute bottom-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full bg-ice-tint text-deep-cobalt border border-soft-azure font-label text-[11px] font-semibold tabular-nums">
            {matchPct}% Roommate Match
          </span>
          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-light-surface-container-lowest/95 text-light-on-surface font-label text-[11px] font-semibold border border-light-outline-variant">
            {listing.policy}
          </span>
        </div>

        <div className="p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 id="room-detail-title" className="font-headline text-[20px] leading-[26px] sm:text-[24px] sm:leading-[30px] font-semibold text-light-on-surface">
              {listing.title}
            </h2>
            <p className="mt-0.5 inline-flex items-start gap-1 font-body text-[14px] leading-[20px] text-light-on-surface-variant">
              <MapPin className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              {listing.location}
            </p>
          </div>

          {/* Key facts */}
          <dl className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: 'Monthly rate', value: `₱${listing.rate.toLocaleString()}` },
              { label: 'Deposit', value: `₱${listing.deposit.toLocaleString()}` },
              { label: 'Beds free', value: `${availCount} of ${listing.beds.length}` },
            ].map((f) => (
              <div key={f.label} className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3 min-w-0">
                <dt className="font-label text-[11px] font-semibold text-light-on-surface-variant">{f.label}</dt>
                <dd className="font-mono text-[14px] sm:text-[15px] font-medium tabular-nums text-deep-cobalt truncate">{f.value}</dd>
              </div>
            ))}
          </dl>

          {/* Amenities */}
          {amenities.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="font-headline text-[15px] font-semibold text-light-on-surface">What's included</h3>
              <ul className="flex flex-wrap gap-1.5">
                {amenities.map((a) => (
                  <li key={a} className="px-2.5 py-1 rounded-full bg-ice-tint text-deep-cobalt font-label text-[12px] font-semibold">
                    {a}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* House rules */}
          <section className="flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-light-on-surface">House rules</h3>
            {listing.tags.length === 0 ? (
              <p className="font-body text-[14px] text-light-on-surface-variant">No special house rules listed.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {listing.tags.map((t) => {
                  const matches = activePrefs.includes(t);
                  return (
                    <li
                      key={t}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-label text-[12px] font-semibold ${
                        matches
                          ? 'bg-light-success-container text-light-on-success-container border-light-success'
                          : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant'
                      }`}
                    >
                      {matches && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      {PREF_LABEL[t] ?? t}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Bedspaces */}
          <section className="flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-light-on-surface">Bedspaces</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {listing.beds.map((bed) => {
                if (bed.status !== 'Available') {
                  return (
                    <div
                      key={bed.id}
                      className="p-3 rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface-variant flex items-center gap-2 min-w-0"
                    >
                      <BedDouble className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="font-label text-[12px] font-semibold truncate">
                        {bed.label} · {bed.status}
                      </span>
                    </div>
                  );
                }
                const isSelected = listing.selectedBed === bed.id;
                return (
                  <button
                    key={bed.id}
                    type="button"
                    onClick={() => selectListingBed(listing.id, bed.id)}
                    aria-pressed={isSelected}
                    className={`p-3 rounded border flex items-center gap-2 min-w-0 text-left cursor-pointer transition-colors duration-150 ${
                      isSelected
                        ? 'border-royal-blue bg-ice-tint text-deep-cobalt'
                        : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-royal-blue'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <BedDouble className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-label text-[12px] font-semibold truncate">{bed.label} · Available</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Location */}
          <section className="flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-light-on-surface">Where it is</h3>
            {hasPin ? (
              <>
                <RoomMiniMap latitude={listing.latitude as number} longitude={listing.longitude as number} title={listing.title} />
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  <button
                    type="button"
                    onClick={() => onViewOnMap(listing)}
                    className="inline-flex items-center gap-1 py-1 font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                    See it on the full map
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${listing.latitude},${listing.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 py-1 font-label text-[13px] font-semibold text-light-primary hover:underline"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    Get directions
                  </a>
                </div>
              </>
            ) : (
              <p className="font-body text-[14px] text-light-on-surface-variant">
                The landlord hasn't placed a map pin for this room yet. Address: {listing.location}
              </p>
            )}
          </section>

          {/* Reserve */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-4 border-t border-light-outline-variant [&>button]:w-full sm:[&>button]:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-[14px] font-semibold cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => selected && onReserve(listing, selected.id)}
              className={`px-6 py-2.5 rounded font-label text-[14px] font-semibold transition-colors duration-150 ${
                selected
                  ? 'bg-light-primary text-light-on-primary hover:bg-deep-cobalt cursor-pointer'
                  : 'bg-light-surface-container-highest text-light-on-surface-variant cursor-not-allowed'
              }`}
            >
              {selected ? `Reserve ${selected.id}` : availCount > 0 ? 'Pick a bedspace' : 'No beds available'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
