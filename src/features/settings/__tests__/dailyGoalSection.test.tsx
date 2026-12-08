/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DailyGoalSection } from '../components/sections/DailyGoalSection';

const save = { mutateAsync: vi.fn(), isPending: false };
const useShopProfile = vi.fn();
const fetchDashboardDay = vi.fn();

vi.mock('../hooks/useSaveDailyGoal', () => ({ useSaveDailyGoal: () => save }));
vi.mock('../hooks/useShopProfile', () => ({ useShopProfile: () => useShopProfile() }));
vi.mock('@/features/dashboard/api/dashboardApi', () => ({
  fetchDashboardDay: () => fetchDashboardDay(),
}));
vi.mock('@/shared/notify', () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

const day = (suggestedGoalCents: number | null) => ({
  today: '2026-12-08',
  todaySalesCents: 0,
  last7Days: [],
  sameWeekdayLastWeekSalesCents: 0,
  changeVsLastWeekCents: 0,
  goalCents: null,
  suggestedGoalCents,
  progressBasisPoints: null,
  remainingCents: null,
});

describe('DailyGoalSection', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    save.mutateAsync.mockReset().mockResolvedValue({});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (goal: number | null, suggested: number | null) => {
    useShopProfile.mockReturnValue({ shopProfile: { version: 1, dailySalesGoalCents: goal } });
    fetchDashboardDay.mockResolvedValue(day(suggested));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <MantineProvider env="test">
            <DailyGoalSection onDirtyChange={() => undefined} />
          </MantineProvider>
        </QueryClientProvider>
      );
    });
    await vi.waitFor(() => expect(document.body.textContent).toContain('Sales goal for each day'));
  };
  const button = (text: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent === text);

  it('takes the suggestion and saves it', async () => {
    await render(null, 180_000);
    expect(document.body.textContent).toContain('Rs. 1,800.00');
    expect(button('Save Changes')?.disabled).toBe(true);
    expect(button('Remove the goal')).toBeUndefined();

    await act(async () => button('Use this amount')?.click());
    expect(button('Save Changes')?.disabled).toBe(false);
    await act(async () => button('Save Changes')?.click());
    expect(save.mutateAsync).toHaveBeenCalledWith(180_000);
  });

  it('removes a stored goal by sending 0', async () => {
    await render(500_000, null);
    expect(button('Use this amount')).toBeUndefined();
    await act(async () => button('Remove the goal')?.click());
    expect(save.mutateAsync).toHaveBeenCalledWith(0);
  });
});
