/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequirePermission } from '../components/RequirePermission';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// What the backend puts in each role's token (see `core::constants::roles`): Admin and Manager
// hold `bundles:manage`; Staff only `bundles:use`.
const STAFF = [PERMISSIONS.BILLING_WRITE, PERMISSIONS.BUNDLES_USE];
const MANAGER = [...STAFF, PERMISSIONS.BUNDLES_MANAGE];

const createMockStore = (permissions: string[]) =>
  configureStore({
    reducer: {
      auth: () => ({
        user: { id: 'u1', name: 'T', username: 't', role: 'staff', permissions },
        permissions,
      }),
    },
  });

const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('Bundles route guarding by permission', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const renderAtBundles = async (permissions: string[]) => {
    await act(async () => {
      root.render(
        <Provider store={createMockStore(permissions)}>
          <MemoryRouter initialEntries={[ROUTES.INVENTORY_BUNDLES]}>
            <Routes>
              <Route
                path={ROUTES.INVENTORY_BUNDLES}
                element={
                  <RequirePermission permissions={[PERMISSIONS.BUNDLES_MANAGE]}>
                    <div>Bundles Protected Area</div>
                  </RequirePermission>
                }
              />
              <Route path={ROUTES.DASHBOARD} element={<div>Dashboard Fallback Area</div>} />
            </Routes>
          </MemoryRouter>
        </Provider>
      );
    });
    await flush();
  };

  it('lets a manager in', async () => {
    await renderAtBundles(MANAGER);
    expect(container.textContent).toContain('Bundles Protected Area');
  });

  it('keeps staff out, since they may only load bundles', async () => {
    await renderAtBundles(STAFF);
    expect(container.textContent).toContain('Dashboard Fallback Area');
  });

  it('sends someone without the manage permission to the dashboard', async () => {
    await renderAtBundles([PERMISSIONS.BILLING_WRITE, PERMISSIONS.CUSTOMERS_WRITE]);
    expect(container.textContent).not.toContain('Bundles Protected Area');
    expect(container.textContent).toContain('Dashboard Fallback Area');
  });

  it('sends someone with no permissions at all to the dashboard', async () => {
    await renderAtBundles([]);
    expect(container.textContent).toContain('Dashboard Fallback Area');
  });
});
