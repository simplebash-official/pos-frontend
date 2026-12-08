/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { STORAGE_KEYS } from '@/constants/storage';
import { Celebration } from '../Celebration';

describe('Celebration', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (reached: boolean) => {
    await act(async () =>
      root.render(
        <MantineProvider env="test">
          <Celebration reached={reached} today="2026-12-08" />
        </MantineProvider>
      )
    );
  };
  const pieces = () => container.querySelectorAll('span').length;

  it('bursts once when the goal is reached, and not again that day', async () => {
    await render(false);
    expect(pieces()).toBe(0);

    await render(true);
    expect(pieces()).toBe(24);
    expect(localStorage.getItem(STORAGE_KEYS.DASHBOARD_GOAL_CELEBRATED)).toBe('2026-12-08');

    act(() => root.unmount());
    root = createRoot(container);
    await render(true);
    expect(pieces()).toBe(0);
  });
});
