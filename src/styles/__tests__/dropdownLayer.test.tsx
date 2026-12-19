/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider, Menu, Modal, Popover, Select, Tooltip } from '@mantine/core';
import { SearchCombobox } from '@/shared/components/SearchCombobox';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { mantineTheme } from '@/styles/theme';

installDrawerTestEnv();

/** The highest window in the app (`AdvanceReceiptModal`); every dropdown must open above it. */
const HIGHEST_WINDOW = 450;

let root: Root;

const render = async (child: ReactNode) => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MantineProvider theme={mantineTheme}>
        <LayoutTierProvider>
          <UiScaleProvider>
            <Modal opened onClose={() => undefined} zIndex={HIGHEST_WINDOW}>
              {child}
            </Modal>
          </UiScaleProvider>
        </LayoutTierProvider>
      </MantineProvider>
    );
  });
};

const layerOf = async (selector: string): Promise<number> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  const dropdown = document.body.querySelector<HTMLElement>(selector);
  if (dropdown === null) throw new Error(`nothing opened for ${selector}`);
  return Number(dropdown.style.zIndex);
};

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

describe('dropdowns inside a window', () => {
  it.each([
    ['Select', '.mantine-Popover-dropdown', <Select key="s" data={['a']} dropdownOpened />],
    [
      'Menu',
      '.mantine-Menu-dropdown',
      <Menu key="m" opened>
        <Menu.Target>
          <button type="button">open</button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item>a</Menu.Item>
        </Menu.Dropdown>
      </Menu>,
    ],
    [
      'Popover',
      '.mantine-Popover-dropdown',
      <Popover key="p" opened>
        <Popover.Target>
          <button type="button">open</button>
        </Popover.Target>
        <Popover.Dropdown>a</Popover.Dropdown>
      </Popover>,
    ],
  ])('opens a %s above the window', async (_, selector, child) => {
    await render(child);
    expect(await layerOf(selector)).toBeGreaterThan(HIGHEST_WINDOW);
  });

  it('opens a SearchCombobox above the window', async () => {
    await render(
      <SearchCombobox
        label="Item"
        items={[{ value: 'a', label: 'a' }]}
        value={null}
        onChange={() => undefined}
        emptyText="none"
        data-testid="box"
      />
    );
    await act(async () => {
      document.body.querySelector<HTMLInputElement>('[data-testid="box"]')!.click();
    });
    expect(await layerOf('.mantine-Popover-dropdown')).toBeGreaterThan(HIGHEST_WINDOW);
  });

  it('shows a Tooltip above the window', async () => {
    await render(
      <Tooltip label="help" opened>
        <button type="button">open</button>
      </Tooltip>
    );
    expect(await layerOf('.mantine-Tooltip-tooltip')).toBeGreaterThan(HIGHEST_WINDOW);
  });
});
