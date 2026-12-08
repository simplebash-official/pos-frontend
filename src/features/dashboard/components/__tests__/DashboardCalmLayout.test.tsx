import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { TodaysPlan } from '../TodaysPlan';
import { ServicePipelineWidget } from '../ServicePipelineWidget';
import type { UrgentActionItem } from '../../types';

const render = (node: ReactNode) =>
  // React marks text joins with `<!-- -->`; the screen reads them as one line.
  renderToString(
    <MantineProvider>
      <MemoryRouter>{node}</MemoryRouter>
    </MantineProvider>
  ).replaceAll('<!-- -->', '');

const task = (n: number, severity: UrgentActionItem['severity']): UrgentActionItem => ({
  id: `act-${n}`,
  type: 'overdue_repair',
  title: `Finish repair ${n}`,
  subtitle: `REP-${n}`,
  severity,
  timestamp: '3 days overdue',
  rawDate: '2026-09-01T10:00:00.000Z',
  referenceId: `REF-${n}`,
  daysWaiting: n,
  amountCents: 5000,
  actionLabel: 'Open job',
});

const noop = () => undefined;

describe("Today's plan", () => {
  it('is a calm all-clear with nothing to do, without filters', () => {
    const html = render(<TodaysPlan open={[]} doneCount={0} total={0} putOffTask={noop} />);

    expect(html).toContain('All clear!');
    expect(html).not.toContain('mantine-Chip-root');
    expect(html).not.toContain('of today');
  });

  it('keeps the done count on show once everything is done', () => {
    const html = render(<TodaysPlan open={[]} doneCount={4} total={4} putOffTask={noop} />);

    expect(html).toContain('All clear!');
    expect(html).toMatch(/4 of 4/);
  });

  it('shows the three most important tasks first and offers the rest', () => {
    const open = [task(1, 'info'), task(2, 'critical'), task(3, 'warning'), task(4, 'warning')];
    const html = render(<TodaysPlan open={open} doneCount={1} total={5} putOffTask={noop} />);

    expect(html).toContain('Finish repair 1');
    expect(html).toContain('Finish repair 2');
    expect(html).toContain('Finish repair 3');
    expect(html).not.toContain('Finish repair 4');
    expect(html).toMatch(/Show 1 more/);
    expect(html).toContain('Not today');
    // Calm tones, never an alarm colour.
    expect(html).not.toContain('--mantine-color-red');
  });
});

describe('ServicePipelineWidget', () => {
  it('renders each stage as a card with its count', () => {
    const html = render(
      <ServicePipelineWidget
        repairPipeline={[
          { stage: 'diagnosing', label: 'Diagnosing', count: 2 },
          { stage: 'ready', label: 'Ready', count: 1 },
        ]}
        printPipeline={[{ stage: 'delivered', label: 'Delivered Today', count: 4 }]}
      />
    );

    expect(html).toContain('Diagnosing');
    expect(html).toContain('Delivered Today');
    expect(html).toContain('Repairs in the workshop');
    expect(html).toContain('Print orders');
  });
});
