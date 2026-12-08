/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { BACK_TO_TOP_AFTER_PX, BackToTop } from '../BackToTop';

installDrawerTestEnv();

const button = () => document.querySelector<HTMLButtonElement>('[aria-label="Back to top"]');

describe('BackToTop', () => {
  let main: HTMLElement;
  let root: Root;

  beforeEach(async () => {
    // The app shell's scrolling box.
    main = document.createElement('main');
    main.scrollTo = vi.fn() as typeof main.scrollTo;
    document.body.appendChild(main);
    root = createRoot(main);
    await act(async () => {
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <BackToTop />
          </LayoutTierProvider>
        </MantineProvider>
      );
    });
  });
  afterEach(() => {
    act(() => root.unmount());
    main.remove();
  });

  const scrollTo = async (top: number) => {
    await act(async () => {
      main.scrollTop = top;
      main.dispatchEvent(new Event('scroll'));
    });
  };

  it('stays hidden near the top', async () => {
    expect(button()).toBeNull();
    await scrollTo(BACK_TO_TOP_AFTER_PX);
    expect(button()).toBeNull();
  });

  it('shows once the page is scrolled down and takes it back to the top', async () => {
    await scrollTo(BACK_TO_TOP_AFTER_PX + 1);
    expect(button()).not.toBeNull();
    await act(async () => button()?.click());
    expect(main.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: expect.any(String) });
  });

  it('hides again when scrolled back up', async () => {
    await scrollTo(1000);
    expect(button()).not.toBeNull();
    await scrollTo(0);
    await vi.waitFor(() => expect(button()).toBeNull());
  });
});
