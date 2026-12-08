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

const base: ShopHelperProps = {
  phase: 'afternoon',
  doneToday: 0,
  goalReached: false,
  shiftOpen: false,
  cheer: false,
};

describe('ShopHelper', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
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
  });

  const render = async (node: React.ReactNode) => {
    await act(async () => root.render(<MantineProvider env="test">{node}</MantineProvider>));
  };
  const show = (props: Partial<ShopHelperProps>) => render(<ShopHelper {...base} {...props} />);
  const mood = () => container.querySelector('[data-mood]')?.getAttribute('data-mood');

  it('follows the day, nods at a finished task and puts the goal first', async () => {
    await show({});
    expect(mood()).toBe('idle');
    await show({ phase: 'morning' });
    expect(mood()).toBe('morning');
    await show({ phase: 'evening' });
    expect(mood()).toBe('evening');
    await show({ phase: 'evening', shiftOpen: true });
    expect(mood()).toBe('idle');
    await show({ phase: 'evening', doneToday: 1 });
    expect(mood()).toBe('done');
    await show({ phase: 'evening', doneToday: 1, goalReached: true });
    expect(mood()).toBe('goal');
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

    await act(async () => vi.advanceTimersByTime(1500));
    expect(bulb().dataset.petted).toBe('false');
    vi.useRealTimers();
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
