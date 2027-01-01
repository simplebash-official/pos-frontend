/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { Customer } from '../../types';
import { JobCustomerCard } from '../JobCustomerCard';

installDrawerTestEnv();

const fetchCustomer = vi.fn();
vi.mock('../../api/customersApi', () => ({
  fetchCustomerById: (key: string) => fetchCustomer(key),
}));

const customer = (overrides: Partial<Customer> = {}): Customer => ({
  id: 'id_1',
  key: 'cus_1',
  name: 'Lasindu',
  primaryPhone: '0715361872',
  tags: [],
  outstandingBalanceCents: 0,
  totalPurchasesCents: 0,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  ...overrides,
});

describe('JobCustomerCard', () => {
  let container: HTMLDivElement;
  let root: Root;
  const writeText = vi.fn();

  const setClipboard = (value: unknown) =>
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });

  beforeEach(() => {
    fetchCustomer.mockReset().mockResolvedValue(customer());
    writeText.mockReset().mockResolvedValue(undefined);
    setClipboard({ writeText });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  const show = async () => {
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <JobCustomerCard customerKey="cus_1" customerName="LASINDU" />
        </TestHarness>
      );
    });
  };
  const text = () => container.textContent ?? '';
  const phoneRows = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('button.job-customer-phone'));
  const waitForRows = (count: number) =>
    act(async () => {
      await vi.waitFor(() => expect(phoneRows()).toHaveLength(count));
    });
  const click = (element: HTMLElement) => act(async () => element.click());

  it('opens the customer from the whole name row', async () => {
    await show();
    const link = container.querySelector('a.job-customer-name');
    expect(link?.getAttribute('href')).toBe('/customers?customerKey=cus_1');
    expect(link?.textContent).toBe('LASINDU');
  });

  it('shows the one number of the customer without a Primary tag', async () => {
    await show();
    await waitForRows(1);
    expect(fetchCustomer).toHaveBeenCalledWith('cus_1');
    expect(phoneRows()[0].textContent).toBe('071 536 1872Copy');
  });

  it('marks the main one of two numbers, and copies each on its own', async () => {
    fetchCustomer.mockResolvedValue(customer({ secondaryPhone: '0112345678' }));
    await show();
    await waitForRows(2);
    await click(phoneRows()[1]);
    expect(writeText).toHaveBeenCalledExactlyOnceWith('0112345678');
    expect(phoneRows()[0].textContent).toBe('071 536 1872PrimaryCopy');
    expect(phoneRows()[1].textContent).toBe('011 234 5678Copied');
  });

  it('offers to copy again after two seconds', async () => {
    await show();
    await waitForRows(1);
    vi.useFakeTimers();
    await click(phoneRows()[0]);
    expect(phoneRows()[0].dataset.state).toBe('copied');
    await act(async () => vi.advanceTimersByTime(1999));
    expect(phoneRows()[0].dataset.state).toBe('copied');
    await act(async () => vi.advanceTimersByTime(1));
    expect(phoneRows()[0].dataset.state).toBe('ready');
  });

  it('says so when the browser refuses to copy, and copies on the next try', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    await show();
    await waitForRows(1);
    await click(phoneRows()[0]);
    expect(phoneRows()[0].textContent).toBe('071 536 1872Could not copy');
    await click(phoneRows()[0]);
    expect(phoneRows()[0].textContent).toBe('071 536 1872Copied');
  });

  it('says so when the page has no clipboard at all', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');
    await show();
    await waitForRows(1);
    await click(phoneRows()[0]);
    expect(phoneRows()[0].textContent).toBe('071 536 1872Could not copy');
  });

  it('shows no number while the customer is loading', async () => {
    fetchCustomer.mockReturnValue(new Promise(() => undefined));
    await show();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(phoneRows()).toHaveLength(0);
    expect(text()).toContain('LASINDU');
  });

  it('shows why the read failed and loads the numbers on Try again', async () => {
    fetchCustomer.mockRejectedValueOnce(new Error('Customer not found'));
    await show();
    await act(async () => {
      await vi.waitFor(() =>
        expect(text()).toContain('Could not load this customer: Customer not found')
      );
    });
    expect(phoneRows()).toHaveLength(0);
    const again = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Try again'
    ) as HTMLButtonElement;
    await click(again);
    await waitForRows(1);
    expect(text()).not.toContain('Could not load this customer');
  });
});
