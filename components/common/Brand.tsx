import React from 'react';

type BrandSize = 'xs' | 'sm' | 'md' | 'lg';

const wordmarkSizeMap: Record<BrandSize, string> = {
  xs: 'text-[1.16rem]',
  sm: 'text-[1.48rem]',
  md: 'text-[1.95rem]',
  lg: 'text-[3.1rem]',
};

const captionSizeMap: Record<BrandSize, string> = {
  xs: 'text-[7px]',
  sm: 'text-[8px]',
  md: 'text-[8px]',
  lg: 'text-[10px]',
};

const iconSizeMap: Record<BrandSize, string> = {
  xs: 'h-8 w-8',
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
};

const gapSizeMap: Record<BrandSize, string> = {
  xs: 'gap-2',
  sm: 'gap-3',
  md: 'gap-3',
  lg: 'gap-4',
};

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-12 w-12' }) => (
  <svg aria-hidden="true" className={className} viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="brand-cloud" x1="8" x2="58" y1="18" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#9B5DE5" />
        <stop offset="1" stopColor="#5A34E6" />
      </linearGradient>
      <linearGradient id="brand-sun" x1="34" x2="58" y1="6" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#E8D6FF" />
        <stop offset="1" stopColor="#9B5DE5" />
      </linearGradient>
    </defs>
    <g fill="none" stroke="url(#brand-sun)" strokeLinecap="round" strokeWidth="3">
      <path d="M46 6v7" />
      <path d="M57.5 10.8 53 16" />
      <path d="M64 22h-7" />
      <path d="m57.5 33.2-4.5-5.2" />
      <path d="m34.5 10.8 4.5 5.2" />
    </g>
    <path
      d="M41 18c8.3 0 15 6.7 15 15 0 1-.1 2-.3 2.9 5.7 1 10 6 10 11.9 0 6.7-5.4 12.2-12.2 12.2H22.7C14.6 60 8 53.7 8 46c0-6.9 5.2-12.8 12.1-13.8C22.4 24.1 30 18 39 18c.7 0 1.3 0 2 .1Z"
      fill="url(#brand-cloud)"
    />
    <path d="M37 26c6.5 0 11.8 5.1 12.2 11.6" fill="none" opacity=".92" stroke="#F0E8FF" strokeLinecap="round" strokeWidth="3.3" />
  </svg>
);

export const BrandWordmark: React.FC<{
  size?: BrandSize;
  className?: string;
  centered?: boolean;
}> = ({ size = 'md', className = '', centered = false }) => (
  <div
    className={`brand-emboss font-headline font-black leading-none tracking-[-0.05em] ${wordmarkSizeMap[size]} ${
      centered ? 'text-center' : ''
    } ${className}`.trim()}
  >
    <span className="text-[#9B5DE5]">ladakh</span>
    <span className="text-[#D6C2FF]">Connect</span>
  </div>
);

export const BrandLockup: React.FC<{
  size?: BrandSize;
  showCaption?: boolean;
  centered?: boolean;
  className?: string;
}> = ({ size = 'md', showCaption = true, centered = false, className = '' }) => (
  <div className={`flex min-w-0 max-w-full items-center ${gapSizeMap[size]} ${centered ? 'justify-center text-center' : ''} ${className}`.trim()}>
    <BrandMark className={`${iconSizeMap[size]} shrink-0`} />
    <div className={`min-w-0 ${centered ? 'items-center' : ''}`}>
      <BrandWordmark size={size} centered={centered} />
      {showCaption ? (
        <div
          className={`brand-subline-emboss mt-1 whitespace-nowrap font-semibold tracking-[0.04em] text-white/60 ${captionSizeMap[size]} ${
            centered ? 'text-center' : ''
          }`}
        >
          Marketplace for drivers & riders
        </div>
      ) : null}
    </div>
  </div>
);
