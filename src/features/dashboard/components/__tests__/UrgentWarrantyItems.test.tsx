/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { MotionGlobalConfig } from 'framer-motion';
import { TodaysPlan } from '../TodaysPlan';
import type { UrgentActionItem } from '../../types';

const item = (over: Partial<UrgentActionItem> & Pick<UrgentActionItem, 'id' | 'type' | 'title'>) =>
  ({
    subtitle: 'detail',
    severity: 'warning',
    timestamp: 'now',
    referenceId: 'REF',
    actionLabel: 'Open',
    ...over,
  }) satisfies UrgentActionItem;

const ITEMS: UrgentActionItem[] = [
  item({ id: 'c1', type: 'credit_overdue', title: 'Collect Rs. 500.00 from Kamal' }),
  item({ id: 'w1', type: 'warranty_claim_late', title: 'Chase the supplier for Galaxy A55' }),
  item({
    id: 'w2',
    type: 'warranties_ending',
    title: '3 warranties end this week',
    severity: 'info',
  }),
];

describe("warranty tasks in today's plan", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    MotionGlobalConfig.skipAnimations = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('lists them and keeps only them under the Warranties filter', async () => {
    await act(async () => {
      root.render(
        <MantineProvider>
          <MemoryRouter>
            <TodaysPlan open={ITEMS} doneCount={0} total={3} putOffTask={() => undefined} />
          </MemoryRouter>
        </MantineProvider>
      );
    });
    expect(document.body.textContent).toContain('Collect Rs. 500.00 from Kamal');
    expect(document.body.textContent).toContain('Chase the supplier for Galaxy A55');

    const filter = [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find(
      (input) => input.value === 'warranties'
    );
    expect(filter).toBeDefined();
    await act(async () => filter?.click());

    expect(document.body.textContent).not.toContain('Collect Rs. 500.00 from Kamal');
    expect(document.body.textContent).toContain('Chase the supplier for Galaxy A55');
    expect(document.body.textContent).toContain('3 warranties end this week');
  });

  it('puts a task off with "Not today"', async () => {
    const putOff: string[] = [];
    await act(async () => {
      root.render(
        <MantineProvider>
          <MemoryRouter>
            <TodaysPlan open={ITEMS} doneCount={0} total={3} putOffTask={(id) => putOff.push(id)} />
          </MemoryRouter>
        </MantineProvider>
      );
    });
    const buttons = [...document.querySelectorAll('button')].filter(
      (b) => b.textContent === 'Not today'
    );
    expect(buttons).toHaveLength(3);
    await act(async () => buttons[0].click());
    expect(putOff).toEqual(['c1']);
  });
});
