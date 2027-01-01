/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { InfoHint } from '../InfoHint';

installDrawerTestEnv();

describe('InfoHint', () => {
  let container: HTMLDivElement;
  let root: Root;
  const behind = vi.fn();

  beforeEach(async () => {
    behind.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <div onClick={behind}>
            <InfoHint label="Profit" text="What the shop keeps." />
          </div>
        </TestHarness>
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const mark = () => container.querySelector('button') as HTMLButtonElement;
  const shown = () => document.body.textContent?.includes('What the shop keeps.');
  const until = (open: boolean) =>
    // Each short `act` lets the closing fade move one step on.
    vi.waitFor(async () => {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(shown()).toBe(open);
    });

  it('says what it explains and stays closed at first', () => {
    expect(mark().getAttribute('aria-label')).toBe('About Profit');
    expect(mark().type).toBe('button');
    expect(shown()).toBe(false);
  });

  it('opens for the pointer and closes when it leaves', async () => {
    await act(async () => mark().dispatchEvent(new MouseEvent('mouseenter')));
    await until(true);
    await act(async () => mark().dispatchEvent(new MouseEvent('mouseleave')));
    await until(false);
  });

  it('opens for the keyboard, and Escape closes it', async () => {
    await act(async () => mark().focus());
    await until(true);
    await act(async () =>
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    );
    await until(false);
  });

  it('keeps its click from what is behind it', async () => {
    await act(async () => mark().click());
    expect(behind).not.toHaveBeenCalled();
  });
});
