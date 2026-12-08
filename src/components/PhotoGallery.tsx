import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Listing } from '../types/bedspace';
import { RoomThumbnail } from './BedspaceFinderView';

interface Props {
  listing: Listing;
  /** Overlays drawn on top of the photo (close button, badges). */
  children?: ReactNode;
  /** Tailwind height classes for the main photo area. */
  heightClass?: string;
}

/**
 * Swipeable gallery for tenants: swipe (phones), arrow buttons or the left/right keys,
 * plus a thumbnail strip. Falls back to the single-photo view when a room has no usable photos.
 */
export function PhotoGallery({ listing, children, heightClass = 'h-64 sm:h-[26rem]' }: Props) {
  const [broken, setBroken] = useState<string[]>([]);
  const photos = listing.photos.filter((url) => url && !broken.includes(url));
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = photos.length;
  const current = Math.min(index, Math.max(count - 1, 0));

  const goTo = useCallback(
    (i: number) => {
      const el = scroller.current;
      if (!el || count === 0) return;
      const target = (i + count) % count;
      el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' });
      setIndex(target);
    },
    [count]
  );

  // Left / right arrow keys move through the photos.
  useEffect(() => {
    if (count < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goTo(current - 1);
      if (e.key === 'ArrowRight') goTo(current + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, current, goTo]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [zoomed]);

  // Keep the active thumbnail visible in its strip.
  useEffect(() => {
    thumbs.current[current]?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }, [current]);

  if (count === 0) {
    return (
      <div className={`relative bg-light-surface-container ${heightClass}`}>
        <RoomThumbnail listing={listing} />
        {children}
      </div>
    );
  }

  return (
    <div>
      <div className={`relative bg-light-surface-container ${heightClass}`}>
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.clientWidth > 0) setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex h-full overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-roledescription="carousel"
          aria-label={`Photos of ${listing.title}`}
        >
          {photos.map((url, i) => (
            <div
              key={url}
              className="w-full h-full shrink-0 snap-center"
              role="group"
              aria-roledescription="slide"
              aria-label={`Photo ${i + 1} of ${count}`}
            >
              <button
                type="button"
                onClick={() => setZoomed(true)}
                aria-label="View photo full screen"
                className="block w-full h-full bg-black cursor-zoom-in"
              >
                <img
                  src={url}
                  alt={`${listing.title}, photo ${i + 1}`}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBroken((prev) => [...prev, url])}
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </button>
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-ice-tint cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goTo(current + 1)}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-ice-tint cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
            <span
              aria-live="polite"
              className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant font-label text-[11px] font-semibold tabular-nums text-light-on-surface"
            >
              {current + 1} / {count}
            </span>
          </>
        )}
        {children}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-black flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Full-size photo"
          onClick={() => setZoomed(false)}
        >
          <img
            src={photos[current]}
            alt={`${listing.title}, photo ${current + 1}`}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain"
          />
          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="Close full-size photo"
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center text-black cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(current - 1);
                }}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 flex items-center justify-center text-black cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(current + 1);
                }}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 flex items-center justify-center text-black cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" aria-hidden="true" />
              </button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-white/90 font-label text-[12px] font-semibold tabular-nums text-black">
                {current + 1} / {count}
              </span>
            </>
          )}
        </div>
      )}

      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto p-2 bg-light-surface-container-low border-b border-light-outline-variant [scrollbar-width:thin]">
          {photos.map((url, i) => (
            <button
              key={url}
              ref={(el) => {
                thumbs.current[i] = el;
              }}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === current}
              className={`shrink-0 w-16 h-12 rounded overflow-hidden border-2 cursor-pointer ${
                i === current ? 'border-royal-blue' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
