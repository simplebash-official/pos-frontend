/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { JOB_STATUS } from '@/constants';
import { formatDate } from '@/shared/lib/date';
import { toDateValue } from '@/shared/lib/jobDueDate';
import {
  AmountCell,
  CreatedCell,
  PromisedDateCell,
  StatusCell,
  TableStatusCell,
  TicketCell,
} from '../jobTableCells';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const render = (node: ReactNode): string => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<MantineProvider>{node}</MantineProvider>));
  // Mantine adds a <style> tag; read only the rendered text.
  const copy = host.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('style').forEach((el) => el.remove());
  return (copy.textContent ?? '').trim();
};

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const daysAhead = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateValue(d);
};
const yesterday = () => daysAhead(-1);

/** What the icons on screen stand for. */
const iconLabels = () =>
  [...document.querySelectorAll('[role="img"]')].map((icon) => icon.getAttribute('aria-label'));

describe('StatusCell', () => {
  it('says Overdue under a past date while the job is open', () => {
    expect(
      render(
        <StatusCell promisedReadyAt={yesterday()} status={JOB_STATUS.IN_REPAIR} label="In Repair" />
      )
    ).toContain('Overdue');
  });

  it('shows the date, or "No promised date", while the job is open', () => {
    expect(
      render(
        <StatusCell promisedReadyAt="2099-01-05" status={JOB_STATUS.RECEIVED} label="Received" />
      )
    ).toContain('Promised 05 Jan 2099');
  });

  it.each([
    ['ready', JOB_STATUS.READY, 'Ready for Pickup'],
    ['delivered', JOB_STATUS.DELIVERED, 'Delivered'],
    ['cancelled', JOB_STATUS.CANCELLED, 'Cancelled'],
  ] as const)(
    'shows only the status once the job is %s, whatever its date',
    (_name, status, label) => {
      expect(
        render(<StatusCell promisedReadyAt={yesterday()} status={status} label={label} />)
      ).toBe(label);
    }
  );

  it.each([
    ['ready', JOB_STATUS.READY, 'Ready for Pickup'],
    ['delivered', JOB_STATUS.DELIVERED, 'Delivered'],
    ['cancelled', JOB_STATUS.CANCELLED, 'Cancelled'],
  ] as const)(
    'shows no "No promised date" once the job is %s and has no date',
    (_name, status, label) => {
      expect(render(<StatusCell status={status} label={label} />)).toBe(label);
    }
  );

  it('tags a job that is billed but still in the shop, with no date line', () => {
    const shown = render(
      <StatusCell
        promisedReadyAt={yesterday()}
        status={JOB_STATUS.READY}
        label="Ready for Pickup"
        billedInvoiceNumber="INV-000034"
      />
    );
    expect(shown).toContain('Billed on INV-000034');
    expect(shown).not.toContain('Overdue');
    expect(shown).not.toContain('Promised');
  });

  it('has no Billed tag on an unbilled job, nor on one already handed back', () => {
    expect(render(<StatusCell status={JOB_STATUS.READY} label="Ready for Pickup" />)).not.toContain(
      'Billed'
    );
    expect(
      render(
        <StatusCell
          status={JOB_STATUS.DELIVERED}
          label="Delivered"
          billedInvoiceNumber="INV-000034"
        />
      )
    ).not.toContain('Billed');
  });

  it('shows only the status when no date was promised', () => {
    expect(render(<StatusCell status={JOB_STATUS.RECEIVED} label="Received" />)).toContain(
      'No promised date'
    );
  });

  it('says the words it is given, so a print job reads In Production', () => {
    const shown = render(<StatusCell status={JOB_STATUS.IN_REPAIR} label="In Production" />);
    expect(shown).toContain('In Production');
    expect(shown).not.toContain('In Repair');
  });
});

describe('AmountCell', () => {
  it('shows a note in place of the amount', () => {
    expect(render(<AmountCell note="Pending diagnosis" />)).toContain('Pending diagnosis');
  });

  it('formats cents as money', () => {
    expect(render(<AmountCell cents={504800} />)).toContain('5,048.00');
  });
});

describe('TicketCell', () => {
  it('shows only the number', () => {
    expect(render(<TicketCell ticketNumber="REP-000001" terms={[]} />)).toBe('REP-000001');
    expect(iconLabels()).toEqual([]);
  });

  it('flags a warranty rework with an icon that names the first job', () => {
    expect(render(<TicketCell ticketNumber="REP-000002" reworkOf="REP-000001" terms={[]} />)).toBe(
      'REP-000002'
    );
    expect(iconLabels()).toEqual(['Rework of REP-000001']);
  });
});

describe('CreatedCell', () => {
  it('shows the date', () => {
    expect(render(<CreatedCell createdAt="2026-12-14T05:00:00Z" />)).toBe('14 Dec 2026');
  });
});

describe('PromisedDateCell', () => {
  it.each([
    ['Overdue', -1],
    ['Due today', 0],
    ['Due soon', 2],
  ])('says %s, for screen readers, beside a date %i days away', (word, days) => {
    const date = daysAhead(days);
    expect(render(<PromisedDateCell status={JOB_STATUS.RECEIVED} promisedReadyAt={date} />)).toBe(
      `${word} ${formatDate(date)}`
    );
  });

  it('shows a date that is far away on its own', () => {
    expect(
      render(<PromisedDateCell status={JOB_STATUS.RECEIVED} promisedReadyAt="2099-01-05" />)
    ).toBe('05 Jan 2099');
  });

  it('says when no date was promised', () => {
    expect(render(<PromisedDateCell status={JOB_STATUS.RECEIVED} />)).toBe('No promised date');
  });

  it.each([JOB_STATUS.READY, JOB_STATUS.DELIVERED, JOB_STATUS.CANCELLED])(
    'shows a dash once the job is %s, with or without a date',
    (status) => {
      expect(render(<PromisedDateCell status={status} promisedReadyAt={yesterday()} />)).toBe('—');
      act(() => root?.unmount());
      host?.remove();
      expect(render(<PromisedDateCell status={status} />)).toBe('—');
    }
  );
});

describe('TableStatusCell', () => {
  it('shows only the status', () => {
    expect(render(<TableStatusCell status={JOB_STATUS.RECEIVED} label="Received" />)).toBe(
      'Received'
    );
    expect(iconLabels()).toEqual([]);
  });

  it('flags a job that is billed but still in the shop', () => {
    expect(
      render(
        <TableStatusCell
          status={JOB_STATUS.READY}
          label="Ready for Pickup"
          billedInvoiceNumber="INV-000034"
        />
      )
    ).toBe('Ready for Pickup');
    expect(iconLabels()).toEqual(['Billed on INV-000034']);
  });

  it('has no billed icon once the job is handed back', () => {
    render(
      <TableStatusCell
        status={JOB_STATUS.DELIVERED}
        label="Delivered"
        billedInvoiceNumber="INV-000034"
      />
    );
    expect(iconLabels()).toEqual([]);
  });
});
