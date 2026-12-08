import { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, Check, Images, List as ListIcon, Map as MapIcon, MapPin, Search, Sun } from 'lucide-react';
import { useBedspace } from '../context/BedspaceContext';
import type { Listing, RoommatePref } from '../types/bedspace';
import { BedPhoto } from './BedPhoto';
import { FramedPhoto } from './FramedPhoto';
import { ReservationModal } from './Modals';
import { RoomDetailModal } from './RoomDetailModal';
import { ListingsMap } from './map/ListingsMap';

const PREF_OPTIONS: { id: RoommatePref; label: string }[] = [
  { id: 'quiet', label: 'Quiet study hours' },
  { id: 'nonsmoking', label: 'Non-smoking' },
  { id: 'early', label: 'Early riser' },
];

export function RoomThumbnail({ listing }: { listing: Listing }) {
  // Try the main photo, then the backup photo, then a placeholder.
  const sources = [listing.image, listing.fallbackImage].filter((src) => src && src.trim() !== '');
  const [index, setIndex] = useState(0);

  if (index >= sources.length) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-ice-tint via-light-surface-container-low to-light-surface-variant flex flex-col items-center justify-center gap-1.5 px-4 text-center">
        <BedDouble className="w-8 h-8 text-deep-cobalt/70" aria-hidden="true" />
        <span className="font-headline text-[13px] font-semibold text-deep-cobalt">
          {listing.title}
        </span>
      </div>
    );
  }

  return (
    <FramedPhoto
      key={sources[index]}
      src={sources[index]}
      alt={listing.title}
      eager
      onError={() => setIndex((i) => i + 1)}
    />
  );
}

/** "5 photos" pill shown on a listing card when the room has more than one photo. */
export function PhotoCountBadge({ count }: { count: number }) {
  if (count < 2) return null;
  return (
    <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-lowest/95 text-light-on-surface border border-light-outline-variant font-label text-[11px] font-semibold tabular-nums">
      <Images className="w-3.5 h-3.5" aria-hidden="true" />
      {count} photos
    </span>
  );
}

export function BedspaceFinderView() {
  const { listings, activePrefs, togglePref, selectListingBed } = useBedspace();
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [mapFocus, setMapFocus] = useState<{ id: string; n: number } | null>(null);
  const mapTopRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [policyFilter, setPolicyFilter] = useState('all');
  const [maxRate, setMaxRate] = useState('99999');
  const [activeBooking, setActiveBooking] = useState<{
    listing: Listing;
    bedId: string;
  } | null>(null);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const budget = Number(maxRate);
    return listings.filter((item) => {
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.amenities.toLowerCase().includes(q);
      const matchesPolicy = policyFilter === 'all' || item.policy === policyFilter;
      const matchesRate = item.rate <= budget;
      return matchesQuery && matchesPolicy && matchesRate;
    });
  }, [listings, maxRate, policyFilter, searchQuery]);

  // After "View on map", bring the map into view (matters on phones, where the list is long).
  useEffect(() => {
    if (mapFocus && viewMode === 'map') {
      mapTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [mapFocus, viewMode]);

  const computeMatch = (item: Listing) => {
    let score = item.baseMatch;
    item.tags.forEach((tag) => {
      if (activePrefs.includes(tag)) score += 4;
    });
    return Math.min(score, 98);
  };

  return (
    <div className="p-4 sm:p-6 pb-24 max-w-[1280px] w-full mx-auto flex flex-col gap-4 sm:gap-6">
      {/* Tenant Preference & Search Filter Bar */}
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 items-end">
          <label className="flex flex-col gap-1.5 col-span-2">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Search location or residence
            </span>
            <div className="relative flex items-center">
              <Search
                aria-hidden="true"
                className="w-[18px] h-[18px] text-light-outline absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, location or amenity"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3 py-2 text-[14px] text-light-on-surface placeholder:text-light-outline focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Room policy
            </span>
            <select
              value={policyFilter}
              onChange={(e) => setPolicyFilter(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[14px] text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            >
              <option value="all">All policies</option>
              <option value="Female-only">Female-only</option>
              <option value="Male-only">Male-only</option>
              <option value="Co-ed">Co-ed</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Max monthly rate
            </span>
            <select
              value={maxRate}
              onChange={(e) => setMaxRate(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[14px] text-light-on-surface focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            >
              <option value="99999">Any budget</option>
              <option value="4000">Up to ₱4,000/mo</option>
              <option value="4500">Up to ₱4,500/mo</option>
              <option value="5500">Up to ₱5,500/mo</option>
            </select>
          </label>
        </div>

        {/* Roommate Compatibility Preferences */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              My roommate preferences:
            </span>
            {PREF_OPTIONS.map((pref) => {
              const active = activePrefs.includes(pref.id);
              return (
                <button
                  key={pref.id}
                  type="button"
                  onClick={() => togglePref(pref.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 sm:py-1 rounded-full border font-label text-[11px] font-semibold cursor-pointer transition-colors duration-150 whitespace-nowrap ${
                    active
                      ? 'bg-ice-tint text-deep-cobalt border-soft-azure'
                      : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:border-royal-blue'
                  }`}
                >
                  {active ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {pref.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant tabular-nums">
              Showing {filteredListings.length} verified listing
              {filteredListings.length === 1 ? '' : 's'}
            </span>
            <div role="group" aria-label="View mode" className="inline-flex rounded border border-light-outline-variant overflow-hidden">
              {([
                { id: 'list', label: 'List', Icon: ListIcon },
                { id: 'map', label: 'Map', Icon: MapIcon },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  aria-pressed={viewMode === id}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1 font-label text-[12px] font-semibold cursor-pointer ${
                    viewMode === id
                      ? 'bg-ice-tint text-deep-cobalt'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Listings Grid */}
      {listings.length === 0 ? (
        <section className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center flex flex-col items-center gap-3">
          <p className="font-headline text-[20px] font-semibold text-light-on-surface">
            No bedspaces listed yet
          </p>
          <p className="font-body text-[14px] text-light-on-surface-variant">
            Verified landlords' listings will appear here as soon as they are published.
          </p>
        </section>
      ) : filteredListings.length === 0 ? (
        <section className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center flex flex-col items-center gap-3">
          <p className="font-headline text-[20px] font-semibold text-light-on-surface">
            No bedspaces match those filters
          </p>
          <p className="font-body text-[14px] text-light-on-surface-variant">
            Increase your max monthly rate or clear the search query.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setPolicyFilter('all');
              setMaxRate('99999');
            }}
            className="px-4 py-2 rounded border border-light-outline-variant text-light-primary hover:bg-ice-tint font-label text-[14px] font-semibold cursor-pointer"
          >
            Reset filters
          </button>
        </section>
      ) : viewMode === 'map' ? (
        <div ref={mapTopRef} className="scroll-mt-4">
        <ListingsMap
          focus={mapFocus}
          listings={filteredListings}
          onReserve={(listing) => {
            const bed = listing.beds.find((b) => b.status === 'Available');
            if (bed) setActiveBooking({ listing, bedId: bed.id });
          }}
        />
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 items-stretch">
          {filteredListings.map((item) => {
            const matchPct = computeMatch(item);
            const availCount = item.beds.filter((b) => b.status === 'Available').length;
            const selectedObj = item.beds.find(
              (b) => b.id === item.selectedBed && b.status === 'Available'
            );

            return (
              <article
                key={item.id}
                className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between h-full"
              >
                <div>
                  <div className="relative h-44 bg-light-surface-container">
                    <RoomThumbnail listing={item} />
                    <button
                      type="button"
                      onClick={() => setDetailId(item.id)}
                      aria-label={`View details for ${item.title}`}
                      className="absolute inset-0 w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-royal-blue"
                    />
                    <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-ice-tint text-deep-cobalt border border-soft-azure font-label text-[11px] font-semibold tabular-nums">
                      {matchPct}% Roommate Match
                    </span>
                    <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-full bg-light-surface-container-lowest/95 text-light-on-surface font-label text-[11px] font-semibold border border-light-outline-variant">
                      {item.policy}
                    </span>
                    <PhotoCountBadge count={item.photos.length} />
                  </div>

                  <div className="p-4 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-headline text-[16px] leading-[22px] font-semibold text-light-on-surface">
                          <button
                            type="button"
                            onClick={() => setDetailId(item.id)}
                            className="text-left hover:text-light-primary hover:underline cursor-pointer"
                          >
                            {item.title}
                          </button>
                        </h2>
                        <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
                          {item.location}
                        </p>
                        {typeof item.latitude === 'number' && typeof item.longitude === 'number' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode('map');
                              setMapFocus({ id: item.id, n: Date.now() });
                            }}
                            className="mt-1 inline-flex items-center gap-1 py-1 font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            View on map
                          </button>
                        ) : (
                          <span className="mt-1 block font-label text-[11px] text-light-on-surface-variant">
                            No map pin yet
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[13px] font-medium tabular-nums text-deep-cobalt bg-ice-tint px-2.5 py-1 rounded-full shrink-0">
                        ₱{item.rate.toLocaleString()}/mo
                      </span>
                    </div>

                    <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
                      {item.amenities}
                    </p>
                    <button
                      type="button"
                      onClick={() => setDetailId(item.id)}
                      className="self-start inline-flex items-center gap-1 py-1 font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer"
                    >
                      View details
                    </button>

                    <div className="pt-2 border-t border-light-outline-variant">
                      <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant mb-2">
                        Individual bedspaces ({availCount} available)
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {item.beds.map((bed) => {
                          const available = bed.status === 'Available';
                          const isSelected = available && item.selectedBed === bed.id;
                          const tile = (
                            <>
                              <span className={`block aspect-[4/3] w-full overflow-hidden bg-light-surface-container-low ${available ? '' : 'opacity-50'}`}>
                                <BedPhoto src={bed.photo} code={bed.label} compact />
                              </span>
                              <span
                                className={`block px-1.5 py-1 font-label text-[11px] font-semibold truncate ${
                                  isSelected ? 'bg-ice-tint text-deep-cobalt' : 'text-light-on-surface-variant'
                                }`}
                              >
                                {bed.label}
                                {available ? '' : ` · ${bed.status}`}
                              </span>
                            </>
                          );
                          const frame = `min-w-0 rounded border overflow-hidden text-left ${
                            isSelected ? 'border-royal-blue ring-1 ring-royal-blue' : 'border-light-outline-variant'
                          }`;
                          return available ? (
                            <button
                              key={bed.id}
                              type="button"
                              onClick={() => selectListingBed(item.id, bed.id)}
                              aria-pressed={isSelected}
                              aria-label={`Select bedspace ${bed.label}`}
                              className={`${frame} bg-light-surface-container-lowest cursor-pointer hover:border-royal-blue transition-colors duration-150`}
                            >
                              {tile}
                            </button>
                          ) : (
                            <div key={bed.id} className={`${frame} bg-light-surface-container cursor-not-allowed`} aria-label={`Bedspace ${bed.label}, ${bed.status}`}>
                              {tile}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <footer className="p-4 pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-light-surface-container-low">
                  <span className="font-mono text-[12px] font-medium tabular-nums text-light-on-surface-variant">
                    Deposit: ₱{item.deposit.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    disabled={!selectedObj}
                    onClick={() => {
                      if (selectedObj) {
                        setActiveBooking({ listing: item, bedId: selectedObj.id });
                      }
                    }}
                    className={`px-4 py-2.5 sm:py-2 rounded font-label text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap ${
                      selectedObj
                        ? 'bg-light-primary text-light-on-primary hover:bg-deep-cobalt cursor-pointer'
                        : 'bg-light-surface-container-highest text-light-on-surface-variant cursor-not-allowed'
                    }`}
                  >
                    {selectedObj ? `Reserve ${selectedObj.id}` : 'No bed selected'}
                  </button>
                </footer>
              </article>
            );
          })}
        </section>
      )}

      <RoomDetailModal
        listing={listings.find((l) => l.id === detailId) ?? null}
        matchPct={(() => {
          const l = listings.find((x) => x.id === detailId);
          return l ? computeMatch(l) : 0;
        })()}
        activePrefs={activePrefs}
        onClose={() => setDetailId(null)}
        onReserve={(listing, bedId) => {
          setDetailId(null);
          setActiveBooking({ listing, bedId });
        }}
        onViewOnMap={(listing) => {
          setDetailId(null);
          setViewMode('map');
          setMapFocus({ id: listing.id, n: Date.now() });
        }}
      />

      <ReservationModal
        booking={activeBooking}
        onClose={() => setActiveBooking(null)}
      />
    </div>
  );
}
