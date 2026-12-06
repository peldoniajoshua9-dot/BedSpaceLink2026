import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './map.css';

export { L };

/** Centre of the map when nothing is pinned yet (Metro Manila). */
export const DEFAULT_CENTER: [number, number] = [14.5995, 120.9842];

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** A blue map pin drawn with inline SVG, so no image files are needed. */
export function pinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'bsl-pin',
    html:
      '<svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M16 0C7.2 0 0 7 0 15.7 0 27 16 40 16 40s16-13 16-24.3C32 7 24.8 0 16 0z" fill="#0D47A1"/>' +
      '<circle cx="16" cy="15.5" r="6" fill="#fff"/></svg>',
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -36],
  });
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  label: string;
}

/** Looks up an address in the Philippines using OpenStreetMap's free search. */
export async function geocode(query: string): Promise<GeocodeResult | null> {
  const q = query.trim();
  if (q.length < 3) return null;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ph&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Address search is unavailable right now.');
  const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!data.length) return null;
  return { lat: Number(data[0].lat), lng: Number(data[0].lon), label: data[0].display_name };
}
