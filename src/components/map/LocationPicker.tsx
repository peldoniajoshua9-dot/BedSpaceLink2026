import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import { DEFAULT_CENTER, L, TILE_ATTRIBUTION, TILE_URL, geocode, pinIcon } from './mapUtils';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Search an address, use your location, or click/drag the pin to set a room's position. */
export function LocationPicker({
  value,
  onChange,
  height = 240,
}: {
  value: LatLng | null;
  onChange: (point: LatLng) => void;
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const placeMarker = (lat: number, lng: number, zoomTo?: number) => {
    const map = mapRef.current;
    if (!map) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], { icon: pinIcon(), draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });
      markerRef.current = marker;
    }
    if (zoomTo) map.setView([lat, lng], zoomTo);
    onChangeRef.current({ lat, lng });
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: value ? [value.lat, value.lng] : DEFAULT_CENTER,
      zoom: value ? 16 : 12,
    });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    mapRef.current = map;

    if (value) {
      const marker = L.marker([value.lat, value.lng], { icon: pinIcon(), draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });
      markerRef.current = marker;
    }

    map.on('click', (e: L.LeafletMouseEvent) => placeMarker(e.latlng.lat, e.latlng.lng));
    // The map may be created inside a dialog that is still animating in.
    const timer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // The map is created once; later changes to `value` come from the map itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const found = await geocode(query);
      if (!found) setMessage('No match found. Try a street and city, or click the map to drop a pin.');
      else placeMarker(found.lat, found.lng, 17);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Address search failed.');
    } finally {
      setBusy(false);
    }
  };

  const useMyLocation = () => {
    setMessage(null);
    if (!navigator.geolocation) {
      setMessage('Your browser cannot share its location. Click the map instead.');
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        placeMarker(pos.coords.latitude, pos.coords.longitude, 17);
        setBusy(false);
      },
      () => {
        setMessage('Could not get your location. Allow location access or click the map instead.');
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void search();
            }
          }}
          placeholder="Search an address, e.g. Katipunan Ave, Quezon City"
          aria-label="Search an address"
          className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-[14px] focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void search()}
          disabled={busy}
          aria-label="Search address"
          className="px-3 rounded border border-light-outline-variant text-light-primary hover:bg-ice-tint cursor-pointer disabled:opacity-60"
        >
          <Search className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={useMyLocation}
          disabled={busy}
          aria-label="Use my current location"
          title="Use my current location"
          className="px-3 rounded border border-light-outline-variant text-light-primary hover:bg-ice-tint cursor-pointer disabled:opacity-60"
        >
          <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full rounded-md border border-light-outline-variant overflow-hidden"
        aria-label="Map. Click to place the pin."
      />
      <p className="font-body text-[12px] text-light-on-surface-variant">
        {message ??
          (value
            ? `Pin set at ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}. Drag the pin to adjust.`
            : 'Search an address or click the map to drop a pin.')}
      </p>
    </div>
  );
}
