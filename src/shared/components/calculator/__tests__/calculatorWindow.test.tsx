/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { mantineTheme } from '@/styles/theme';
import { CalculatorProvider, useGlobalCalculator } from '../index';

const STORAGE_KEY = 'simplebash_calculator_history';
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/shared/notify', () => ({ notify }));

let calculator: ReturnType<typeof useGlobalCalculator>;
const Grab = () => {
  const value = useGlobalCalculator();
  useEffect(() => {
    calculator = value;
  }, [value]);
  return null;
};

let root: Root;
const writeText = vi.fn();

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  localStorage.removeItem(STORAGE_KEY);
  writeText.mockReset().mockResolvedValue(undefined);
  notify.success.mockReset();
  notify.error.mockReset();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <MantineProvider theme={mantineTheme}>
        <LayoutTierProvider>
          <CalculatorProvider>
            <Grab />
          </CalculatorProvider>
        </LayoutTierProvider>
      </MantineProvider>
    )
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
  vi.useRealTimers();
});

const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
const open = async (...args: Parameters<typeof calculator.openCalculator>) => {
  await act(async () => calculator.openCalculator(...args));
  await wait(500);
};
const button = (name: string) => {
  const found = [...document.querySelectorAll('button')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === name
  );
  if (!found) throw new Error(`No button "${name}"`);
  return found;
};
const tap = (name: string) => act(async () => button(name).click());
const tapAll = async (keys: string) => {
  for (const key of keys.split(' ')) await tap(key);
};
const type = async (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  await act(async () => void document.body.dispatchEvent(event));
  return event;
};
const pointer = (name: string, kind: string) =>
  act(async () => void button(name).dispatchEvent(new MouseEvent(kind, { bubbles: true })));
const shown = () => document.querySelector('.calc-number')?.textContent;

describe('calculator window', () => {
  it('works out a sum from taps, with commas', async () => {
    await open();
    await tapAll('1 2 0 0 × 3 =');
    expect(shown()).toBe('3,600');
  });

  it('works out a sum from the keyboard and lights each key by itself', async () => {
    await open();
    await type('7');
    await wait(100);
    await type('*');
    // The 7 is still lit: the next key did not cut it short, nor will its timer end this one.
    expect(button('7').dataset.lit).toBe('true');
    expect(button('×').dataset.lit).toBe('true');
    await wait(60);
    expect(button('7').dataset.lit).toBeUndefined();
    expect(button('×').dataset.lit).toBe('true');
    await type('6');
    await type('Enter');
    expect(shown()).toBe('42');
  });

  it('marks the operator that waits for its second number', async () => {
    await open();
    await tapAll('5 +');
    expect(button('+').dataset.pending).toBe('true');
    await tap('2');
    expect(button('+').dataset.pending).toBeUndefined();
  });

  it('deletes one digit on a tap and everything on a long press', async () => {
    await open();
    await tapAll('9 + 1 2 3');
    await pointer('Delete', 'pointerdown');
    await wait(100);
    await pointer('Delete', 'pointerup');
    await tap('Delete');
    expect(shown()).toBe('12');

    await pointer('Delete', 'pointerdown');
    await wait(500);
    expect(shown()).toBe('0');
    await tapAll('4');
    await pointer('Delete', 'pointerup');
    await tap('Delete'); // the click that ends the press
    expect(shown()).toBe('4');
    await tapAll('=');
    expect(shown()).toBe('4'); // the 9 + is gone too
  });

  it('copies with Ctrl+C and Cmd+C and keeps the number', async () => {
    await open();
    await tapAll('4 2');
    await type('c', { ctrlKey: true });
    await type('c', { metaKey: true });
    expect(writeText.mock.calls).toEqual([['42'], ['42']]);
    expect(notify.success).toHaveBeenCalledTimes(2);
    expect(shown()).toBe('42');
  });

  it('says so when the browser refuses to copy', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    await open();
    await tap('Copy Result');
    expect(notify.error).toHaveBeenCalledOnce();
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('leaves other shortcuts alone, and clears with a plain C', async () => {
    await open();
    await tapAll('4 2');
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect((await type('5', init)).defaultPrevented).toBe(false);
    }
    expect(shown()).toBe('42');
    await type('c');
    expect(shown()).toBe('0');
  });

  it('gives a field the answer of an unfinished sum', async () => {
    const onSelectResult = vi.fn();
    await open({ initialValue: 12, onSelectResult });
    expect(shown()).toBe('12');
    await tapAll('+ 5');
    await tap('Use Value');
    expect(onSelectResult.mock.calls).toEqual([['17']]);
    expect(calculator.isOpen).toBe(false);
  });

  it('gives a field nothing when the sum fails', async () => {
    const onSelectResult = vi.fn();
    await open({ initialValue: 12, onSelectResult });
    await tapAll('÷ 0');
    await tap('Use Value');
    expect(onSelectResult).not.toHaveBeenCalled();
    expect(shown()).toBe('Cannot divide by 0');
    expect(button('Use Value').disabled).toBe(true);
  });

  it('forgets the field when it is opened again with Alt+C', async () => {
    await open({ initialValue: 12, onSelectResult: vi.fn(), title: 'Cost' });
    await act(async () => calculator.closeCalculator());
    await wait(500);
    await act(async () => calculator.toggleCalculator());
    await wait(500);
    expect(calculator.options).toBeNull();
    expect(shown()).toBe('0');
    expect(() => button('Use Value')).toThrow();
  });

  it('saves the history, covers the keypad with it and recalls a result', async () => {
    await open();
    await tapAll('6 × 7 = AC');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject([
      { expression: '6 × 7 =', result: '42' },
    ]);
    await tap('History');
    expect(document.querySelector('.calc-keypad')?.hasAttribute('inert')).toBe(true);
    await act(async () => document.querySelector<HTMLElement>('.calc-history-item')!.click());
    expect(shown()).toBe('42');
    expect(document.querySelector('.calc-keypad')?.hasAttribute('inert')).toBe(false);

    await tap('History');
    await tap('Clear History');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([]);
  });

  it('puts the focus on the calculator, not on the close button', async () => {
    await open();
    expect(document.activeElement?.className).toBe('calc');
  });

  it('keeps the focus there when a key is clicked', async () => {
    await open();
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    await act(async () => void button('7').dispatchEvent(down));
    expect(down.defaultPrevented).toBe(true);
  });
});
