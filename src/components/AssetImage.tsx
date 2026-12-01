import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface AssetImageProps {
  src: string | null;
  alt: string;
  className?: string;
  pixelated?: boolean;
  fallbackLabel?: string;
}

export function AssetImage({
  src,
  alt,
  className = '',
  pixelated = false,
  fallbackLabel,
}: AssetImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 rounded-md border border-slate-800 bg-slate-950/90 p-4 text-center text-xs text-slate-400 ${className}`}
      >
        <ImageOff className="h-5 w-5 text-red-400/80" aria-hidden="true" />
        <span>{fallbackLabel ?? alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${pixelated ? 'pixelated' : ''} ${className}`}
    />
  );
}
