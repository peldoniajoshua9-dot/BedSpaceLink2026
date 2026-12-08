interface Props {
  src: string;
  alt: string;
  eager?: boolean;
  onError?: () => void;
}

/**
 * Shows a whole photo inside whatever fixed-size frame its parent gives it (the parent sets the
 * size). Portrait, landscape and low-resolution photos all fit without cropping; the leftover
 * space is filled with a soft blurred copy of the same photo, so every frame looks uniform.
 */
export function FramedPhoto({ src, alt, eager = false, onError }: Props) {
  return (
    <div className="relative w-full h-full overflow-hidden bg-light-surface-container">
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-70"
      />
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={onError}
        className="relative w-full h-full object-contain"
      />
    </div>
  );
}
