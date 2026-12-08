import { useState } from 'react';
import { BedDouble } from 'lucide-react';
import { FramedPhoto } from './FramedPhoto';

/** A bedspace's own photo in the parent's fixed frame, or a placeholder when it has none (or fails to load). */
export function BedPhoto({ src, code, compact = false }: { src?: string; code: string; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-light-on-surface-variant">
        <BedDouble className={compact ? 'w-5 h-5' : 'w-6 h-6'} aria-hidden="true" />
        {!compact && <span className="font-label text-[11px]">No photo yet</span>}
      </div>
    );
  }
  return <FramedPhoto src={src} alt={`Bedspace ${code}`} onError={() => setFailed(true)} />;
}
