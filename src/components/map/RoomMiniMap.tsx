import { useEffect, useRef } from 'react';
import { L, TILE_ATTRIBUTION, TILE_URL, pinIcon } from './mapUtils';

/** A small map showing one room's pin. Scroll-zoom is off so it never hijacks page scrolling. */
export function RoomMiniMap({ latitude, longitude, title }: { latitude: number; longitude: number; title: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, {
      center: [latitude, longitude],
      zoom: 16,
      scrollWheelZoom: false,
      // On phones a draggable map traps the finger and stops the dialog from scrolling.
      dragging: !L.Browser.mobile,
    });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    L.marker([latitude, longitude], { icon: pinIcon(), title }).addTo(map);
    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
    };
  }, [latitude, longitude, title]);

  return (
    <div
      ref={ref}
      className="w-full h-48 sm:h-56 rounded-md border border-light-outline-variant overflow-hidden"
      aria-label={`Map showing where ${title} is`}
    />
  );
}
