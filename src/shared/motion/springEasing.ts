// A spring drawn as a CSS `linear()` easing, so plain CSS transitions move like real objects:
// fast at first, then settling, with an optional overshoot. Same maths as the mobile app's spring.

const POINTS = 40;

/**
 * Where a unit mass-spring released from 0 towards 1 is at time `t` (0 to 1). The spring is tuned
 * to settle (within 0.1%) at t = 1, so the easing never jumps on its last frame.
 */
const springAt = (zeta: number, t: number): number => {
  // e^(-9.2) ≈ 0.0001: the envelope has died out by t = 1.
  const omega = 9.2 / zeta;
  if (zeta === 1) {
    return 1 - (1 + omega * t) * Math.exp(-omega * t);
  }
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const envelope = Math.exp(-zeta * omega * t);
  return 1 - envelope * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t));
};

/**
 * A CSS `linear()` easing for a spring. `bounce` 0 is critically damped (no overshoot); 0.2
 * overshoots by 1.5%. Use it as a `transition-timing-function`.
 */
export const springLinear = (bounce: number): string => {
  const zeta = 1 - bounce;
  const stops: string[] = ['0'];
  for (let i = 1; i < POINTS; i++) {
    const t = i / POINTS;
    stops.push(`${springAt(zeta, t).toFixed(4)} ${(t * 100).toFixed(1)}%`);
  }
  stops.push('1');
  return `linear(${stops.join(', ')})`;
};

/** Critically damped: screens, windows, cards and presses settle without wobble. */
export const SPRING_EASE = springLinear(0);
/** A 1.5% overshoot: what springs back after a press. */
export const SPRING_EASE_BOUNCE = springLinear(0.2);
