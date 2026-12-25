/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { AuthUser } from '@/features/auth/types';
import authReducer, { logout, setUser } from '@/store/slices/authSlice';
import { ForgetDataOnSignOut } from '../ForgetDataOnSignOut';

installDrawerTestEnv();
vi.mock('@/features/auth/api/authApi', () => ({ getMeApi: vi.fn() }));

const person = (id: string) => ({ id, name: id }) as AuthUser;

describe('ForgetDataOnSignOut', () => {
  it('drops everything downloaded when the person signs out, and nothing before', async () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    const client = new QueryClient();
    const root = createRoot(document.createElement('div'));
    client.setQueryData(['public'], 1);
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={client}>
            <ForgetDataOnSignOut />
          </QueryClientProvider>
        </Provider>
      );
    });
    await act(async () => store.dispatch(setUser(person('owner'))));
    expect(client.getQueryData(['public'])).toBe(1);

    client.setQueryData(['products'], [{ costCents: 900 }]);
    await act(async () => store.dispatch(setUser({ ...person('owner'), name: 'Renamed' })));
    expect(client.getQueryData(['products'])).toBeDefined();

    await act(async () => store.dispatch(logout()));
    expect(client.getQueryData(['products'])).toBeUndefined();
    act(() => root.unmount());
  });
});
