/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { PriceInput } from '../PriceInput';

const Harness = ({ start, spy }: { start: number | null; spy: (c: number | null) => void }) => {
  const [cents, setCents] = useState(start);
  return (
    <MantineProvider>
      <PriceInput
        valueCents={cents}
        onChangeCents={(c) => {
          spy(c);
          setCents(c);
        }}
      />
    </MantineProvider>
  );
};

describe('PriceInput', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    // Mantine reads matchMedia for the colour scheme.
    window.matchMedia ??= ((q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const input = () => container.querySelector('input') as HTMLInputElement;
  const type = async (value: string) => {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input(), value);
      input().dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  it('shows a price of 0 as 0 and says it will be free', async () => {
    await act(async () => root.render(<Harness start={0} spy={vi.fn()} />));
    expect(input().value).toBe('Rs. 0.00');
    expect(container.textContent).toContain('This will be free');
  });

  it('is empty with no price, and tells a typed 0 from an emptied box', async () => {
    const spy = vi.fn();
    await act(async () => root.render(<Harness start={null} spy={spy} />));
    expect(input().value).toBe('');
    expect(container.textContent).not.toContain('This will be free');
    await type('0');
    expect(spy).toHaveBeenLastCalledWith(0);
    await type('');
    expect(spy).toHaveBeenLastCalledWith(null);
  });
});
