import { useEffect } from 'react';
import { X } from 'lucide-react';

/** Full-screen view of one photo. Click anywhere, press Escape, or use the close button to leave. */
export function PhotoViewer({ src, label, onClose }: { src: string; label: string; onClose: () => void }) {
  useEffect(() => {
    // Capture phase, so Escape closes only the viewer and not the dialog behind it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
    >
      <img src={src} alt={label} referrerPolicy="no-referrer" className="max-w-full max-h-full object-contain" />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close full-size photo"
        className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center text-black cursor-pointer"
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );
}
