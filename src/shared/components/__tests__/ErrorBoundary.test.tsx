// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router-dom';
import { installDrawerTestEnv } from '../drawer/testEnv';
import { ErrorBoundary, PageErrorBoundary } from '../ErrorBoundary';

let isBroken = true;
const BillingPage = () => {
  if (isBroken) throw new Error('Cannot read properties of undefined');
  return <div>billing page</div>;
};

describe('PageErrorBoundary', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    installDrawerTestEnv();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    isBroken = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <>
              <Link to="/invoices">Invoices</Link>
              <Outlet />
            </>
          ),
          errorElement: <ErrorBoundary />,
          children: [
            {
              errorElement: <PageErrorBoundary />,
              children: [
                { path: 'billing', element: <BillingPage /> },
                { path: 'invoices', element: <div>invoices page</div> },
              ],
            },
          ],
        },
      ],
      { initialEntries: ['/billing'] }
    );
    act(() =>
      root.render(
        <MantineProvider>
          <RouterProvider router={router} />
        </MantineProvider>
      )
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  const click = (label: string) =>
    act(async () =>
      [...container.querySelectorAll<HTMLElement>('button, a')]
        .find((element) => element.textContent === label)
        ?.click()
    );

  it('keeps the menu, and says what to do without the technical error', () => {
    expect(container.textContent).toContain('Invoices');
    expect(container.textContent).toContain('This page has a problem');
    expect(container.textContent).not.toContain('undefined');
  });

  it('shows the page again when Try again works', async () => {
    isBroken = false;
    await click('Try again');
    expect(container.textContent).toContain('billing page');
  });

  it('lets the person open another page', async () => {
    await click('Invoices');
    expect(container.textContent).toContain('invoices page');
  });
});
