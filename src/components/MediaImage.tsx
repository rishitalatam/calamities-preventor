import {useState} from 'react';
import {Leaf, Recycle} from 'lucide-react';

interface MediaImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  icon?: 'leaf' | 'recycle';
}

export function MediaImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  icon = 'recycle',
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#e7f2ec] to-[#d4e8dd] text-[#155d45] ${className}`}
        role="img"
        aria-label={alt}
      >
        {icon === 'leaf' ? (
          <Leaf className="w-7 h-7 opacity-75" strokeWidth={1.6} />
        ) : (
          <Recycle className="w-7 h-7 opacity-75" strokeWidth={1.6} />
        )}
        {fallbackLabel && (
          <span className="text-xs font-medium text-[#155d45]/90 px-3 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
