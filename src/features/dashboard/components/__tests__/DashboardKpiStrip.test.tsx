import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { DashboardKpiStrip } from '../DashboardKpiStrip';
import type { CashDrawerShiftSummary, DashboardDayReply, DashboardPulseKpis } from '../../types';

const kpis: DashboardPulseKpis = {
  todayInvoicesCount: 12,
  avgBasketCents: 128_750,
  activeRepairsCount: 5,
  readyToHandBackCount: 2,
  uncollectedReadyValueCents: 850_000,
  activePrintJobsCount: 3,
};

const day = (changeVsLastWeekCents: number): DashboardDayReply => ({
  today: '2026-12-08',
  todaySalesCents: 1_545_000,
  last7Days: [0, 1, 2, 3, 4, 5, 6].map((n) => ({
    date: `2026-12-0${n + 2}`,
    salesCents: n * 1000,
  })),
  sameWeekdayLastWeekSalesCents: 1_545_000 - changeVsLastWeekCents,
  changeVsLastWeekCents,
  goalCents: null,
  suggestedGoalCents: null,
  progressBasisPoints: null,
  remainingCents: null,
});

const shift: CashDrawerShiftSummary = {
  openingFloatCents: 1_000_000,
  cashSalesCents: 3_500_000,
  cardSalesCents: 500_000,
  onlineSalesCents: 300_000,
  creditSalesCents: 200_000,
  expectedDrawerCashCents: 4_500_000,
};

const render = (change: number, drawer: CashDrawerShiftSummary | null) =>
  // React marks text joins with `<!-- -->`; the screen reads them as one line.
  renderToString(
    <MantineProvider>
      <MemoryRouter>
        <DashboardKpiStrip kpis={kpis} day={day(change)} shift={drawer} />
      </MemoryRouter>
    </MantineProvider>
  ).replaceAll('<!-- -->', '');

describe('DashboardKpiStrip', () => {
  it('shows the four figures from the server', () => {
    const html = render(0, shift);

    expect(html).toContain('Sales today');
    expect(html).toContain('Rs. 15,450.00');
    expect(html).toContain('12 bills');
    expect(html).toContain('3 print jobs in progress');
    expect(html).toContain('Rs. 8,500.00 to collect');
    expect(html).toContain('Rs. 45,000.00');
    expect(html).toContain('Rs. 10,000.00');
  });

  it('shows the week-on-week chip only when today is ahead', () => {
    expect(render(60_000, shift)).toContain('+Rs. 600.00 vs last week');
    expect(render(0, shift)).not.toContain('vs last week');
    // Behind is never shown: no guilt on a slow day.
    expect(render(-60_000, shift)).not.toContain('vs last week');
  });

  it('says plainly when no shift is open instead of showing a zero drawer', () => {
    const html = render(0, null);

    expect(html).toContain('No shift open');
    expect(html).toContain('Open a shift at the till');
    expect(html).not.toContain('Rs. 0.00');
  });
});
