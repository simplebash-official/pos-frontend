/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { notifications } from '@mantine/notifications';
import authReducer, { setUser, setUserPreferences } from '@/store/slices/authSlice';
import * as authApi from '@/features/auth/api/authApi';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { BillingScreenSection } from '@/features/settings/components/sections/BillingScreenSection';
import { BillingLayoutChooser } from '../BillingLayoutChooser';
import { useBillingLayout } from '../../hooks/useBillingLayout';

installDrawerTestEnv();

vi.mock('@/features/auth/api/authApi', () => ({ updateMyPreferencesApi: vi.fn() }));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const save = vi.mocked(authApi.updateMyPreferencesApi);
const show = vi.mocked(notifications.show);

const settle = () =>
  act(async () => {
    for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  });

/** The chooser wired to the saved preference, as the billing page uses it. */
const Chooser = () => {
  const [, setLayout] = useBillingLayout();
  return <BillingLayoutChooser onSelect={setLayout} />;
};

describe('choosing the billing layout', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof makeStore>;
  const makeStore = () => configureStore({ reducer: { auth: authReducer } });

  const render = async (ui: React.ReactNode) => {
    await act(async () => {
      root.render(
        <Provider store={store}>
          <MantineProvider>{ui}</MantineProvider>
        </Provider>
      );
    });
  };
  const card = (name: string) =>
    container.querySelector<HTMLButtonElement>(`[role="radio"][aria-label="${name}"]`)!;

  beforeEach(() => {
    vi.clearAllMocks();
    store = makeStore();
    store.dispatch(setUser({ id: 'u1', name: 'A', username: 'a', role: 'staff' }));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('starts with nothing chosen', async () => {
    await render(<Chooser />);
    expect(container.textContent).toContain('How do you want the billing screen?');
    expect(card('Classic').getAttribute('aria-checked')).toBe('false');
    expect(card('Counter').getAttribute('aria-checked')).toBe('false');
  });

  it('saves the choice to the account at once', async () => {
    save.mockResolvedValue(undefined as never);
    await render(<Chooser />);
    await act(async () => card('Counter').click());
    await settle();
    expect(store.getState().auth.user?.preferences?.billingLayout).toBe('counter');
    expect(save).toHaveBeenCalledWith({ billingLayout: 'counter' });
    expect(show).not.toHaveBeenCalled();
  });

  it('says so when the account could not be updated', async () => {
    save.mockRejectedValue(new Error('offline'));
    await render(<Chooser />);
    await act(async () => card('Classic').click());
    await settle();
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Layout not saved' }));
  });

  it('shows the saved layout in Settings and changes it there', async () => {
    save.mockResolvedValue(undefined as never);
    store.dispatch(setUserPreferences({ billingLayout: 'counter' }));
    await render(<BillingScreenSection />);
    expect(card('Counter').getAttribute('aria-checked')).toBe('true');
    expect(container.textContent).toContain('On a tablet or phone, billing always uses Classic.');
    await act(async () => card('Classic').click());
    await settle();
    expect(card('Classic').getAttribute('aria-checked')).toBe('true');
    expect(save).toHaveBeenCalledWith({ billingLayout: 'classic' });
  });
});
