import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { CashShiftSummaryWidget } from '../CashShiftSummaryWidget';
import type { CashDrawerShiftSummary } from '../../types';

// The server's answer for the four payment kinds, as literals: the widget only shows it.
vi.mock('@/shared/hooks/useShares', () => ({
  useShares: () => ({
    data: {
      totalCents: 100_000,
      parts: [
        { key: 'cash', basisPoints: 5_000, percent: 50 },
        { key: 'card', basisPoints: 3_000, percent: 30 },
        { key: 'online', basisPoints: 1_500, percent: 15 },
        { key: 'credit', basisPoints: 500, percent: 5 },
      ],
    },
    isCurrent: true,
    error: null,
  }),
  shareOf: (
    reply: { parts: { key: string; basisPoints: number; percent: number }[] },
    key: string
  ) => reply.parts.find((p) => p.key === key),
}));

const render = (shiftSummary: CashDrawerShiftSummary | null) =>
  // React marks text joins with `<!-- -->`; the screen reads them as one line.
  renderToString(
    <MantineProvider>
      <MemoryRouter>
        <CashShiftSummaryWidget shiftSummary={shiftSummary} />
      </MemoryRouter>
    </MantineProvider>
  ).replaceAll('<!-- -->', '');

describe('CashShiftSummaryWidget', () => {
  it('shows each way of paying with the share the server worked out', () => {
    const html = render({
      openingFloatCents: 20_000,
      cashSalesCents: 50_000,
      cardSalesCents: 30_000,
      onlineSalesCents: 15_000,
      creditSalesCents: 5_000,
      expectedDrawerCashCents: 70_000,
    });

    expect(html).toContain('Rs. 500.00');
    expect(html).toContain('Rs. 700.00');
    expect(html).toContain('Should be in the drawer');
    expect(html).toMatch(/>50% of sales/);
    expect(html).toMatch(/>30% of sales/);
  });

  it('offers to open a shift when none is open, with no made-up figures', () => {
    const html = render(null);

    expect(html).toContain('No shift is open on this computer yet.');
    expect(html).toContain('Open a shift at the till');
    expect(html).not.toContain('Rs.');
  });
});
