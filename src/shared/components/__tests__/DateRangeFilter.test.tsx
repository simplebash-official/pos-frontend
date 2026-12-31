/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { DayRange } from '@/shared/lib/date';
import { DateRangeFilter } from '../DateRangeFilter';

installDrawerTestEnv();

const PRESETS = [{ label: 'That week', value: { from: '2020-03-02', to: '2020-03-08' } }];

describe('DateRangeFilter', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onChange = vi.fn();

  beforeEach(() => {
    onChange.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (value: DayRange | null) =>
    act(async () =>
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <UiScaleProvider>
              <DateRangeFilter
                label="Created"
                value={value}
                onChange={onChange}
                presets={PRESETS}
              />
            </UiScaleProvider>
          </LayoutTierProvider>
        </MantineProvider>
      )
    );
  const field = () => container.querySelector('[data-dates-input]') as HTMLElement;
  const day = (label: string) =>
    document.querySelector<HTMLElement>(`button[aria-label="${label}"]`);
  const open = async () => {
    await act(async () => field().click());
    await vi.waitFor(() => expect(day('10 March 2020')).not.toBeNull());
  };

  it('says what it filters, and which days', async () => {
    await render(null);
    expect(field().textContent).toBe('Created');
    await render(PRESETS[0].value);
    expect(field().textContent).toBe('Created: That week');
    await render({ from: '2020-03-10', to: '2020-03-12' });
    expect(field().textContent).toBe('Created: 10 Mar 2020 – 12 Mar 2020');
    await render({ from: '2020-03-10', to: '2020-03-10' });
    expect(field().textContent).toBe('Created: 10 Mar 2020');
  });

  it('waits for the last day before it filters', async () => {
    await render({ from: '2020-03-03', to: '2020-03-04' });
    await open();
    await act(async () => day('10 March 2020')?.click());
    expect(onChange).not.toHaveBeenCalled();
    expect(field().textContent).toBe('Created: 10 Mar 2020 –');
    await act(async () => day('12 March 2020')?.click());
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ from: '2020-03-10', to: '2020-03-12' });
  });

  it('keeps the filter it had when it is closed half way', async () => {
    await render({ from: '2020-03-03', to: '2020-03-04' });
    await open();
    await act(async () => day('10 March 2020')?.click());
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(field().textContent).toBe('Created: 3 Mar 2020 – 4 Mar 2020');
  });

  it('clears to any day', async () => {
    await render(PRESETS[0].value);
    const clear = container.querySelector<HTMLElement>('[aria-label="Clear: Created"]');
    await act(async () => clear?.click());
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  });
});
