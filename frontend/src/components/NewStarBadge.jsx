import React from 'react';

/**
 * Blinking red & yellow oval starburst "NEW" notification badge.
 */
export function NewStarBadge({ size = 'md', label = 'NEW' }) {
  const dims =
    size === 'sm'
      ? { width: 42, height: 22, textClass: 'text-[8px]' }
      : { width: 54, height: 28, textClass: 'text-[10px]' };

  return (
    <span
      className="badge-star-blink relative inline-flex shrink-0 items-center justify-center select-none"
      style={{ width: dims.width, height: dims.height }}
      aria-label="New content available"
    >
      <svg
        viewBox="0 0 80 42"
        className="absolute inset-0 w-full h-full drop-shadow-sm"
        aria-hidden="true"
      >
        {/* Oval starburst polygon */}
        <path
          d="M40 1 L46 7 L56 4 L59 11 L70 10 L69 17 L79 21 L69 25 L70 32 L59 31 L56 38 L46 35 L40 41 L34 35 L24 38 L21 31 L10 32 L11 25 L1 21 L11 17 L10 10 L21 11 L24 4 L34 7 Z"
          className="badge-star-fill"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`relative z-10 font-extrabold uppercase tracking-wider leading-none badge-star-text ${dims.textClass}`}
      >
        {label}
      </span>
    </span>
  );
}
