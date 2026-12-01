/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { pixelWipeFrames, REVEAL_FRAMES, useColorSchemeReveal } from '../useColorSchemeReveal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockSetColorScheme = vi.fn();
let mockReduceMotion = false;

vi.mock('@mantine/core', () => ({
  useMantineColorScheme: () => ({ setColorScheme: mockSetColorScheme }),
}));
vi.mock('framer-motion', () => ({
  useReducedMotion: () => mockReduceMotion,
}));

let reveal: ReturnType<typeof useColorSchemeReveal>;
const Probe = () => {
  const value = useColorSchemeReveal();
  useEffect(() => {
    reveal = value;
  });
  return null;
};

/** A button whose box is `rect`; the wipe must start from its centre. */
const buttonAt = (rect: { left: number; top: number; width: number; height: number }) => {
  const el = document.createElement('button');
  el.getBoundingClientRect = () => ({ ...rect }) as DOMRect;
  return el;
};

const PREFIX = 'url("data:image/svg+xml,';
const svgOf = (frame: string) => decodeURIComponent(frame.slice(PREFIX.length, -2));
const rectsIn = (svg: string) =>
  [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"\/>/g)].map(
    (m) => m.slice(1).map(Number)
  );
/** How much of the new view a frame shows at (px, py): 0, 0.5 (frontier) or 1. */
const shownAt = (frame: string, px: number, py: number) => {
  if (frame === 'none') return 1;
  const [solid, soft = ''] = svgOf(frame).split('<g fill-opacity=".5">');
  const hit = (svg: string) =>
    rectsIn(svg).some(([x, y, w, h]) => px >= x && px < x + w && py >= y && py < y + h);
  return hit(solid) ? 1 : hit(soft) ? 0.5 : 0;
};

let root: Root;
let animate: ReturnType<typeof vi.fn>;
let startViewTransition: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  mockSetColorScheme.mockReset();
  mockReduceMotion = false;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
  // jsdom has neither API: run the update callback at once, like the browser does.
  startViewTransition = vi.fn((update: () => void) => {
    update();
    return { ready: Promise.resolve(), finished: Promise.resolve() };
  });
  // Painted frames arrive at once; the loading test holds them back itself.
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queueMicrotask(() => cb(0));
    return 0;
  });
  animate = vi.fn();
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    value: startViewTransition,
  });
  Object.defineProperty(document.documentElement, 'animate', {
    configurable: true,
    value: animate,
  });
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe />));
});

afterEach(() => {
  vi.restoreAllMocks();
  act(() => root.unmount());
});

const flush = () => act(async () => {});

describe('useColorSchemeReveal', () => {
  it('switches the scheme inside a view transition', async () => {
    reveal('dark', buttonAt({ left: 0, top: 0, width: 0, height: 0 }));
    await flush();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(mockSetColorScheme).toHaveBeenCalledWith('dark');
  });

  it('steps the new view from an empty mask to fully shown', async () => {
    reveal('dark', buttonAt({ left: 100, top: 60, width: 20, height: 20 }));
    await flush();
    const [keyframes, options] = animate.mock.calls[0];
    expect(options).toEqual({
      duration: 1000,
      easing: 'linear',
      pseudoElement: '::view-transition-new(root)',
    });
    expect(keyframes.maskImage).toHaveLength(REVEAL_FRAMES + 2);
    expect(rectsIn(svgOf(keyframes.maskImage[0]))).toEqual([]);
    expect(keyframes.maskImage.at(-1)).toBe('none');
  });

  it('starts under the control, half shown first, and reaches the far corner last', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    reveal('light', buttonAt({ left: 100, top: 60, width: 20, height: 20 }));
    await flush();
    const frames: string[] = animate.mock.calls[0][0].maskImage;
    const origin = frames.map((f) => shownAt(f, 110, 70));
    const corner = frames.map((f) => shownAt(f, 999, 799));
    expect(origin.slice(0, 3)).toEqual([0, 0.5, 1]);
    expect(corner.indexOf(0.5)).toBeGreaterThan(origin.indexOf(0.5));
    // Once shown, a spot never goes back; the last mask frame shows every cell at least half.
    for (const seen of [origin, corner]) {
      seen.forEach((v, i) => i > 0 && expect(v).toBeGreaterThanOrEqual(seen[i - 1]));
    }
    expect(corner[REVEAL_FRAMES]).toBeGreaterThan(0);
  });

  it('merges a row of shown cells into one rect', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const frames = pixelWipeFrames(0, 0, 1000, 800);
    const cell = Math.round(800 / 22);
    const rows = Math.ceil(800 / cell);
    // Second-to-last frame: nearly everything is shown, in at most a couple of runs per row.
    expect(rectsIn(svgOf(frames[REVEAL_FRAMES])).length).toBeLessThanOrEqual(rows * 2);
  });

  it('breaks the wipe edge up with random timing', () => {
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValue(0);
    const even = pixelWipeFrames(500, 400, 1000, 800);
    random.mockImplementation(() => (random.mock.calls.length % 2 ? 0.99 : 0));
    const jittered = pixelWipeFrames(500, 400, 1000, 800);
    expect(jittered.slice(1, -1)).not.toEqual(even.slice(1, -1));
  });

  it('has a hidden element load every frame for two painted frames before switching', async () => {
    const paints: FrameRequestCallback[] = [];
    vi.mocked(window.requestAnimationFrame).mockImplementation((cb) => paints.push(cb));
    let finish = () => {};
    startViewTransition.mockImplementation((update: () => void) => {
      update();
      const finished = new Promise<void>((resolve) => (finish = resolve));
      return { ready: Promise.resolve(), finished };
    });
    reveal('dark', buttonAt({ left: 0, top: 0, width: 10, height: 10 }));

    const holder = document.body.lastElementChild as HTMLElement;
    expect(holder.style.visibility).toBe('hidden');
    const loading = holder.style.maskImage;
    paints.shift()!(0);
    await flush();
    expect(startViewTransition).not.toHaveBeenCalled();

    paints.shift()!(0);
    await flush();
    expect(mockSetColorScheme).toHaveBeenCalledWith('dark');
    const frames: string[] = animate.mock.calls[0][0].maskImage;
    expect(loading).toBe(frames.slice(0, -1).join(','));
    // The frames stay in use until the wipe is over.
    expect(holder.isConnected).toBe(true);

    finish();
    await flush();
    expect(holder.isConnected).toBe(false);
  });

  it('swaps at once without the circle when the person asks for less motion', async () => {
    mockReduceMotion = true;
    await act(async () => root.render(<Probe key="reduced" />));
    reveal('dark', buttonAt({ left: 0, top: 0, width: 10, height: 10 }));
    expect(mockSetColorScheme).toHaveBeenCalledWith('dark');
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
    await flush();
    expect(animate).not.toHaveBeenCalled();
  });
});
