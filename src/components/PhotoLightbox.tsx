import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface PhotoLightboxProps {
  photos: string[];
  title: string;
  startIndex?: number;
  onClose: () => void;
}

export function PhotoLightbox({ photos, title, startIndex = 0, onClose }: PhotoLightboxProps) {
  const [index, setIndex] = useState(startIndex);
  const count = photos.length;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % count);
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + count) % count);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [count, onClose]);

  if (count === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Photos of ${title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo viewer"
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-light-surface-container-lowest/95 flex items-center justify-center text-light-on-surface hover:bg-ice-tint cursor-pointer"
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>

      <div className="max-w-4xl w-full flex flex-col items-center gap-3">
        <img
          src={photos[index]}
          alt={`${title}, photo ${index + 1} of ${count}`}
          referrerPolicy="no-referrer"
          className="max-h-[75vh] w-auto max-w-full rounded-md object-contain bg-light-surface-container"
        />
        <div className="flex items-center gap-4">
          {count > 1 && (
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + count) % count)}
              aria-label="Previous photo"
              className="w-10 h-10 rounded-full bg-light-surface-container-lowest/95 flex items-center justify-center text-light-on-surface hover:bg-ice-tint cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
          <span className="font-label text-[12px] font-semibold text-light-inverse-on-surface tabular-nums">
            {title} · {index + 1} / {count}
          </span>
          {count > 1 && (
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % count)}
              aria-label="Next photo"
              className="w-10 h-10 rounded-full bg-light-surface-container-lowest/95 flex items-center justify-center text-light-on-surface hover:bg-ice-tint cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>
        {count > 1 && (
          <div className="flex gap-2 overflow-x-auto max-w-full pb-1">
            {photos.map((url, i) => (
              <button
                key={url}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
                className={`w-16 h-12 shrink-0 rounded overflow-hidden border-2 cursor-pointer ${
                  i === index ? 'border-soft-azure' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
