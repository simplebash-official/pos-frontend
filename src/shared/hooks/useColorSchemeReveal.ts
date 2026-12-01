import { flushSync } from 'react-dom';
import { useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { useReducedMotion } from 'framer-motion';

const REVEAL_MS = 1000;
/** Mask steps between "nothing shown" and "all shown"; each holds ~40 ms, which reads as pixels. */
export const REVEAL_FRAMES = 24;
/** Share of a cell's reveal time that is random, so the wipe edge breaks up into squares. */
const JITTER = 0.18;

const easeOut = (x: number) => 1 - (1 - x) ** 3;

const svgMask = (width: number, height: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ` +
      `preserveAspectRatio="none" shape-rendering="crispEdges">${body}</svg>`
  )}")`;

/**
 * The mask frames for a pixel wipe from (x, y): each grid cell turns on at a time set by its
 * distance from the origin plus jitter, first at half opacity (the soft frontier) and fully
 * one frame later. Cells in a row that share a state are merged into one rect.
 */
export const pixelWipeFrames = (x: number, y: number, width: number, height: number) => {
  const cell = Math.max(28, Math.round(Math.min(width, height) / 22));
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const maxDist = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const revealAt = Array.from({ length: rows }, (_, r) =>
    Array.from(
      { length: cols },
      (_, c) =>
        (1 - JITTER) *
          Math.min(1, Math.hypot((c + 0.5) * cell - x, (r + 0.5) * cell - y) / maxDist) +
        JITTER * Math.random()
    )
  );

  const frames = [svgMask(width, height, '')];
  for (let k = 1; k <= REVEAL_FRAMES; k++) {
    const full = easeOut((k - 1) / REVEAL_FRAMES);
    const half = easeOut(k / REVEAL_FRAMES);
    // 2 = fully shown, 1 = frontier, 0 = hidden.
    const state = (t: number) => (t <= full ? 2 : t <= half ? 1 : 0);
    let solid = '';
    let soft = '';
    revealAt.forEach((row, r) => {
      for (let c = 0; c < cols;) {
        const s = state(row[c]);
        let end = c + 1;
        while (end < cols && state(row[end]) === s) end++;
        const rect = `<rect x="${c * cell}" y="${r * cell}" width="${(end - c) * cell}" height="${cell}"/>`;
        if (s === 2) solid += rect;
        else if (s === 1) soft += rect;
        c = end;
      }
    });
    frames.push(svgMask(width, height, `${solid}<g fill-opacity=".5">${soft}</g>`));
  }
  frames.push('none');
  return frames;
};

/**
 * WebKit (the macOS desktop app) fetches a CSS image only once an element uses it, and masks
 * everything out until it arrives, so the old scheme flashed through. A hidden element that uses
 * every frame fetches them all first. A visible one would halve the wipe's frame rate.
 */
const preloadMasks = (frames: string[]) => {
  const holder = document.createElement('div');
  Object.assign(holder.style, {
    position: 'fixed',
    width: '1px',
    height: '1px',
    visibility: 'hidden',
    maskImage: frames.join(','),
  });
  document.body.appendChild(holder);
  // shortcut: CSS images have no load event, so two animation frames stand in for one; wait
  // longer if a slow computer still flashes.
  return new Promise<HTMLElement>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(holder)))
  );
};

/**
 * Pixel grid theme switch: the new scheme appears square by square from the centre of
 * `origin` (the control that was used), via the View Transitions API.
 */
export const useColorSchemeReveal = () => {
  const { setColorScheme } = useMantineColorScheme();
  const reduceMotion = useReducedMotion();

  return (next: MantineColorScheme, origin: HTMLElement) => {
    // flushSync: the new scheme must be in the DOM before the "new" snapshot is taken.
    const switchScheme = () =>
      document.startViewTransition(() => flushSync(() => setColorScheme(next)));
    if (reduceMotion) {
      switchScheme();
      return;
    }

    const { left, top, width, height } = origin.getBoundingClientRect();
    const frames = pixelWipeFrames(left + width / 2, top + height / 2, innerWidth, innerHeight);

    // The last frame is `none`, which is not an image.
    void preloadMasks(frames.slice(0, -1)).then((holder) => {
      const transition = switchScheme();
      void transition.finished.finally(() => holder.remove());
      return transition.ready.then(() =>
        document.documentElement.animate(
          { maskImage: frames },
          { duration: REVEAL_MS, easing: 'linear', pseudoElement: '::view-transition-new(root)' }
        )
      );
    });
  };
};
