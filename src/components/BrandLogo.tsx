import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-8 h-8' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="soc12PlumBg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7A0B5B" />
          <stop offset="100%" stopColor="#D80B6D" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#soc12PlumBg)" />
      <circle cx="256" cy="148" r="34" fill="#F2B729" />
      <path
        d="M256 96V106M256 190V200M204 148H214M298 148H308M219 111L226 118M286 178L293 185M293 111L286 118M226 178L219 185"
        stroke="#F7C948"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M116 226C116 212 128 202 142 204C186 210 226 224 256 248C286 224 326 210 370 204C384 202 396 212 396 226V356C396 369 386 379 373 380C328 384 288 396 256 416C224 396 184 384 139 380C126 379 116 369 116 356V226Z"
        fill="#FFFFFF"
      />
      <path d="M256 248V416" stroke="#7A0B5B" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
};
