/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { Invoice } from '@/features/billing/types';
import type { PrintJob, PrintJobItem } from '../../types';
import { closePanel, editPanel, viewPanel } from '@/shared/lib/jobPanelState';
import { notify } from '@/shared/notify';
import { PrintJobDrawer } from '../PrintJobDrawer';
import {
  addPricedPrintFee,
  itemSearchBox,
} from '@/shared/components/ticket-items/__tests__/addFee';

installDrawerTestEnv();

const update = vi.fn();
const INVOICE = { id: 'inv_1', invoiceNumber: 'INV-000001', status: 'paid' } as Invoice;
// A holder object: the mock factory is hoisted above the test's own variables.
const ticketInvoice: { current: Invoice | null } = { current: null };
vi.mock('@/features/billing/hooks/useTicketInvoice', () => ({
  useTicketInvoice: () => ticketInvoice.current,
}));
vi.mock('@/shared/hooks/usePermissions', () => ({
  usePermissions: () => [],
  useHasPermission: () => true,
  useHasAnyPermission: () => true,
  useIsAdmin: () => true,
  useCanSelfApprove: () => true,
}));
vi.mock('@/features/inventory/hooks/useProducts', () => ({
  useAllProducts: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/inventory/hooks/useCategories', () => ({
  useCategories: () => ({ data: [], isLoading: false }),
  useCategoryIcons: () => null,
  useCategoryLookup: () => ({ getCategory: () => undefined, getCategoryName: () => '' }),
}));
vi.mock('../../hooks/usePrintJobs', () => ({
  useUpdatePrintJob: () => ({ mutateAsync: update, isPending: false }),
}));
// The customer's number has changed since the job was made.
vi.mock('@/features/customers/api/customersApi', () => ({
  fetchCustomerById: () => Promise.resolve({ key: 'cus_1', primaryPhone: '0760000001' }),
}));
vi.mock('@/shared/hooks/useJobEarnings', () => ({
  toSplit: () => ({ splitType: null, splitValue: 0 }),
  useJobEarnings: () => ({
    data: { profitCents: 1_200_000, commissionCents: 0, capped: false },
    isCurrent: true,
    error: null,
  }),
}));

const MUGS: PrintJobItem = {
  key: 'pit_1',
  description: 'Mug printing',
  quantity: 50,
  source: { type: 'service' },
  unitPriceCents: 50_000,
  costCents: 0,
  warranty: { coverage: { kind: 'none' }, warrantyType: 'shop' },
};

const BLANKS: PrintJobItem = {
  key: 'pit_2',
  description: 'Blank mug',
  quantity: 50,
  source: { type: 'stock', productKey: 'prod_1', productName: 'Blank mug' },
  unitPriceCents: 20_000,
  costCents: 600_000,
  warranty: { coverage: { kind: 'limited', value: 1, unit: 'months' }, warrantyType: 'shop' },
};

const makeJob = (overrides: Partial<PrintJob> = {}): PrintJob => ({
  id: 'prn_1',
  ticketNumber: 'PRN-000003',
  customerKey: 'cus_1',
  customerName: 'Sunil Silva',
  customerPhone: '0712345678',
  jobType: 't-shirt',
  quantity: 50,
  status: 'in_repair',
  kind: { kind: 'standard' },
  items: [MUGS],
  frames: [],
  priceCents: 2_500_000,
  costCents: 1_300_000,
  version: 1,
  createdAt: '2026-11-20T10:00:00Z',
  ...overrides,
});

describe('PrintJobDrawer in view mode', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onPanelChange = vi.fn();
  const onJobSlip = vi.fn();
  const onPrintInvoice = vi.fn();
  const onBill = vi.fn();
  const onDelete = vi.fn();

  beforeEach(() => {
    ticketInvoice.current = null;
    [update, onPanelChange, onJobSlip, onPrintInvoice, onBill, onDelete].forEach((fn) =>
      fn.mockReset()
    );
    update.mockResolvedValue(undefined);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const open = async (job: PrintJob | null, canSlip = true, canDelete = true) => {
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <PrintJobDrawer
            back={null}
            panel={job === null ? closePanel(viewPanel('none')) : viewPanel(job.id)}
            onPanelChange={onPanelChange}
            job={job}
            onSubmit={vi.fn()}
            loading={false}
            savedTickets={[]}
            onJobSlip={canSlip ? onJobSlip : null}
            onPrintInvoice={onPrintInvoice}
            onBill={onBill}
            onDelete={canDelete ? onDelete : null}
            closeOnEscape
          />
        </TestHarness>
      );
    });
  };
  const text = () => document.body.textContent ?? '';
  const button = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find((b) =>
      label === 'Edit' ? b.textContent === 'Edit' : b.textContent?.includes(label)
    ) as HTMLButtonElement | undefined;

  it('shows nothing until a job is chosen', async () => {
    await open(null);
    expect(text()).not.toContain('PRN-000003');
  });

  it('offers Delete only to someone who may, and hands over the job', async () => {
    await open(makeJob(), true, false);
    expect(button('Delete')).toBeUndefined();
    await open(makeJob());
    await act(async () => button('Delete')?.click());
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: makeJob().id }));
  });

  it('keeps Delete off for a billed or a handed-back job', async () => {
    await open(makeJob({ billedInvoiceKey: 'inv_1', billedInvoiceNumber: 'INV-000001' }));
    expect(button('Delete')?.disabled).toBe(true);
    await open(makeJob({ status: 'delivered' }));
    expect(button('Delete')?.disabled).toBe(true);
  });

  it('only shows a deleted job: why, by whom, and nothing to change', async () => {
    await open(
      makeJob({
        status: 'ready',
        deletion: {
          reason: 'Entered twice',
          deletedByName: 'Ruwan',
          deletedAt: '2026-12-30T05:00:00Z',
        },
      })
    );
    expect(text()).toContain('Entered twice');
    expect(text()).toContain('Ruwan');
    for (const label of ['Edit', 'Delete', 'Bill', 'Job slip', 'Save', 'Take advance', 'Add']) {
      expect(button(label), label).toBeUndefined();
    }
  });

  it("shows the customer's current number, not the one saved on the job", async () => {
    await open(makeJob());
    await act(async () => {
      await vi.waitFor(() => expect(text()).toContain('076 000 0001'));
    });
    expect(text()).not.toContain('071 234 5678');
  });

  it('shows the two dates on top, who does the job, and no Details box', async () => {
    await open(makeJob());
    const tiles = Array.from(document.body.querySelectorAll('.kpi-tile-label')).map(
      (label) => label.textContent
    );
    expect(tiles).toEqual(['Amount', 'Profit', 'Received date', 'Promised date']);
    const cards = Array.from(document.body.querySelectorAll('p')).map((p) => p.textContent);
    expect(cards).not.toContain('Details');
    const facts = Array.from(document.body.querySelectorAll('dt'), (name) => name.textContent);
    expect(facts).toEqual(['Status:', 'Quantity:', 'Operator:']);
  });

  it('says so when nobody is chosen for the job', async () => {
    await open(makeJob({ assignedEmployeeName: undefined }));
    expect(text()).toContain('Operator:Unassigned');
  });

  it('warns beside the person when the promised day has passed, until the job is ready', async () => {
    await open(makeJob({ promisedReadyAt: '2020-01-01', status: 'in_repair' }));
    expect(text()).toContain('Promised date:Overdue');
    const red = document.querySelectorAll('.kpi-tile[data-alarm]');
    expect(Array.from(red, (tile) => tile.textContent)).toEqual(['Promised date01 Jan 2020']);
  });

  it('drops the warning once the job is ready', async () => {
    await open(makeJob({ promisedReadyAt: '2020-01-01', status: 'ready' }));
    expect(text()).not.toContain('Overdue');
    expect(document.querySelector('.kpi-tile[data-alarm]')).toBeNull();
  });

  it('shows what was ordered, the customer, the items, the note and the money', async () => {
    await open(makeJob({ note: 'Logo on both sides' }));
    expect(text()).toContain('PRN-000003');
    expect(text()).toContain('T-Shirt Printing');
    expect(text()).toContain('50 units');
    expect(text()).toContain('Sunil Silva');
    expect(text()).toContain('Mug printing');
    expect(text()).toContain('Logo on both sides');
    expect(text()).toContain('Rs. 25,000.00'); // what the customer pays
    expect(text()).toContain('Rs. 12,000.00'); // profit from the calculator
  });

  it('says a job with no items is not priced yet', async () => {
    await open(makeJob({ items: [], priceCents: 0, costCents: 0 }));
    expect(text()).toContain('Leave this empty until the order is priced.');
  });

  it('shows the item editor without a click and saves only the items', async () => {
    await open(makeJob());
    expect(button('Save items')).toBeUndefined();
    await addPricedPrintFee('Design fee', '500');
    await act(async () => button('Save items')?.click());
    expect(update).toHaveBeenCalledTimes(1);
    const sent = update.mock.calls[0][0];
    expect(sent.printJobKey).toBe('prn_1');
    expect(Object.keys(sent.input)).toEqual(['items']);
    expect(sent.input.items).toMatchObject([
      { key: 'pit_1', quantity: 50, source: { type: 'service', unitPriceCents: 50_000 } },
      { description: 'Design fee', quantity: 1, source: { type: 'service' } },
    ]);
  });

  const oneLineSwitch = () =>
    document.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Print as one line"]');

  it('explains one line behind an "i" that does not switch it on', async () => {
    await open(makeJob());
    expect(text()).not.toContain('One name and one warranty');
    const mark = document.querySelector<HTMLButtonElement>(
      'button[aria-label="About Print as one line"]'
    );
    await act(async () => mark?.focus());
    await vi.waitFor(() => expect(text()).toContain('One name and one warranty'));
    await act(async () => mark?.click());
    expect(oneLineSwitch()?.getAttribute('aria-checked')).toBe('false');
  });

  it('starts a one-line job at No warranty, so only the name is needed', async () => {
    await open(makeJob());
    await act(async () => oneLineSwitch()?.click());
    const name = document.querySelector<HTMLInputElement>(
      '[placeholder="What the customer will see"]'
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        name,
        'Team mugs'
      );
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button('Save items')?.click());
    expect(update.mock.calls[0]?.[0].input).toEqual({
      oneLine: { name: 'Team mugs', warranty: { coverage: { kind: 'none' } } },
    });
  });

  it('does not save a one-line job without its name', async () => {
    await open(makeJob());
    await act(async () => oneLineSwitch()?.click());
    await act(async () => button('Save items')?.click());
    expect(update).not.toHaveBeenCalled();
    expect(text()).toContain('Type the name to print, or switch this off');
  });

  it('switches a one-line job off, sending only that', async () => {
    await open(
      makeJob({ oneLine: { name: 'Team mugs', warranty: { coverage: { kind: 'none' } } } })
    );
    await act(async () => oneLineSwitch()?.click());
    await act(async () => button('Save items')?.click());
    expect(update.mock.calls[0][0].input).toEqual({ oneLine: null });
  });

  it('shows the frames the customer wants, only on a job that has them', async () => {
    await open(makeJob());
    expect(text()).not.toContain('Frames wanted');
    await open(
      makeJob({
        id: 'prn_2',
        jobType: 'photo-framing',
        frames: [{ frameSizeKey: 'pfs_1', size: '8x10', widthHundredthsInch: 75, quantity: 2 }],
      })
    );
    expect(text()).toContain('Frames wanted');
    expect(text()).toContain('8x10 · 0.75 inch');
    expect(text()).toContain('× 2');
  });

  it('takes back an unsaved item with Cancel', async () => {
    await open(makeJob());
    await addPricedPrintFee('Design fee', '500');
    expect(button('Save items')).toBeDefined();
    await act(async () => button('Cancel')?.click());
    expect(button('Save items')).toBeUndefined();
  });

  it('saves the work on the version it was loaded from', async () => {
    const job = makeJob();
    await open(job);
    await addPricedPrintFee('Design fee', '500');
    // Someone else moves the job on: the work is still what was loaded.
    await open({ ...job, version: 2 });
    // Then someone else changes the work, under what is being typed here.
    await open({
      ...job,
      version: 3,
      items: [{ ...job.items[0], description: 'Mugs, both sides' }],
    });
    await act(async () => button('Save items')?.click());
    expect(update.mock.calls[0][0].version).toBe(2);
  });

  it('moves the job to its next status, sending only the status', async () => {
    await open(makeJob({ status: 'in_repair' }));
    await act(async () => button('Mark ready for pickup')?.click());
    expect(update).toHaveBeenCalledWith({
      printJobKey: 'prn_1',
      version: 1,
      input: { status: 'ready' },
    });
  });

  it('starts production from received, sending in_repair (a print job never diagnoses)', async () => {
    await open(makeJob({ status: 'received' }));
    expect(button('Start diagnosing')).toBeUndefined();
    await act(async () => button('Start production')?.click());
    expect(update).toHaveBeenCalledWith({
      printJobKey: 'prn_1',
      version: 1,
      input: { status: 'in_repair' },
    });
  });

  it('holds back ready until there are items', async () => {
    await open(makeJob({ items: [], priceCents: 0 }));
    expect(button('Mark ready for pickup')?.disabled).toBe(true);
  });

  it('calls a job in production by that name, not In Repair', async () => {
    await open(makeJob({ status: 'in_repair' }));
    expect(text()).toContain('In Production');
    expect(text()).not.toContain('In Repair');
  });

  it('offers no Bill before the job is ready for pickup', async () => {
    for (const status of ['received', 'in_repair'] as const) {
      await open(makeJob({ status }));
      expect(button('Bill')).toBeUndefined();
    }
  });

  it('gives a ready, unbilled job Bill as its only next step, and no hand-back', async () => {
    const job = makeJob({ status: 'ready' });
    await open(job);
    expect(button('Customer collected it')).toBeUndefined();
    expect(button('Bill')?.getAttribute('data-variant')).toBe('filled');
    expect(button('Bill')?.getAttribute('data-log-id')).toBe('print-jobs.bill');
    await act(async () => button('Bill')?.click());
    expect(onBill).toHaveBeenCalledWith(job);
    expect(update).not.toHaveBeenCalled();
  });

  it('locks a billed job and hands it back after one confirmation', async () => {
    await open(
      makeJob({
        status: 'ready',
        items: [BLANKS],
        billedInvoiceKey: 'inv_34',
        billedInvoiceNumber: 'INV-000034',
      })
    );
    expect(text()).toContain('INV-000034');
    expect(text()).toContain('Its items are locked');
    expect(itemSearchBox()).toBeNull();
    expect(button('Bill')).toBeUndefined();

    await act(async () => button('Customer collected it')?.click());
    expect(update).not.toHaveBeenCalled();
    // The question opens in its own window, outside the drawer.
    await act(async () => {
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('Did the customer collect it?')
      );
    });

    // The question opens in its own window, after the drawer: its button is the last one.
    const confirm = Array.from(document.body.querySelectorAll('button'))
      .filter((b) => b.textContent?.includes('Customer collected it'))
      .at(-1);
    await act(async () => confirm?.click());
    expect(update).toHaveBeenCalledWith({
      printJobKey: 'prn_1',
      version: 1,
      input: { status: 'delivered' },
    });
  });

  it('shows a warranty rework as free, linking the job it redoes, with no Bill', async () => {
    await open(
      makeJob({
        kind: {
          kind: 'warranty_rework',
          claimKey: 'wcl_1',
          claimNumber: 'WCL-000001',
          originalPrintJobKey: 'prn_0',
          originalTicketNumber: 'PRN-000001',
        },
        items: [{ ...MUGS, unitPriceCents: 0 }],
        priceCents: 0,
      })
    );
    expect(text()).toContain('Rework of PRN-000001');
    expect(text()).toContain('WCL-000001');
    expect(text()).toContain('AmountFree');
    expect(text()).toContain('Covered by the original warranty');
    expect(text()).toContain('Total (warranty)');
    expect(button('Bill')).toBeUndefined();
  });

  it('hands back a ready warranty rework, which is never billed', async () => {
    await open(
      makeJob({
        status: 'ready',
        kind: {
          kind: 'warranty_rework',
          claimKey: 'wcl_1',
          claimNumber: 'WCL-000001',
          originalPrintJobKey: 'prn_0',
          originalTicketNumber: 'PRN-000001',
        },
      })
    );
    expect(button('Bill')).toBeUndefined();
    await act(async () => button('Customer collected it')?.click());
    expect(update).toHaveBeenCalledWith({
      printJobKey: 'prn_1',
      version: 1,
      input: { status: 'delivered' },
    });
  });

  it('has no next step once handed back, and offers no Bill', async () => {
    await open(makeJob({ status: 'delivered' }));
    expect(button('Customer collected it')).toBeUndefined();
    expect(button('Bill')).toBeUndefined();
    expect(itemSearchBox()).toBeNull();
  });

  it('opens Edit and the job slip, and hides the slip without permission', async () => {
    await open(makeJob());
    await act(async () => button('Edit')?.click());
    expect(onPanelChange).toHaveBeenCalledWith(editPanel('prn_1'));
    await act(async () => button('Job slip')?.click());
    expect(onJobSlip).toHaveBeenCalledTimes(1);

    await open(makeJob(), false);
    expect(button('Job slip')).toBeUndefined();
  });

  it('offers Print invoice only once the job is billed', async () => {
    await open(makeJob());
    expect(button('Print invoice')).toBeUndefined();

    ticketInvoice.current = INVOICE;
    await open(makeJob());
    await act(async () => button('Print invoice')?.click());
    expect(onPrintInvoice).toHaveBeenCalledWith(INVOICE);
  });

  describe('with work that is not saved', () => {
    const typeSomething = () => addPricedPrintFee('Design fee', '500');
    const asksToSave = () => vi.spyOn(notify, 'warning').mockImplementation(() => 'toast');

    afterEach(() => vi.restoreAllMocks());

    it('does not move the job on: asks to save first and keeps what was typed', async () => {
      const warning = asksToSave();
      await open(makeJob({ status: 'in_repair' }));
      await typeSomething();
      await act(async () => button('Mark ready for pickup')?.click());
      expect(update).not.toHaveBeenCalled();
      expect(warning).toHaveBeenCalledWith({
        title: 'Save your changes first',
        message: 'Press Save items or Cancel, then try again.',
      });
      expect(button('Save items')).toBeDefined();
    });

    it('does not bill the job without it', async () => {
      const warning = asksToSave();
      await open(makeJob({ status: 'ready' }));
      await typeSomething();
      await act(async () => button('Bill')?.click());
      expect(onBill).not.toHaveBeenCalled();
      expect(warning).toHaveBeenCalledTimes(1);
    });

    it('asks before Edit replaces it, and leaves only on Discard', async () => {
      await open(makeJob());
      await typeSomething();
      await act(async () => button('Edit')?.click());
      expect(onPanelChange).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(text()).toContain('Discard unsaved changes?'));
      await act(async () => button('Discard')?.click());
      expect(onPanelChange).toHaveBeenCalledTimes(1);
    });

    it('asks before the panel closes', async () => {
      await open(makeJob());
      await typeSomething();
      await act(async () => {
        document.body.querySelector<HTMLButtonElement>('.mantine-Drawer-close')?.click();
      });
      expect(onPanelChange).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(text()).toContain('Discard unsaved changes?'));
    });

    it('moves the job on again once it was saved or cancelled', async () => {
      await open(makeJob({ status: 'in_repair' }));
      await typeSomething();
      await act(async () => button('Save items')?.click());
      await act(async () => button('Mark ready for pickup')?.click());
      expect(update.mock.calls.map(([call]) => Object.keys(call.input))).toEqual([
        ['items'],
        ['status'],
      ]);
      await typeSomething();
      await act(async () => button('Cancel')?.click());
      await act(async () => button('Mark ready for pickup')?.click());
      expect(update).toHaveBeenCalledTimes(3);
    });
  });
});
