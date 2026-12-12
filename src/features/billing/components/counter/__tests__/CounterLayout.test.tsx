/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { LayoutTier } from '@/shared/hooks/useResponsive';
import type { BillingPane } from '../../BillingTabBar';
import { CounterLayout } from '../CounterLayout';

installDrawerTestEnv();

const screen = vi.hoisted(() => ({ tier: 'mobile' as LayoutTier }));
vi.mock('@/shared/hooks/useResponsive', () => ({
  useLayoutTier: () => screen.tier,
  useIsMobile: () => screen.tier === 'mobile',
}));
vi.mock('../../../hooks/useCart', () => ({
  useCartItems: () => ({ itemCount: 1, totalUnitCount: 1, lastRemovedItem: null }),
}));
vi.mock('../../../hooks/useCheckout', () => ({ useCheckout: () => ({ data: undefined }) }));
vi.mock('../CounterScanBar', () => ({ CounterScanBar: () => <div>scan bar</div> }));
vi.mock('../CounterCartTable', () => ({ CounterCartTable: () => <div>bill table</div> }));
vi.mock('../../CustomerStrip', () => ({ CustomerStrip: () => null }));
vi.mock('../../PaymentPanel', () => ({ PaymentPanel: () => <div>payment panel</div> }));

const Harness = () => {
  const [pane, setPane] = useState<BillingPane>('catalog');
  return (
    <CounterLayout
      activePane={pane}
      onChangePane={setPane}
      onOpenJobs={vi.fn()}
      isProcessing={false}
      onCompleteCheckout={vi.fn()}
      onOpenCustomerPicker={vi.fn()}
      onOpenOrderDiscount={vi.fn()}
      onOpenDocumentPreview={vi.fn()}
      onNudgeNewestQty={vi.fn()}
      paymentPanelRef={null}
    />
  );
};

describe('how the Counter layout arranges itself', () => {
  let root: Root;
  let container: HTMLDivElement;
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (tier: LayoutTier) => {
    screen.tier = tier;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MantineProvider>
          <Harness />
        </MantineProvider>
      );
    });
  };
  const tab = (name: string) =>
    Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.endsWith(name))!;
  const text = () => container.textContent;

  it.each(['desktop', 'tablet'] as const)('shows bill and payment together on a %s', async (t) => {
    await render(t);
    expect(text()).toContain('bill table');
    expect(text()).toContain('payment panel');
  });

  it('shows one of bill or payment on a phone, switched by its two tabs', async () => {
    await render('mobile');
    expect(text()).toContain('bill table');
    expect(text()).not.toContain('payment panel');
    expect(tab('Catalog')).toBeUndefined();
    await act(async () => tab('Pay').click());
    expect(text()).toContain('payment panel');
    expect(text()).not.toContain('bill table');
    await act(async () => tab('Cart').click());
    expect(text()).toContain('bill table');
  });
});
