import React from 'react';

export const SkeletonBase: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 dark:bg-slate-700/60 rounded-lg shrink-0 ${className}`} />
);

export const SkeletonText: React.FC<{ lines?: number; className?: string }> = ({ lines = 1, className = '' }) => (
  <div className={`space-y-2 w-full min-w-0 overflow-hidden ${className}`}>
    {Array.from({ length: lines }).map((_, i) => (
      <SkeletonBase key={i} className={`h-3 max-w-full ${i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full'}`} />
    ))}
  </div>
);

export const SkeletonCard: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 bg-white/80 dark:bg-slate-900/60 space-y-3 w-full min-w-0 overflow-hidden box-border ${className}`}>
    <div className="flex items-center justify-between gap-2 min-w-0">
      <SkeletonBase className="h-5 w-1/3 min-w-0" />
      <SkeletonBase className="h-5 w-14 rounded-full shrink-0" />
    </div>
    <SkeletonText lines={2} />
    <SkeletonBase className="h-8 w-24 rounded-lg" />
  </div>
);

export const SkeletonMedicineCard: React.FC = () => (
  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 bg-white/80 dark:bg-slate-900/60 space-y-2 w-full min-w-0 overflow-hidden box-border">
    <SkeletonBase className="h-4 w-1/2 max-w-full" />
    <SkeletonBase className="h-3 w-1/3 max-w-full" />
    <div className="flex gap-2 pt-1 flex-wrap min-w-0">
      <SkeletonBase className="h-6 w-20 rounded-full" />
      <SkeletonBase className="h-6 w-16 rounded-full" />
    </div>
  </div>
);
