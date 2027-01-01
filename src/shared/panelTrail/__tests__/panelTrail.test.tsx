/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import {
  closesTo,
  NO_TRAIL,
  PanelPlaceProvider,
  readTrail,
  usePanelAddress,
  usePanelBack,
  usePanelLinkState,
  usePanelPlace,
  type PanelStop,
} from '..';

const Go = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} state={usePanelLinkState()}>
    {children}
  </Link>
);

/** A page that is itself the open panel, as the address and router state describe it. */
const Panel = ({ stop, over }: { stop: PanelStop; over?: PanelStop }) => {
  const back = usePanelBack(readTrail(useLocation().state));
  const place = usePanelPlace(stop, back);
  return (
    <PanelPlaceProvider value={place}>
      <h1>{stop.name}</h1>
      {back !== null && <button onClick={back.onBack}>{`Back ${back.name}`}</button>}
      <Go to="/a">to A</Go>
      <Go to="/b">to B</Go>
      {over !== undefined && <Over stop={over} />}
    </PanelPlaceProvider>
  );
};
const Over = ({ stop }: { stop: PanelStop }) => (
  <PanelPlaceProvider
    value={usePanelPlace(
      stop,
      closesTo('B', () => undefined)
    )}
  >
    <Go to="/a">over to A</Go>
  </PanelPlaceProvider>
);
const Address = () => <output>{usePanelAddress(ROUTES.JOBS)('jobKey', 'rep_1')}</output>;

describe('the way back between panels', () => {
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

  const render = (entry: string) =>
    act(async () =>
      root.render(
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/a" element={<Panel stop={{ to: '/a', name: 'A' }} />} />
            <Route
              path="/b"
              element={
                <Panel stop={{ to: '/b', name: 'B' }} over={{ to: '/bill', name: 'Bill' }} />
              }
            />
            <Route path="*" element={<Address />} />
          </Routes>
        </MemoryRouter>
      )
    );
  const title = () => container.querySelector('h1')?.textContent;
  const back = () => container.querySelector('button');
  const press = (label: string) =>
    act(async () =>
      [...container.querySelectorAll('a')].find((a) => a.textContent === label)?.click()
    );

  it('has nowhere to go back to when opened directly', async () => {
    await render('/a');
    expect(back()).toBeNull();
  });

  it('goes back one place at a time', async () => {
    await render('/a');
    await press('to B');
    await press('to A');
    expect(back()?.textContent).toBe('Back B');
    await act(async () => back()?.click());
    expect(title()).toBe('B');
    expect(back()?.textContent).toBe('Back A');
    await act(async () => back()?.click());
    expect(title()).toBe('A');
    expect(back()).toBeNull();
  });

  it('comes back to the panel underneath, not to what was open over it', async () => {
    await render('/b');
    await press('over to A');
    expect(back()?.textContent).toBe('Back B');
  });

  it("keeps the list's filters only when that list is the page on screen", async () => {
    await render('/jobs?stage=all&sort=created-desc');
    expect(container.textContent).toBe('/jobs?stage=all&sort=created-desc&jobKey=rep_1');
    act(() => root.unmount());
    root = createRoot(container);
    await render('/billing?stage=all');
    expect(container.textContent).toBe('/jobs?jobKey=rep_1');
  });

  it('ignores router state that is not a trail', () => {
    expect(readTrail(null)).toBe(NO_TRAIL);
    expect(readTrail({ section: 'daily-goal' })).toBe(NO_TRAIL);
    expect(readTrail({ panelTrail: [{ to: 3 }] })).toBe(NO_TRAIL);
  });
});
