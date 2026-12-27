/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { Provider } from 'react-redux';
import { MantineProvider, Modal } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { store } from '@/store';
import { loginSuccess, logout } from '@/store/slices/authSlice';
import type { AuthUser } from '@/features/auth/types';
import { mantineTheme } from '@/styles/theme';
import { CalculatorProvider, useGlobalCalculator } from '../index';
import { keepOnScreen } from '../floatingCalculator';

// framer-motion does not follow the fake clock, so a closing window would never be gone.
MotionGlobalConfig.skipAnimations = true;

const STORAGE_KEY = 'simplebash_calculator_history';
const WINDOW_KEY = 'simplebash_calculator_window';
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/shared/notify', () => ({ notify }));

let calculator: ReturnType<typeof useGlobalCalculator>;
const shortcut = vi.fn();
const closeBehind = vi.fn();
const Page = ({ windowBehind }: { windowBehind: boolean }) => {
  const value = useGlobalCalculator();
  useEffect(() => {
    calculator = value;
  }, [value]);
  useAppShortcuts([
    { key: 'Alt+C', ignoreInput: true, handler: () => value.toggleCalculator() },
    { key: ['F2', '5'], handler: shortcut },
  ]);
  return (
    <>
      <input aria-label="scan" />
      <button type="button" aria-label="keeps scan box" onMouseDown={(e) => e.preventDefault()} />
      <Modal opened={windowBehind} onClose={closeBehind} title="Behind" />
    </>
  );
};

let root: Root;
const writeText = vi.fn();
const signIn = (id: string) =>
  act(async () => void store.dispatch(loginSuccess({ user: { id } as AuthUser, token: 't' })));

const mount = async (windowBehind = false) => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <Provider store={store}>
        <MantineProvider theme={mantineTheme}>
          <LayoutTierProvider>
            <CalculatorProvider>
              <Page windowBehind={windowBehind} />
            </CalculatorProvider>
          </LayoutTierProvider>
        </MantineProvider>
      </Provider>
    )
  );
};
const unmount = async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
};

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(WINDOW_KEY);
  writeText.mockReset().mockResolvedValue(undefined);
  for (const mock of [notify.success, notify.error, shortcut, closeBehind]) mock.mockReset();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await signIn('mayura');
  await mount();
});

afterEach(async () => {
  await unmount();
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

  it('copies from the number too, and shows a tick for a moment', async () => {
    await open();
    await tapAll('4 2');
    await act(async () => document.querySelector<HTMLElement>('.calc-number')!.click());
    expect(writeText.mock.calls).toEqual([['42']]);
    expect(button('Copied!').querySelector('.tabler-icon-check')).not.toBeNull();
    await wait(1500);
    expect(button('Copy Result').querySelector('.tabler-icon-copy')).not.toBeNull();
  });

  it('copies nothing while it shows an error', async () => {
    await open();
    await tapAll('8 ÷ 0 =');
    await act(async () => document.querySelector<HTMLElement>('.calc-number')!.click());
    expect(button('Copy Result').disabled).toBe(true);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('closes with its own red close button', async () => {
    await open();
    expect(button('Close').dataset.danger).toBe('true');
    expect(button('History').dataset.danger).toBeUndefined();
    await tap('Close');
    await wait(500);
    expect(calculator.isOpen).toBe(false);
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

describe('floating calculator', () => {
  const floating = () => document.querySelector<HTMLElement>('.calc-window');
  const scanBox = () => document.querySelector<HTMLInputElement>('[aria-label="scan"]')!;
  const popOut = async () => {
    await open();
    await tapAll('4 2');
    await tap('Pop out');
    await wait(500);
  };
  const key = async (name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: name,
      bubbles: true,
      cancelable: true,
      ...init,
    });
    await act(async () => void document.activeElement!.dispatchEvent(event));
  };
  const drag = async (from: [number, number], to: [number, number]) => {
    const bar = document.querySelector<HTMLElement>('.calc-titlebar')!;
    bar.setPointerCapture = vi.fn();
    const send = (kind: string, [clientX, clientY]: [number, number]) =>
      act(
        async () =>
          void bar.dispatchEvent(new MouseEvent(kind, { bubbles: true, clientX, clientY }))
      );
    await send('pointerdown', from);
    await send('pointermove', to);
    await send('pointerup', to);
    await wait(50);
  };
  const saved = () => JSON.parse(localStorage.getItem(WINDOW_KEY)!);

  it('pops out with its sum, leaves the page free and has the keyboard', async () => {
    await popOut();
    expect(document.querySelector('.mantine-Modal-content')).toBeNull();
    expect(shown()).toBe('42');
    expect(floating()!.dataset.active).toBe('true');
    await key('1');
    expect(shown()).toBe('421');
  });

  it('takes keys only while it is active', async () => {
    await popOut();
    await act(async () => scanBox().focus());
    expect(floating()!.dataset.active).toBeUndefined();
    await key('7');
    expect(shown()).toBe('42');

    // A tap on a key makes it active again, though the keys themselves never take the focus.
    await pointer('7', 'pointerdown');
    expect(floating()!.dataset.active).toBe('true');
    await key('7');
    expect(shown()).toBe('427');
  });

  it('keeps its keys from the shortcuts of the POS, except Alt+C', async () => {
    await popOut();
    await key('5');
    await key('F2');
    expect(shortcut).not.toHaveBeenCalled();
    await key('c', { altKey: true, code: 'KeyC' });
    await wait(500);
    expect(floating()).toBeNull();
    await key('F2');
    expect(shortcut).toHaveBeenCalledOnce();
  });

  it('stays open on Esc and does not close the window behind it', async () => {
    await popOut();
    await unmount();
    await mount(true);
    await wait(500);
    await act(async () => floating()!.focus());
    await key('Escape');
    // Also from one of its buttons, reached with Tab.
    await act(async () => floating()!.querySelector('button')!.focus());
    await key('Escape');
    expect(closeBehind).not.toHaveBeenCalled();
    expect(floating()).not.toBeNull();
    await act(async () => document.querySelector<HTMLElement>('.mantine-Modal-close')!.focus());
    await key('Escape');
    expect(closeBehind).toHaveBeenCalled();
  });

  it('gives the keyboard back to the scan box when it closes', async () => {
    await act(async () => scanBox().focus());
    await popOut();
    await tap('Close');
    await wait(500);
    expect(floating()).toBeNull();
    expect(document.activeElement).toBe(scanBox());
  });

  it('gives the keyboard back when a control that protects the scan box is clicked', async () => {
    await act(async () => scanBox().focus());
    await popOut();
    await act(async () => {
      button('keeps scan box').dispatchEvent(
        new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      );
    });
    expect(document.activeElement).toBe(scanBox());
  });

  it('moves with the pointer, stops at the edges and remembers its place', async () => {
    await popOut();
    await drag([10, 10], [210, 110]);
    expect(saved().place).toEqual({ x: 200, y: 100 });
    await drag([210, 110], [-500, 60]);
    expect(saved().place).toEqual({ x: 0, y: 50 });
  });

  it('is not dragged by its buttons', async () => {
    await popOut();
    const before = floating()!.style.transform;
    const history = button('History');
    const send = (kind: string, clientX: number) =>
      act(
        async () =>
          void history.dispatchEvent(new MouseEvent(kind, { bubbles: true, clientX, clientY: 0 }))
      );
    await send('pointerdown', 0);
    await send('pointermove', 80);
    expect(floating()!.style.transform).toBe(before);
  });

  it('moves in the pointer event itself, and measures only when it is grabbed', async () => {
    await popOut();
    const bar = document.querySelector<HTMLElement>('.calc-titlebar')!;
    bar.setPointerCapture = vi.fn();
    const measured = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get');
    const send = (kind: string, clientX: number) =>
      bar.dispatchEvent(new MouseEvent(kind, { bubbles: true, clientX, clientY: 0 }));
    await act(async () => void send('pointerdown', 0));
    measured.mockClear();
    // No waiting between the event and the check: a real window is never a step behind.
    send('pointermove', 30);
    expect(floating()!.style.transform).toBe('translate3d(30px, 0px, 0)');
    send('pointermove', 75);
    expect(floating()!.style.transform).toBe('translate3d(75px, 0px, 0)');
    expect(measured).not.toHaveBeenCalled();
    measured.mockRestore();
    await act(async () => void send('pointerup', 75));
  });

  it('is there after a refresh with its number, without taking the keyboard', async () => {
    await popOut();
    await tapAll('+ 8');
    await unmount();
    await mount();
    expect(shown()).toBe('8');
    expect(floating()!.contains(document.activeElement)).toBe(false);
    await tap('=');
    expect(shown()).toBe('50');
  });

  it('is gone after signing out, and the next person does not get it', async () => {
    await popOut();
    await act(async () => void store.dispatch(logout()));
    await wait(500);
    expect(floating()).toBeNull();
    expect(localStorage.getItem(WINDOW_KEY)).toBeNull();
    await signIn('kasun');
    expect(floating()).toBeNull();
  });

  it('does not show what was saved for someone else', async () => {
    await popOut();
    const mine = localStorage.getItem(WINDOW_KEY)!;
    await unmount();
    await signIn('kasun');
    localStorage.setItem(WINDOW_KEY, mine);
    await mount();
    expect(floating()).toBeNull();
  });

  it('opens floating next time with a new sum, until it is put back in the center', async () => {
    await popOut();
    await tap('Close');
    await wait(500);
    await open();
    expect(floating()).not.toBeNull();
    expect(shown()).toBe('0');

    await tapAll('9');
    await tap('Back to the center');
    await wait(500);
    expect(floating()).toBeNull();
    expect(shown()).toBe('9');
    await act(async () => calculator.closeCalculator());
    await wait(500);
    await open();
    expect(floating()).toBeNull();
  });

  it('keeps its sum when it is opened while already open', async () => {
    await popOut();
    await act(async () => scanBox().focus());
    await open();
    expect(shown()).toBe('42');
    expect(floating()!.dataset.active).toBe('true');
  });

  it('leaves a money field its own centered calculator, with one shared history', async () => {
    await popOut();
    const onSelectResult = vi.fn();
    await open({ initialValue: 6, onSelectResult });
    const centered = document.querySelector('.mantine-Modal-content')!;
    expect(centered.querySelector('.calc-number')!.textContent).toBe('6');
    await type('*');
    await type('7');
    await tap('Use Value');
    await wait(500);
    expect(onSelectResult.mock.calls).toEqual([['42']]);
    expect(shown()).toBe('42'); // the floating one, untouched
    expect(saved().sum.expression).toBe('');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toHaveLength(1);
  });

  it('drops the link to the field when the calculator of a field pops out', async () => {
    await open({ initialValue: 6, onSelectResult: vi.fn() });
    await tap('Pop out');
    await wait(500);
    expect(shown()).toBe('6');
    expect(() => button('Use Value')).toThrow();
  });
});

describe('keepOnScreen', () => {
  const size = { width: 320, height: 540 };
  it.each([
    [
      { x: 100, y: 50 },
      { width: 1400, height: 900 },
      { x: 100, y: 50 },
    ],
    [
      { x: 1300, y: 800 },
      { width: 1400, height: 900 },
      { x: 1080, y: 360 },
    ],
    [
      { x: -20, y: -5 },
      { width: 1400, height: 900 },
      { x: 0, y: 0 },
    ],
    // Shorter than the window: the title bar stays in reach.
    [
      { x: 0, y: 40 },
      { width: 1400, height: 400 },
      { x: 0, y: 0 },
    ],
  ])('%j on %j is %j', (place, screen, expected) => {
    expect(keepOnScreen(place, size, screen)).toEqual(expected);
  });
});
