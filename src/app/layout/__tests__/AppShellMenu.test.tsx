/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from '../AppShell';
import type { LayoutTier } from '@/shared/hooks/useResponsive';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tier: LayoutTier = 'tablet';
vi.mock('@/shared/hooks/useResponsive', () => ({ useLayoutTier: () => tier }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
vi.mock('@/store/hooks', () => ({ useAppDispatch: () => vi.fn(), useAppSelector: () => true }));
vi.mock('@/features/settings', () => ({ useShopProfile: () => ({ shopProfile: null }) }));
vi.mock('@/features/account', () => ({ useCloudState: () => ({ state: { linked: false } }) }));
vi.mock('@/shared/hooks/usePermissions', () => ({ useHasPermission: () => false }));
vi.mock('@/shared/hooks/useShortcuts', () => ({ useAppShortcuts: () => undefined }));
vi.mock('@/shared/components/calculator', () => ({ useGlobalCalculator: () => ({}) }));
vi.mock('@/shared/components/GlobalQuickSearchModal', () => ({
  GlobalQuickSearchModal: () => null,
}));
vi.mock('@/app/update/UpdateSpotlight', () => ({ UpdateSpotlight: () => null }));
vi.mock('@/features/labels/components/LabelPrintOfferHost', () => ({
  LabelPrintOfferHost: () => null,
}));
// jsdom cannot animate.
vi.mock('../useShellWidthTransition', () => ({ useShellWidthTransition: () => undefined }));
vi.mock('../useRouteFade', () => ({ useRouteFade: () => undefined }));
vi.mock('../Header', () => ({
  Header: ({ toggle }: { toggle: () => void }) => <button onClick={toggle}>burger</button>,
}));
vi.mock('../Sidebar', () => ({
  Sidebar: ({ isRail, closeMobile }: { isRail?: boolean; closeMobile: () => void }) =>
    isRail ? <nav>strip</nav> : <button onClick={closeMobile}>named link</button>,
}));

describe('AppShell menu at medium widths', () => {
  it('opens the named menu over the strip from the burger, and a link closes it', async () => {
    (window as { matchMedia?: unknown }).matchMedia = () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const drawer = () => document.querySelector('[role="dialog"]');
    const button = (text: string) =>
      [...document.querySelectorAll('button')].find((b) => b.textContent === text)!;
    const render = () =>
      act(async () => {
        root.render(
          <MantineProvider env="test">
            <MemoryRouter>
              <AppShell />
            </MemoryRouter>
          </MantineProvider>
        );
      });

    await render();
    expect(container.textContent).toContain('strip');
    expect(drawer()).toBeNull();

    await act(async () => button('burger').click());
    expect(drawer()?.textContent).toContain('named link');
    expect(container.textContent).toContain('strip');

    await act(async () => button('named link').click());
    expect(drawer()).toBeNull();

    // Open, then widen to desktop: the menu must not stay up.
    await act(async () => button('burger').click());
    tier = 'desktop';
    await render();
    expect(drawer()).toBeNull();
    act(() => root.unmount());
  });
});
