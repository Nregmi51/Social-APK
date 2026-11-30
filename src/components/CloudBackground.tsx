import React from 'react';

export const CloudBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#FEF8EC] via-[#FDF4E2] to-[#FAF0DC] dark:from-[#120A16] dark:via-[#0E0F1C] dark:to-[#0B1120]"
      aria-hidden="true"
    >
      {/* Subtle warm marigold & plum ambient glows echoing reference palette */}
      <div className="absolute -top-24 -left-16 w-[440px] h-[280px] rounded-full bg-[#F2B729]/18 dark:bg-[#F2B729]/8 blur-3xl" />
      <div className="absolute top-1/4 -right-20 w-[400px] h-[280px] rounded-full bg-[#D80B6D]/10 dark:bg-[#7A0B5B]/15 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 w-[460px] h-[240px] rounded-full bg-[#0EA96B]/8 dark:bg-[#2757D6]/10 blur-3xl" />

      {/* Cloud Layer 1 — Slow drift left to right */}
      <div className="cloud-drift-slow absolute top-[6%] -left-[22%] w-[420px] sm:w-[540px] opacity-85 dark:opacity-10">
        <svg viewBox="0 0 400 140" fill="none" className="w-full h-auto">
          <path
            d="M72 118H332C358 118 378 99 378 75C378 53 361 35 339 32C330 13 309 0 285 0C258 0 234 17 226 41C217 34 205 30 192 30C165 30 142 49 138 74C131 71 124 70 116 70C90 70 69 90 69 115C69 116 70 117 72 118Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Cloud Layer 2 — Medium drift right to left */}
      <div className="cloud-drift-reverse absolute top-[22%] -right-[24%] w-[360px] sm:w-[480px] opacity-75 dark:opacity-10">
        <svg viewBox="0 0 380 130" fill="none" className="w-full h-auto">
          <path
            d="M52 112H324C348 112 366 95 366 72C366 51 350 34 329 31C318 12 297 0 273 0C244 0 220 18 212 43C202 36 189 32 175 32C148 32 126 50 121 75C113 72 105 70 96 70C70 70 50 88 50 110C50 111 51 112 52 112Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Cloud Layer 3 — Lower gentle cloud */}
      <div className="cloud-drift-slow-delayed absolute top-[54%] -left-[18%] w-[460px] sm:w-[600px] opacity-70 dark:opacity-10">
        <svg viewBox="0 0 420 140" fill="none" className="w-full h-auto">
          <path
            d="M68 122H352C380 122 402 101 402 75C402 52 384 32 360 29C348 11 326 0 301 0C271 0 245 18 236 44C225 36 211 31 196 31C167 31 143 51 138 77C130 74 121 72 112 72C84 72 62 93 62 119C62 121 65 122 68 122Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Cloud Layer 4 — Bottom horizon wisp */}
      <div className="cloud-drift-reverse-slow absolute bottom-[6%] -right-[20%] w-[380px] sm:w-[500px] opacity-80 dark:opacity-10">
        <svg viewBox="0 0 380 125" fill="none" className="w-full h-auto">
          <path
            d="M46 108H326C350 108 368 91 368 69C368 49 352 32 332 29C321 11 301 0 278 0C250 0 227 17 219 41C209 35 197 31 184 31C158 31 136 48 131 72C123 69 115 67 107 67C81 67 60 85 60 106C60 107 52 108 46 108Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>
    </div>
  );
};
