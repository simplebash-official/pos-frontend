import type { DayPhase } from '../lib/dayPhase';

/**
 * A small drawn mark for the part of the day: a rising sun, a full sun, or a crescent moon with
 * a star. Drawn here because no icon set has a sunrise that reads well at 18 px.
 */
export const PhaseMark = ({ phase, size }: { phase: DayPhase; size: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {phase === 'morning' && (
      <>
        <path d="M5 17a7 7 0 0 1 14 0" />
        <path d="M2 17h20M4 21h16" />
        <path d="M12 3v3M4.9 8.9l1.4 1.4M19.1 8.9l-1.4 1.4" />
      </>
    )}
    {phase === 'afternoon' && (
      <>
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
      </>
    )}
    {phase === 'evening' && (
      <>
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        <path d="M17 3.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6Z" />
      </>
    )}
  </svg>
);
