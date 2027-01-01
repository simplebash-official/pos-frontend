/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import type { PanelBack } from '@/shared/panelTrail';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { IconBox } from '@tabler/icons-react';
import { installDrawerTestEnv } from '../testEnv';
import { TestHarness } from '../TestHarness';
import { AnimatedTabs } from '../AnimatedTabs';
import { DrawerFooter } from '../DrawerFooter';
import { IconAction } from '../IconAction';
import { InfoRow } from '../InfoRow';
import { Figure, KpiStrip, KpiTile, RangeFigure } from '../KpiStrip';
import { RichDrawer } from '../RichDrawer';

installDrawerTestEnv();

describe('drawer kit', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const show = async (node: ReactNode, role = 'admin') => {
    await act(async () => {
      root.render(<TestHarness role={role}>{node}</TestHarness>);
    });
  };
  const text = () => document.body.textContent ?? '';
  const buttons = () => Array.from(document.body.querySelectorAll('button'));

  describe('InfoRow', () => {
    it.each([false, true])(
      'draws an icon only when it is given one (stacked: %s)',
      async (stacked) => {
        await show(
          <InfoRow label="Received" stacked={stacked}>
            today
          </InfoRow>
        );
        expect(text()).toContain('Received');
        expect(container.querySelector('svg')).toBeNull();
        await show(
          <InfoRow icon={<IconBox size={16} />} label="Received" stacked={stacked}>
            today
          </InfoRow>
        );
        expect(container.querySelectorAll('svg')).toHaveLength(1);
      }
    );
  });

  describe('RangeFigure', () => {
    const props = { color: 'blue' };

    it('spells a range out as lowest and highest', async () => {
      await show(<RangeFigure range={{ min: 4_000, max: 4_800 }} {...props} />);
      expect(text()).toContain('Lowest');
      expect(text()).toContain('Rs. 40.00');
      expect(text()).toContain('Highest');
      expect(text()).toContain('Rs. 48.00');
    });

    it('shows one amount once', async () => {
      await show(<RangeFigure range={{ min: 4_800, max: 4_800 }} {...props} />);
      expect(text()).toContain('Rs. 48.00');
      expect(text()).not.toContain('Lowest');
    });

    it('shows a dash when there is nothing', async () => {
      await show(<RangeFigure range={null} {...props} />);
      expect(text()).toContain('—');
    });
  });

  it('KpiStrip lays its tiles in the strip class', async () => {
    await show(
      <KpiStrip>
        <KpiTile icon={<IconBox size={16} />} color="blue" label="Stock" info="How many are left.">
          <Figure value="20 units" color="blue" />
        </KpiTile>
      </KpiStrip>
    );
    expect(container.querySelector('.rich-drawer-kpis')).not.toBeNull();
    expect(text()).toContain('Stock');
    expect(text()).toContain('20 units');
    // The explanation waits behind the "i" mark.
    expect(container.querySelector('button[aria-label="About Stock"]')).not.toBeNull();
    expect(text()).not.toContain('How many are left.');
  });

  it('IconAction is named by its label and calls back, unless disabled', async () => {
    const onClick = vi.fn();
    await show(
      <>
        <IconAction
          kind="edit"
          label="Change price"
          icon={<IconBox size={16} />}
          onClick={onClick}
        />
        <IconAction
          kind="danger"
          label="Take stock out"
          icon={<IconBox size={16} />}
          onClick={onClick}
          disabled
        />
      </>
    );
    const edit = document.body.querySelector(
      'button[aria-label="Change price"]'
    ) as HTMLButtonElement;
    const danger = document.body.querySelector(
      'button[aria-label="Take stock out"]'
    ) as HTMLButtonElement;
    await act(async () => edit.click());
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(danger.disabled).toBe(true);
  });

  it('DrawerFooter puts the destructive action at the start and the rest at the end', async () => {
    await show(
      <DrawerFooter start={<button>Delete</button>}>
        <button>Close</button>
        <button>Edit</button>
      </DrawerFooter>
    );
    const labels = buttons().map((b) => b.textContent);
    expect(labels).toEqual(['Delete', 'Close', 'Edit']);
  });

  describe('AnimatedTabs', () => {
    const Demo = ({ onChange }: { onChange?: (v: string) => void }) => {
      const [value, setValue] = useState<'a' | 'b'>('a');
      return (
        <AnimatedTabs
          value={value}
          onChange={(v) => {
            setValue(v);
            onChange?.(v);
          }}
          tabs={[
            { value: 'a', label: 'Alpha', icon: <IconBox size={16} />, count: 3 },
            { value: 'b', label: 'Beta', icon: <IconBox size={16} />, count: 0 },
          ]}
        >
          {(v) => <div>{`panel ${v}`}</div>}
        </AnimatedTabs>
      );
    };

    it('shows the active tab panel, counts, and switches on click', async () => {
      const onChange = vi.fn();
      await show(<Demo onChange={onChange} />);
      expect(text()).toContain('Alpha');
      expect(text()).toContain('3');
      expect(text()).toContain('panel a');

      const beta = Array.from(document.body.querySelectorAll('[role="tab"]')).find((el) =>
        el.textContent?.includes('Beta')
      ) as HTMLElement;
      await act(async () => beta.click());
      await act(async () => {
        await vi.waitFor(() => expect(text()).toContain('panel b'), { timeout: 2000 });
      });
      expect(onChange).toHaveBeenCalledWith('b');
    });

    it('keeps the toolbar in place, with what was typed in it, when the tab changes', async () => {
      const tabs = [
        { value: 'a' as const, label: 'Alpha', icon: null },
        { value: 'b' as const, label: 'Beta', icon: null },
      ];
      const at = (value: 'a' | 'b') => (
        <AnimatedTabs value={value} onChange={() => undefined} tabs={tabs} toolbar={<input />}>
          {(v) => <div>{`panel ${v}`}</div>}
        </AnimatedTabs>
      );
      await show(at('a'));
      const box = document.body.querySelector('input')!;
      box.value = 'cable';
      await show(at('b'));
      await act(async () => {
        await vi.waitFor(() => expect(text()).toContain('panel b'), { timeout: 2000 });
      });
      expect(document.body.querySelector('input')).toBe(box);
      expect(box.closest('[role="tabpanel"]')).toBeNull();
    });

    it("only takes the parent's height when asked to fill", async () => {
      const panelStyle = () =>
        (document.body.querySelector('[role="tabpanel"]') as HTMLElement).style;
      await show(<Demo />);
      expect(panelStyle().flex).toBe('');
      await show(
        <AnimatedTabs
          fill
          value="a"
          onChange={() => undefined}
          tabs={[{ value: 'a', label: 'Alpha', icon: <IconBox size={16} /> }]}
        >
          {() => <div>panel</div>}
        </AnimatedTabs>
      );
      expect(panelStyle().display).toBe('flex');
      expect(panelStyle().minHeight).toBe('0');
    });

    it('links the panel to its tab for assistive technology', async () => {
      await show(<Demo />);
      const panel = document.body.querySelector('[role="tabpanel"]') as HTMLElement;
      const labelledBy = panel.getAttribute('aria-labelledby') as string;
      expect(document.getElementById(labelledBy)?.textContent).toContain('Alpha');
    });

    it('scrolls container to reveal full tab when an overlapped tab is clicked', async () => {
      await show(<Demo />);
      const list = document.body.querySelector('[role="tablist"]') as HTMLDivElement;
      expect(list).not.toBeNull();

      const scrollToSpy = vi.fn();
      list.scrollTo = scrollToSpy;
      list.scrollLeft = 80;

      // Mock bounding rects: list width 300 (left: 100, right: 400)
      vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        right: 400,
        width: 300,
        top: 0,
        bottom: 40,
        height: 40,
        x: 100,
        y: 0,
        toJSON: () => {},
      });

      const alphaTab = Array.from(document.body.querySelectorAll('[role="tab"]')).find((el) =>
        el.textContent?.includes('Alpha')
      ) as HTMLButtonElement;

      // Mock alphaTab as cut off on the left (left: 60 < list.left 100 + padding 10 = 110)
      vi.spyOn(alphaTab, 'getBoundingClientRect').mockReturnValue({
        left: 60,
        right: 180,
        width: 120,
        top: 0,
        bottom: 40,
        height: 40,
        x: 60,
        y: 0,
        toJSON: () => {},
      });

      await act(async () => {
        alphaTab.click();
      });

      // Delta: 60 - 110 = -50 -> targetLeft: 80 - 50 = 30
      expect(scrollToSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          left: 30,
        })
      );
    });
  });

  describe('RichDrawer', () => {
    const Drawer = ({ data, opened }: { data: string | null; opened: boolean }) => (
      <RichDrawer
        back={null}
        data={data}
        opened={opened}
        onClose={() => undefined}
        width="wide"
        title={{ icon: <IconBox size={20} />, text: 'Things', subtitle: 'All the things' }}
        footer={(item) => <DrawerFooter>{`footer ${item}`}</DrawerFooter>}
      >
        {(item) => <div>{`body ${item}`}</div>}
      </RichDrawer>
    );

    it('renders header, content and footer, with the width class', async () => {
      await show(<Drawer data="one" opened />);
      expect(text()).toContain('Things');
      expect(text()).toContain('All the things');
      expect(text()).toContain('body one');
      expect(text()).toContain('footer one');
      expect(document.body.querySelector('.rich-drawer--wide')).not.toBeNull();
    });

    it.each([false, true])(
      'leads back only when it was told where to (slide: %s)',
      async (slide) => {
        const onBack = vi.fn();
        const drawer = (back: PanelBack | null) => (
          <RichDrawer
            back={back}
            data="one"
            opened
            onClose={() => undefined}
            width="wide"
            slide={slide}
            title={{ icon: <IconBox size={20} />, text: 'Things', subtitle: 'All the things' }}
          >
            {(item) => item}
          </RichDrawer>
        );
        const button = () =>
          document.body.querySelector<HTMLButtonElement>('button[aria-label="Back: REP-000008"]');
        await show(drawer(null));
        expect(button()).toBeNull();
        await show(drawer({ name: 'REP-000008', onBack, trail: [] }));
        await act(async () => button()?.click());
        expect(onBack).toHaveBeenCalledTimes(1);
      }
    );

    it('keeps showing the last item while the drawer is still open without data', async () => {
      await show(<Drawer data="one" opened />);
      await show(<Drawer data={null} opened />);
      expect(text()).toContain('body one');
    });

    it('shows nothing before any item was ever given', async () => {
      await show(<Drawer data={null} opened />);
      expect(text()).not.toContain('body');
    });
  });
});
