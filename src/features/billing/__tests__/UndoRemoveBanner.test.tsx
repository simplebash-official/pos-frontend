import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import type { CartItem } from '@/store/slices/cartSlice';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { UndoRemoveBanner } from '../components/UndoRemoveBanner';

const renderBanner = (props: Partial<Parameters<typeof UndoRemoveBanner>[0]> = {}) => {
  const defaultProps = {
    item: { id: 'line-1', name: 'Unisex Fleece Hoodie (Navy Blue - M)' } as CartItem,
    onUndo: vi.fn(),
    onDismiss: vi.fn(),
    durationMs: 4000,
    ...props,
  };

  return renderToString(
    <MantineProvider>
      <LayoutTierProvider>
        <UndoRemoveBanner {...defaultProps} />
      </LayoutTierProvider>
    </MantineProvider>
  ).replace(/<!-- -->/g, '');
};

describe('UndoRemoveBanner', () => {
  it('renders the removed product name and "Removed" label', () => {
    const html = renderBanner({ item: { id: 'line-1', name: 'Cordless Drill 18V' } as CartItem });
    expect(html).toContain('Removed');
    expect(html).toContain('Cordless Drill 18V');
  });

  it('renders the initial countdown on the undo button', () => {
    const html = renderBanner({ durationMs: 4000 });
    expect(html).toContain('Undo');
    expect(html).toContain('(4s)');
  });

  it('calculates initial seconds according to durationMs', () => {
    const html = renderBanner({ durationMs: 7000 });
    expect(html).toContain('(7s)');
  });

  it('renders the dismiss close action button', () => {
    const html = renderBanner();
    expect(html).toContain('aria-label="Dismiss"');
  });

  it('contains the smooth countdown progress bar element', () => {
    const html = renderBanner();
    expect(html).toContain('width:100%');
  });
});
