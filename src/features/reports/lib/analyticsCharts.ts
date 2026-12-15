import { fromCents, formatMoney } from '@/shared/lib/money';
import type { TimeSeriesPoint } from '../types';

/** Grid/axis/tooltip colours for every chart — theme CSS vars. */
export const CHART_CHROME = {
  gridColor: 'var(--mantine-color-default-border)',
  textColor: 'var(--mantine-color-dimmed)',
} as const;

/** basis points -> "12.3%" (one decimal). */
export const bpsToPct = (bps: number): string => `${(bps / 100).toFixed(1)}%`;

/** basis points -> a plain number of percent, for chart y-values. */
export const bpsToNumber = (bps: number): number => bps / 100;

export const money = (cents: number): string => formatMoney(cents);
export const rupees = (cents: number): number => fromCents(cents);

/** A `valueFormatter` for money-valued chart tooltips — full precision. */
export const moneyFormatter = (value: number): string => formatMoney(Math.round(value * 100));

/** Compact money for a chart axis tick, e.g. `Rs 39k`, `Rs 1.2M`. */
export const compactMoney = (value: number): string => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `Rs ${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `Rs ${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  return `Rs ${Math.round(value)}`;
};

/** `yAxisProps` for a vertical (money on Y) chart: compact ticks, wider gutter. */
export const moneyYAxis = { width: 68, tickFormatter: compactMoney } as const;

/** `xAxisProps` for a horizontal bar chart (money on X). */
export const moneyXAxis = { tickFormatter: compactMoney } as const;

const truncate = (value: string, max = 16): string =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value;

/** `yAxisProps` for a horizontal bar chart — room for category names, single line. */
export const categoryYAxis = {
  width: 140,
  interval: 0,
  tickFormatter: (v: string) => truncate(v),
} as const;

/** `barChartProps` for horizontal/vertical category bar charts to prevent left-edge text cropping. */
export const categoryBarChartProps = {
  margin: { left: 16, right: 16, top: 4, bottom: 4 },
} as const;

/**
 * Donuts / pies need a fixed pixel `size` — in a wide card the recharts arc
 * otherwise stretches flat. `thickness` leaves a hole big enough for the
 * centre label.
 */
export const DONUT = { size: 190, thickness: 32 } as const;

/**
 * Keep the biggest `keep` slices and roll the rest into one "Other" slice so a
 * donut legend never runs past a dozen rows.
 */
export const topSlicesWithOther = <T extends { value: number }>(
  slices: T[],
  keep = 6,
  makeOther: (value: number) => T
): T[] => {
  if (slices.length <= keep + 1) return slices;
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  const rest = sorted.slice(keep).reduce((sum, s) => sum + s.value, 0);
  return rest > 0 ? [...sorted.slice(0, keep), makeOther(rest)] : sorted.slice(0, keep);
};

// --- time series adapters ----------------------------------------------------

export interface TrendDatum {
  label: string;
  revenue: number;
  grossProfit: number;
  netProfit: number;
  cogs: number;
  commission: number;
  margin: number;
  retail: number;
  repair: number;
  print: number;
  charge: number;
}

export const toTrendData = (points: TimeSeriesPoint[]): TrendDatum[] =>
  points.map((p) => ({
    label: p.label,
    revenue: rupees(p.revenueCents),
    grossProfit: rupees(p.grossProfitCents),
    netProfit: rupees(p.netProfitCents),
    cogs: rupees(p.cogsCents),
    commission: rupees(p.commissionCents),
    margin: bpsToNumber(p.grossMarginBps),
    retail: rupees(p.retailRevenueCents),
    repair: rupees(p.repairRevenueCents),
    print: rupees(p.printRevenueCents),
    charge: rupees(p.chargeRevenueCents),
  }));
