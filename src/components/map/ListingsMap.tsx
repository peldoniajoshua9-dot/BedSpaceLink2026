import { useEffect, useRef } from 'react';
import type { Listing } from '../../types/bedspace';
import { DEFAULT_CENTER, L, TILE_ATTRIBUTION, TILE_URL, pinIcon } from './mapUtils';

function buildPopup(listing: Listing, onReserve: (l: Listing) => void): HTMLElement {
  const free = listing.beds.filter((b) => b.status === 'Available').length;
  const root = document.createElement('div');
  root.style.minWidth = '190px';
  root.style.display = 'flex';
  root.style.flexDirection = 'column';
  root.style.gap = '4px';

  // textContent (never innerHTML): room names and locations are typed by landlords.
  const title = document.createElement('strong');
  title.textContent = listing.title;
  title.style.fontSize = '14px';

  const where = document.createElement('span');
  where.textContent = listing.location;
  where.style.fontSize = '12px';
  where.style.color = '#555';

  const info = document.createElement('span');
  info.textContent = `₱${listing.rate.toLocaleString()}/mo · ${free} bed${free === 1 ? '' : 's'} free · ${listing.policy}`;
  info.style.fontSize = '12px';

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = free > 0 ? 'Reserve a bed' : 'No beds available';
  button.disabled = free === 0;
  button.style.cssText =
    'margin-top:6px;padding:6px 10px;border-radius:4px;border:0;font-weight:600;font-size:12px;' +
    (free > 0 ? 'background:#005DAC;color:#fff;cursor:pointer;' : 'background:#e0e0e0;color:#777;cursor:not-allowed;');
  button.addEventListener('click', () => onReserve(listing));

  const nodes: HTMLElement[] = [title, where, info, button];
  if (typeof listing.latitude === 'number' && typeof listing.longitude === 'number') {
    const directions = document.createElement('a');
    directions.href = `https://www.google.com/maps/search/?api=1&query=${listing.latitude},${listing.longitude}`;
    directions.target = '_blank';
    directions.rel = 'noopener noreferrer';
    directions.textContent = 'Get directions';
    directions.style.cssText = 'margin-top:2px;font-size:12px;font-weight:600;color:#005DAC;text-decoration:underline;';
    nodes.push(directions);
  }
  root.append(...nodes);
  return root;
}

/** Shows every listing that has a map pin. Clicking a pin opens a summary with a Reserve button. */
export function ListingsMap({
  listings,
  onReserve,
  focus,
}: {
  listings: Listing[];
  onReserve: (listing: Listing) => void;
  /** Zoom to this listing's pin and open its popup. Change `n` to re-trigger for the same listing. */
  focus?: { id: string; n: number } | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const onReserveRef = useRef(onReserve);
  onReserveRef.current = onReserve;

  const pinned = listings.filter((l) => typeof l.latitude === 'number' && typeof l.longitude === 'number');

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { center: DEFAULT_CENTER, zoom: 11 });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    const points: L.LatLngTuple[] = [];
    pinned.forEach((l) => {
      const at: L.LatLngTuple = [l.latitude as number, l.longitude as number];
      points.push(at);
      const marker = L.marker(at, { icon: pinIcon(), title: l.title })
        .bindPopup(buildPopup(l, (x) => onReserveRef.current(x)))
        .addTo(layer);
      markersRef.current.set(l.id, marker);
    });
    if (points.length === 1) map.setView(points[0], 15);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16 });
  }, [pinned.map((l) => `${l.id}:${l.latitude}:${l.longitude}:${l.beds.filter((b) => b.status === 'Available').length}`).join('|')]);

  // Runs after the pins are drawn (effects run in order), so the marker exists.
  useEffect(() => {
    if (!focus) return;
    const timer = window.setTimeout(() => {
      const map = mapRef.current;
      const marker = markersRef.current.get(focus.id);
      if (!map || !marker) return;
      map.invalidateSize();
      map.setView(marker.getLatLng(), 17, { animate: true });
      marker.openPopup();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [focus]);

  const missing = listings.length - pinned.length;

  return (
    <section className="flex flex-col gap-2">
      <div className="relative">
        <div
          ref={containerRef}
          className="w-full h-[60dvh] min-h-[320px] max-h-[480px] sm:h-[480px] rounded-md border border-light-outline-variant overflow-hidden"
          aria-label="Map of available rooms"
        />
        {pinned.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
            <p className="max-w-xs text-center rounded-md bg-light-surface-container-lowest/95 border border-light-outline-variant px-4 py-3 font-body text-[14px] text-light-on-surface-variant" style={{ zIndex: 1000 }}>
              None of these rooms have a map pin yet. Switch to the list view to browse them.
            </p>
          </div>
        )}
      </div>
      <p className="font-body text-[12px] text-light-on-surface-variant">
        {pinned.length} of {listings.length} room{listings.length === 1 ? '' : 's'} on the map
        {missing > 0 ? `. ${missing} without a pin appear in the list view.` : '.'}
      </p>
    </section>
  );
}
