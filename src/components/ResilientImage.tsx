import { useEffect, useState } from 'react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackCode?: string;
  branch?: string;
  priority?: boolean;
}

const BRANCH_DISPLAY_NAMES: Record<string, string> = {
  app: "Himara App's",
  kiosque: 'Himara Kiosque',
  evenement: 'Himara Événement',
  emplois: 'Himara Emplois',
};

export function ResilientImage({
  src = '',
  alt,
  className = '',
  fallbackTitle = 'Himara Render',
  fallbackCode,
  branch,
  priority = false,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);
  const cleanSrc = src.trim();

  useEffect(() => {
    setHasError(false);
  }, [cleanSrc]);

  if (!cleanSrc || hasError) {
    const monogram =
      fallbackCode?.trim().slice(0, 3).toUpperCase() ||
      fallbackTitle
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase() ||
      'HR';
    const branchLabel = branch ? BRANCH_DISPLAY_NAMES[branch] || branch : 'Himara Render';

    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#113B2B] via-[#0D2E21] to-[#17231D] text-[#F4F3EB] p-5 min-h-[180px] select-none ${className}`}
      >
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#D4A537]/50 bg-black/30 text-[10px] font-mono uppercase tracking-wider text-[#D4A537] mb-2.5">
          Visuel provisoire
        </span>
        <div className="w-12 h-12 rounded-xl bg-[#D4A537]/15 border border-[#D4A537]/50 flex items-center justify-center font-display text-lg font-bold text-[#D4A537] mb-2">
          {monogram}
        </div>
        <span className="text-xs font-semibold tracking-tight text-center text-white line-clamp-2 max-w-[240px]">
          {fallbackTitle}
        </span>
        <span className="text-[10px] text-[#B8C4BC] mt-1 font-mono">{branchLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
