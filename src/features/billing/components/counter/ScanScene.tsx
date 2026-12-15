import { motion, useReducedMotion } from 'framer-motion';
import { rem } from '@mantine/core';

/** Bar positions and widths of the drawn barcode, in viewBox units. */
const BARS = [
  [30, 5],
  [40, 2],
  [46, 8],
  [59, 3],
  [66, 3],
  [74, 10],
  [89, 2],
  [95, 6],
  [106, 3],
  [114, 8],
  [127, 2],
  [133, 5],
  [143, 10],
  [158, 3],
  [165, 2],
  [172, 8],
];

/** The empty bill's drawing: a laser sweeping a barcode inside a scanner's corner marks. */
export function ScanScene() {
  const reduced = useReducedMotion() === true;
  return (
    <svg
      viewBox="0 0 210 130"
      aria-hidden
      data-testid="scan-scene"
      style={{ width: `clamp(${rem(170)}, 48cqh, ${rem(300)})`, maxWidth: '100%', flexShrink: 0 }}
    >
      <path
        d="M8 30V16q0-8 8-8h14M180 8h14q8 0 8 8v14M202 100v14q0 8-8 8h-14M30 122H16q-8 0-8-8v-14"
        fill="none"
        stroke="var(--mantine-color-brand-mark)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill="var(--text-primary)" opacity="0.75">
        {BARS.map(([x, width]) => (
          <rect key={x} x={x} y="30" width={width} height="70" rx="1" />
        ))}
      </g>
      {/* Still across the middle under reduced motion. */}
      <motion.g
        initial={{ y: reduced ? 0 : -38 }}
        animate={reduced ? undefined : { y: 38 }}
        transition={{ duration: 1.6, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse' }}
      >
        <rect
          x="18"
          y="58"
          width="174"
          height="14"
          rx="7"
          fill="var(--mantine-color-error-mark)"
          opacity="0.18"
        />
        <rect
          x="18"
          y="63.5"
          width="174"
          height="3"
          rx="1.5"
          fill="var(--mantine-color-error-mark)"
        />
      </motion.g>
    </svg>
  );
}
