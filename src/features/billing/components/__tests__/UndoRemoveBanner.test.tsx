// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import type { CartItem } from '@/store/slices/cartSlice';
import { UndoRemoveBanner } from '../UndoRemoveBanner';

installDrawerTestEnv();

const cable = (id: string) => ({ id, name: 'Cable' }) as CartItem;

describe('UndoRemoveBanner', () => {
  let root: Root;
  const onDismiss = vi.fn();
  const show = (item: CartItem) =>
    act(async () =>
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <UndoRemoveBanner item={item} onUndo={vi.fn()} onDismiss={onDismiss} />
          </LayoutTierProvider>
        </MantineProvider>
      )
    );
  const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

  beforeEach(() => {
    vi.useFakeTimers();
    onDismiss.mockReset();
    root = createRoot(document.body.appendChild(document.createElement('div')));
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('gives a second item with the same name its full time', async () => {
    await show(cable('line-1'));
    await pass(3_000);
    await show(cable('line-2'));
    await pass(3_000);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1_000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
