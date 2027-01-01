/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { IconArrowRight } from '@tabler/icons-react';
import { installDrawerTestEnv } from '../testEnv';
import { TestHarness } from '../TestHarness';
import { FooterDanger, FooterMain, JobFooter, type FooterAction } from '../JobFooter';

installDrawerTestEnv();

const action = (id: string, label: string, onClick: () => void): FooterAction => ({
  id,
  label,
  onClick,
});

describe('JobFooter', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onPrint = vi.fn();
  const onEdit = vi.fn();
  const onMain = vi.fn();
  const realMatchMedia = window.matchMedia;

  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    window.matchMedia = realMatchMedia;
  });

  const show = async (node: ReactNode) => {
    await act(async () => {
      root.render(<TestHarness role="admin">{node}</TestHarness>);
    });
  };
  const buttons = () => Array.from(container.ownerDocument.body.querySelectorAll('button'));
  const labels = () => buttons().map((b) => b.textContent);
  const find = (label: string) => buttons().find((b) => b.textContent === label);

  const phone = () => {
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  };

  const footer = (props: { main?: ReactNode; danger?: ReactNode } = {}) => (
    <JobFooter
      danger={props.danger === undefined ? null : props.danger}
      tools={[action('edit', 'Edit', onEdit), action('print-invoice', 'Print invoice', onPrint)]}
      main={
        props.main === undefined ? (
          <FooterMain
            label="Mark ready for pickup"
            icon={<IconArrowRight size={16} />}
            iconSide="right"
            color="teal"
            onClick={onMain}
            logId="repairs.next-status"
          />
        ) : (
          props.main
        )
      }
    />
  );

  it('puts the outlined tools first, then the main action', async () => {
    await show(footer());
    expect(labels()).toEqual(['Edit', 'Print invoice', 'Mark ready for pickup']);
    expect(find('Mark ready for pickup')?.getAttribute('data-variant')).toBe('filled');
    expect(find('Close')).toBeUndefined();
    expect(find('Print invoice')?.getAttribute('data-variant')).toBe('default');
    expect(find('Edit')?.getAttribute('data-variant')).toBe('default');
    expect(find('Mark ready for pickup')?.getAttribute('data-log-id')).toBe('repairs.next-status');
  });

  it('runs each action', async () => {
    await show(footer());
    for (const label of ['Edit', 'Print invoice', 'Mark ready for pickup']) {
      await act(async () => find(label)?.click());
    }
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onMain).toHaveBeenCalledTimes(1);
  });

  it('leaves out the main action when there is none', async () => {
    await show(footer({ main: null }));
    expect(labels()).toEqual(['Edit', 'Print invoice']);
  });

  it('disables the main action when it is blocked', async () => {
    await show(
      footer({
        main: (
          <FooterMain
            label="Mark ready for pickup"
            icon={<IconArrowRight size={16} />}
            iconSide="right"
            color="teal"
            blockedMessage="Add the work first."
            onClick={onMain}
          />
        ),
      })
    );
    const main = find('Mark ready for pickup');
    expect(main?.disabled).toBe(true);
    await act(async () => main?.click());
    expect(onMain).not.toHaveBeenCalled();
  });

  it('on a phone shows the main action on top, then equal cells, and no Close', async () => {
    phone();
    await show(footer());
    expect(labels()).toEqual(['Mark ready for pickup', 'Edit', 'Print invoice']);
    const grid = document.body.querySelector<HTMLElement>('.job-footer-grid');
    expect(grid?.style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))');
    expect(find('Close')).toBeUndefined();
    await act(async () => find('Edit')?.click());
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  const onDanger = vi.fn();
  const danger = (blockedMessage: string | null) => (
    <FooterDanger
      label="Delete"
      blockedMessage={blockedMessage}
      onClick={onDanger}
      logId="repairs.open-delete"
    />
  );

  it('puts the red action first', async () => {
    await show(footer({ danger: danger(null) }));
    expect(labels()).toEqual(['Delete', 'Edit', 'Print invoice', 'Mark ready for pickup']);
    await act(async () => find('Delete')?.click());
    expect(onDanger).toHaveBeenCalledTimes(1);
  });

  it('gives the red action a cell of its own on a phone', async () => {
    phone();
    await show(footer({ danger: danger(null) }));
    const grid = document.body.querySelector<HTMLElement>('.job-footer-grid');
    expect(grid?.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))');
    expect(grid?.textContent).toContain('Delete');
  });

  it('keeps a blocked red action visible, but off', async () => {
    await show(footer({ danger: danger('Void that bill first.') }));
    expect(find('Delete')?.disabled).toBe(true);
    await act(async () => find('Delete')?.click());
    expect(onDanger).not.toHaveBeenCalled();
  });

  it('on a phone drops the grid when there are no cells', async () => {
    phone();
    await show(<JobFooter danger={null} tools={[]} main={null} />);
    expect(document.body.querySelector('.job-footer-grid')).toBeNull();
  });
});
