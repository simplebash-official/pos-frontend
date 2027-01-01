/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { PhoneDisplay } from '../PhoneDisplay';

installDrawerTestEnv();

const success = vi.hoisted(() => vi.fn());
vi.mock('@/shared/notify', () => ({ notify: { success } }));

describe('PhoneDisplay', () => {
  let container: HTMLDivElement;
  let root: Root;
  const writeText = vi.fn();

  beforeEach(() => {
    success.mockReset();
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  const show = (secondaryPhone?: string) =>
    act(async () =>
      root.render(
        <TestHarness role="admin">
          <PhoneDisplay primaryPhone="0766665142" secondaryPhone={secondaryPhone} />
        </TestHarness>
      )
    );

  it('shows both numbers spaced and copies each without spaces', async () => {
    await show('+94 112345678');
    expect(container.textContent).toContain('076 666 5142');
    expect(container.textContent).toContain('+94 11 234 5678');

    const [first, second] = Array.from(container.querySelectorAll('button'));
    await act(async () => first.click());
    await act(async () => second.click());
    expect(writeText.mock.calls).toEqual([['0766665142'], ['+94112345678']]);
    expect(success.mock.calls[0][0].message).toContain('076 666 5142');
  });

  it('shows one number when there is no second', async () => {
    await show();
    expect(container.querySelectorAll('button')).toHaveLength(1);
  });
});
