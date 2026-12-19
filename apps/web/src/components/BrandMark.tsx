import React from 'react';

type MarkSize = 'sm' | 'md' | 'lg';

type BrandMarkProps = {
  size?: MarkSize;
  className?: string;
};

const sizeMap: Record<MarkSize, { box: string; icon: string }> = {
  sm: { box: 'w-7 h-7 md:w-8 md:h-8 rounded-lg', icon: 'w-4 h-4 md:w-4.5 md:h-4.5' },
  md: { box: 'w-8 h-8 rounded-lg', icon: 'w-4.5 h-4.5' },
  lg: { box: 'w-9 h-9 md:w-10 md:h-10 rounded-xl', icon: 'w-5 h-5 md:w-5.5 md:h-5.5' },
};

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'md',
  className = '',
}) => {
  const dims = sizeMap[size];

  return (
    <span
      className={`inline-flex items-center justify-center bg-purple-600/20 border border-purple-500/30 text-purple-400 shrink-0 transition-colors ${dims.box} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={dims.icon}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M7 4.75H14C16.8995 4.75 19.25 7.10051 19.25 10V14C19.25 16.8995 16.8995 19.25 14 19.25H7C5.75736 19.25 4.75 18.2426 4.75 17V7C4.75 5.75736 5.75736 4.75 7 4.75Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M10.25 9.2L15 12L10.25 14.8V9.2Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};

export const GoogleMark: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M21.35 12.23C21.35 11.49 21.28 10.78 21.16 10.1H12V13.8H17.24C17.01 15.01 16.32 16.04 15.29 16.73V19.16H18.43C20.27 17.47 21.35 15.07 21.35 12.23Z"
      fill="currentColor"
      fillOpacity="0.9"
    />
    <path
      d="M12 21.75C14.63 21.75 16.84 20.88 18.43 19.16L15.29 16.73C14.42 17.31 13.31 17.66 12 17.66C9.47 17.66 7.33 15.95 6.56 13.65H3.31V16.16C4.9 19.32 8.19 21.75 12 21.75Z"
      fill="currentColor"
      fillOpacity="0.72"
    />
    <path
      d="M6.56 13.65C6.37 13.07 6.26 12.45 6.26 11.8C6.26 11.15 6.37 10.53 6.56 9.95V7.44H3.31C2.65 8.76 2.27 10.24 2.27 11.8C2.27 13.36 2.65 14.84 3.31 16.16L6.56 13.65Z"
      fill="currentColor"
      fillOpacity="0.58"
    />
    <path
      d="M12 5.94C13.43 5.94 14.72 6.43 15.73 7.4L18.51 4.62C16.83 3.06 14.63 2.1 12 2.1C8.19 2.1 4.9 4.53 3.31 7.44L6.56 9.95C7.33 7.65 9.47 5.94 12 5.94Z"
      fill="currentColor"
      fillOpacity="0.82"
    />
  </svg>
);

export default BrandMark;
