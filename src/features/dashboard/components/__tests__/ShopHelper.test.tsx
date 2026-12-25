/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { STORAGE_KEYS } from '@/constants/storage';
import { lookToward } from '../../lib/lookToward';
import { useGoalCheer } from '../../hooks/useGoalCheer';
import { ShopHelper, type ShopHelperProps } from '../ShopHelper';

// jsdom has no canvas. This stands in for Rive's player and records what the bulb is told.
const player = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  fired: [] as string[],
  src: '',
}));
vi.mock('@/shared/rive/riveRuntime', async () => {
  const { useEffect, useState } = await import('react');
  const input = (name: string) => ({
    set value(value: unknown) {
      player.values[name] = value;
    },
  });
  const viewModelInstance = {
    enum: input,
    boolean: input,
    number: input,
    trigger: (name: string) => ({ trigger: () => player.fired.push(name) }),
  };
  const useRive = (options: { src: string; onRiveReady: (rive: unknown) => void }) => {
    const [rive, setRive] = useState<unknown>(null);
    useEffect(() => {
      player.src = options.src;
      options.onRiveReady({ viewModelInstance });
      setRive({ viewModelInstance });
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the player loads once
    }, []);
    return { rive, RiveComponent: () => null };
  };
  return { useRive };
});

const motionSetting = vi.hoisted(() => ({ reduced: false }));
vi.mock('framer-motion', async (original) => ({
  ...(await original<typeof import('framer-motion')>()),
  useReducedMotion: () => motionSetting.reduced,
}));

const base: ShopHelperProps = {
  phase: 'afternoon',
  doneToday: 0,
  readyToHandBack: 0,
  goalReached: false,
  shiftOpen: false,
  cheer: false,
};

describe('ShopHelper', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    player.values = {};
    player.fired = [];
    motionSetting.reduced = false;
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  const render = async (node: React.ReactNode) => {
    await act(async () => root.render(<MantineProvider env="test">{node}</MantineProvider>));
  };
  const show = (props: Partial<ShopHelperProps>) => render(<ShopHelper {...base} {...props} />);
  const mood = () => container.querySelector('[data-mood]')?.getAttribute('data-mood');

  const reopen = async (props: Partial<ShopHelperProps>) => {
    act(() => root.unmount());
    root = createRoot(container);
    await show(props);
  };

  it('dozes in the evening unless a shift is open, and is itself the rest of the day', async () => {
    await show({ phase: 'morning' });
    expect(mood()).toBe('idle');
    await show({ phase: 'afternoon' });
    expect(mood()).toBe('idle');
    await show({ phase: 'evening' });
    expect(mood()).toBe('evening');
    expect(player.values).toMatchObject({ mood: 'evening', eyes: 'sleep' });
    await show({ phase: 'evening', shiftOpen: true });
    expect(mood()).toBe('idle');
  });

  it('nods for a moment at a finished task', async () => {
    vi.useFakeTimers();
    await show({});
    await show({ doneToday: 1 });
    expect(player.values).toMatchObject({ mood: 'done', eyes: 'happy' });
    await act(async () => vi.advanceTimersByTime(1200));
    expect(player.values).toMatchObject({ mood: 'idle', eyes: 'open' });
  });

  it('holds up a box for a while when a repair becomes ready, not for those already waiting', async () => {
    vi.useFakeTimers();
    await show({ readyToHandBack: 2 });
    expect(player.values.carrying).toBe(false);
    await show({ readyToHandBack: 3 });
    expect(player.values.carrying).toBe(true);
    await act(async () => vi.advanceTimersByTime(7900));
    expect(player.values.carrying).toBe(true);
    await act(async () => vi.advanceTimersByTime(100));
    expect(player.values.carrying).toBe(false);
    await show({ readyToHandBack: 1 });
    expect(player.values.carrying).toBe(false);
  });

  it('walks in once a session', async () => {
    await show({});
    expect(player.src).toContain('bulb.riv');
    expect(player.values).toMatchObject({ walkIn: true, stretch: false });
    await reopen({});
    expect(player.values.walkIn).toBe(false);
  });

  it('stretches only after walking in on a morning', async () => {
    await show({ phase: 'morning' });
    expect(player.values).toMatchObject({ walkIn: true, stretch: true });
    await reopen({ phase: 'morning' });
    expect(player.values).toMatchObject({ walkIn: false, stretch: false });
  });

  it('cheers the goal once instead of walking in, then keeps smiling', async () => {
    await show({ goalReached: true, cheer: true });
    expect(player.fired).toEqual(['cheer']);
    expect(player.values).toMatchObject({ mood: 'idle', joyful: true, walkIn: false });
    await show({ goalReached: true, cheer: true, doneToday: 1 });
    expect(player.fired).toEqual(['cheer']);
  });

  it('cheers a goal reached while the dashboard is open', async () => {
    await show({});
    expect(player.fired).toEqual([]);
    await show({ goalReached: true, cheer: true });
    expect(player.fired).toEqual(['cheer']);
  });

  it('stands still when the computer asks for less motion', async () => {
    await show({});
    expect(player.values.calm).toBe(false);
    motionSetting.reduced = true;
    await reopen({});
    expect(player.values.calm).toBe(true);
  });

  it('can be hidden, and stays hidden on this computer', async () => {
    await show({});
    await act(async () =>
      container.querySelector<HTMLButtonElement>('[aria-label="Hide the helper"]')!.click()
    );
    expect(mood()).toBeUndefined();
    expect(localStorage.getItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN)).toBe('true');

    act(() => root.unmount());
    root = createRoot(container);
    await show({});
    expect(mood()).toBeUndefined();
  });

  const bulb = () => container.querySelector<HTMLButtonElement>('[data-mood]')!;

  it('wakes to look under the mouse, and is happy for a moment when petted', async () => {
    vi.useFakeTimers();
    await show({ phase: 'evening' });
    expect(bulb().dataset.eyes).toBe('sleep');

    await act(async () => {
      bulb().dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    });
    expect(bulb().dataset.eyes).toBe('open');

    await act(async () => bulb().click());
    expect(bulb().dataset.petted).toBe('true');
    expect(bulb().dataset.eyes).toBe('happy');
    expect(player.fired).toEqual(['pet']);
    expect(player.values).toMatchObject({ eyes: 'happy', joyful: true });

    await act(async () => vi.advanceTimersByTime(1500));
    expect(bulb().dataset.petted).toBe('false');
  });

  it('turns its face towards the mouse, never past its reach', () => {
    expect(lookToward(0, 0)).toEqual({ x: 0, y: 0 });
    expect(lookToward(-500, 0).x).toBeLessThan(0);
    expect(lookToward(0, 500).y).toBeGreaterThan(0);
    expect(Math.abs(lookToward(100000, 0).x)).toBeLessThan(6);
  });

  it('cheers only on the visit that first sees the goal that day', async () => {
    const Probe = () => <p>{String(useGoalCheer(true, '2026-12-08'))}</p>;
    await render(<Probe />);
    expect(container.querySelector('p')!.textContent).toBe('true');

    localStorage.setItem(STORAGE_KEYS.DASHBOARD_GOAL_CELEBRATED, '2026-12-08');
    await render(<Probe />);
    expect(container.querySelector('p')!.textContent).toBe('true');

    act(() => root.unmount());
    root = createRoot(container);
    await render(<Probe />);
    expect(container.querySelector('p')!.textContent).toBe('false');
  });
});
