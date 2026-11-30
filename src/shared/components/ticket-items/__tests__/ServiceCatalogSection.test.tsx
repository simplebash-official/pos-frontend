/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { ServiceCatalogSection } from '../ServiceCatalogSection';
import type { CatalogService, ServiceCatalogActions, ServiceCatalogCopy } from '../serviceCatalog';

installDrawerTestEnv();

const COPY: ServiceCatalogCopy = {
  title: 'Services',
  description: 'The work you do.',
  empty: 'No services yet.',
  priceLabel: 'Price',
  priceFieldLabel: 'Usual price',
  costLabel: 'Cost',
  costFieldLabel: 'Usual cost',
  addTitle: 'Add a service here',
  namePlaceholder: 'Name',
  offerLabel: 'Offer it',
  logId: 'test.save-service',
};

const DESIGN: CatalogService = {
  key: 'pst_design',
  name: 'Design',
  priceCents: 50_000,
  costCents: undefined,
  warranty: { coverage: { kind: 'none' } },
  active: true,
  version: 1,
};

const STALE = {
  message: 'This service was changed by someone else.',
  code: 'VERSION_CONFLICT',
  statusCode: 409,
};

describe('ready-made services list', () => {
  let container: HTMLDivElement;
  let root: Root;
  const actions = (failure: ServiceCatalogActions['failure']): ServiceCatalogActions => ({
    create: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    saving: false,
    failure,
    reset: vi.fn(),
  });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (services: CatalogService[], using: ServiceCatalogActions) => {
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <ServiceCatalogSection
            copy={COPY}
            services={services}
            loading={false}
            actions={using}
            togglingKey={null}
          />
        </TestHarness>
      );
    });
  };
  const button = (label: string) =>
    [...document.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label
    );
  const press = async (label: string) => {
    expect(button(label)).toBeDefined();
    await act(async () => button(label)?.click());
  };
  const nameBox = () =>
    document.querySelector<HTMLInputElement>('input[placeholder="Name"]') as HTMLInputElement;
  const typeName = async (value: string) => {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(nameBox(), value);
      nameBox().dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  it('says every service is hidden instead of claiming nothing matched', async () => {
    await render([{ ...DESIGN, active: false }], actions(null));
    expect(document.body.textContent).toContain(
      'Every service is hidden. Turn on Show hidden to see them.'
    );
    expect(document.body.textContent).not.toContain('No service matches.');
  });

  it('forgets an earlier failure when a form is opened and when typing', async () => {
    const using = actions({ message: 'Taken', code: 'PRINT_SERVICE_NAME_TAKEN' });
    await render([DESIGN], using);
    await press('Add a service');
    expect(using.reset).toHaveBeenCalledTimes(1);
    await typeName('Mug');
    expect(using.reset).toHaveBeenCalledTimes(2);
    await press('Cancel');
    await press('Edit Design');
    expect(using.reset).toHaveBeenCalledTimes(3);
  });

  it('saves against the version that was opened', async () => {
    const using = actions(null);
    await render([{ ...DESIGN, version: 4 }], using);
    await press('Edit Design');
    await press('Save Changes');
    expect(using.update).toHaveBeenCalledWith(
      'pst_design',
      4,
      expect.objectContaining({ name: 'Design' })
    );
  });

  it('blocks a stale form until the latest details are loaded', async () => {
    const using = actions(null);
    await render([DESIGN], using);
    await press('Edit Design');
    await typeName('My edit');

    const stale = { ...using, failure: STALE };
    await render([{ ...DESIGN, name: 'Design pro', version: 2 }], stale);
    expect(nameBox().value).toBe('My edit');
    expect(document.body.textContent).toContain('Loading the latest replaces what you typed.');
    expect(button('Save Changes')?.disabled).toBe(true);

    await press('Load the latest');
    expect(stale.reset).toHaveBeenCalled();
    await render([{ ...DESIGN, name: 'Design pro', version: 2 }], using);
    expect(nameBox().value).toBe('Design pro');
    expect(button('Save Changes')?.disabled).toBe(false);
  });
});
