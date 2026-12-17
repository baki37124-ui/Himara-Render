import React from 'react';

interface SkeletonLoaderProps {
  variant?: 'card' | 'row' | 'banner';
  count?: number;
  dark?: boolean;
}

export function SkeletonLoader({
  variant = 'card',
  count = 3,
  dark = false,
}: SkeletonLoaderProps) {
  const surfaceClass = dark
    ? 'bg-[#100D18] border-white/10'
    : 'bg-white dark:bg-[#13201A] border-[#17231D]/10 dark:border-white/10';
  const blockClass = dark
    ? 'bg-white/10'
    : 'bg-[#17231D]/10 dark:bg-white/10';

  if (variant === 'banner') {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Chargement en cours">
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className={`rounded-2xl border p-6 space-y-3 ${surfaceClass}`}>
            <div className={`h-4 w-32 rounded ${blockClass}`} />
            <div className={`h-7 w-2/3 rounded ${blockClass}`} />
            <div className={`h-4 w-full rounded ${blockClass}`} />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'row') {
    return (
      <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-label="Chargement en cours">
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className={`rounded-xl border p-4 flex items-center justify-between gap-4 ${surfaceClass}`}>
            <div className="space-y-2 flex-1">
              <div className={`h-4 w-1/3 rounded ${blockClass}`} />
              <div className={`h-3 w-1/2 rounded ${blockClass}`} />
            </div>
            <div className={`h-6 w-20 rounded-full ${blockClass}`} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse"
      aria-busy="true"
      aria-label="Chargement en cours"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={`rounded-xl border p-5 space-y-3 ${surfaceClass}`}>
          <div className={`h-3 w-24 rounded ${blockClass}`} />
          <div className={`h-5 w-3/4 rounded ${blockClass}`} />
          <div className={`h-3.5 w-full rounded ${blockClass}`} />
          <div className={`h-9 w-full rounded-lg ${blockClass}`} />
        </div>
      ))}
    </div>
  );
}
