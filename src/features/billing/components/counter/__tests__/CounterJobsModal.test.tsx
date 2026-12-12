/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { CounterJobsModal } from '../CounterJobsModal';

installDrawerTestEnv();

vi.mock('../../BillableJobList', () => ({
  BillableJobList: ({ autoFocusSearch }: { autoFocusSearch: boolean }) => (
    <div data-testid="job-list">{autoFocusSearch ? 'focused list' : 'list'}</div>
  ),
}));

describe('the jobs window on the Counter layout', () => {
  let root: Root;
  let container: HTMLDivElement;
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (opened: boolean, onClose = vi.fn()) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <CounterJobsModal opened={opened} onClose={onClose} />
          </LayoutTierProvider>
        </MantineProvider>
      );
    });
  };

  it('lists the jobs ready to bill with its search focused', async () => {
    await render(true);
    expect(document.body.textContent).toContain('Jobs ready to bill');
    expect(document.querySelector('[data-testid="job-list"]')!.textContent).toBe('focused list');
  });

  it('shows nothing while closed', async () => {
    await render(false);
    expect(document.querySelector('[data-testid="job-list"]')).toBeNull();
  });
});
