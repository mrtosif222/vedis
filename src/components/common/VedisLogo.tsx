import React from 'react';

interface VedisLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  className?: string;
  variant?: 'full' | 'mark-only';
}

export const VedisLogo: React.FC<VedisLogoProps> = ({
  size = 'md',
  showSubtitle = false,
  className = '',
  variant = 'full',
}) => {
  const markSize = { sm: 'w-6 h-6', md: 'w-9 h-9', lg: 'w-11 h-11', xl: 'w-14 h-14' }[size];
  const textSize = { sm: 'text-base', md: 'text-lg', lg: 'text-xl', xl: 'text-3xl' }[size];
  const subSize = { sm: 'text-[8px]', md: 'text-[9px]', lg: 'text-[10px]', xl: 'text-xs' }[size];

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div className={`relative ${markSize} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-sm">
          <defs>
            <linearGradient id="vedis-bg-grad" x1="4" y1="4" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="52%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#4f46e5" />
            </linearGradient>
            <linearGradient id="vedis-accent" x1="12" y1="12" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#cffafe" />
            </linearGradient>
          </defs>
          {/* Rounded Hex-Squircle Emblem */}
          <rect x="3" y="3" width="38" height="38" rx="12" fill="url(#vedis-bg-grad)" />
          <rect x="4.25" y="4.25" width="35.5" height="35.5" rx="10.75" stroke="white" strokeOpacity="0.22" strokeWidth="1.2" />
          {/* Subtle Medical Cross Background */}
          <path d="M22 10.5V33.5M10.5 22H33.5" stroke="white" strokeOpacity="0.14" strokeWidth="4.5" strokeLinecap="round" />
          {/* Crisp V-Pulse Monogram */}
          <path
            d="M12.5 16L19.5 29.5L24.5 18.5L28 24.5H32.5"
            stroke="url(#vedis-accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="32.5" cy="24.5" r="2.2" fill="#34d399" />
        </svg>
      </div>
      {variant === 'full' && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className={`font-display font-extrabold tracking-wider text-slate-900 dark:text-white uppercase ${textSize}`}>
              VEDIS
            </span>
          </div>
          {showSubtitle && (
            <span className={`font-sans tracking-[0.16em] text-slate-500 dark:text-slate-400 font-semibold uppercase mt-0.5 ${subSize}`}>
              Indian Medicine Safety
            </span>
          )}
        </div>
      )}
    </div>
  );
};
