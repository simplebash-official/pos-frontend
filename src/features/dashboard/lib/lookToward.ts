/** How far the helper's face moves, in its own drawing units. */
const REACH = { x: 6, y: 5 };
/** The pointer distance, in screen pixels, at which the look is half of the reach. */
const HALF_DISTANCE = 120;

/** Where the face should shift for a pointer `dx`, `dy` pixels away from the helper's middle. */
export const lookToward = (dx: number, dy: number): { x: number; y: number } => {
  const distance = Math.hypot(dx, dy) + HALF_DISTANCE;
  return { x: (dx / distance) * REACH.x, y: (dy / distance) * REACH.y };
};
