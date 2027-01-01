import { createContext, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { AppRoute } from '@/constants/routes';

/** One place to come back to. */
export interface PanelStop {
  /** The address that opens it again. */
  to: string;
  /** What the person knows it by, such as "REP-000008" or a customer's name. */
  name: string;
}

/** The places a person came through to reach a panel, oldest first. */
export type PanelTrail = readonly PanelStop[];

/** Router state for a link to another panel; `null` when there is nowhere to come back to. */
export type PanelLinkState = { panelTrail: PanelTrail } | null;

/** What a panel's Back button does. */
export interface PanelBack {
  name: string;
  onBack: () => void;
  /** Everything passed on the way here, so a link from this panel can lead further back. */
  trail: PanelTrail;
}

export const NO_TRAIL: PanelTrail = [];

const PlaceContext = createContext<PanelLinkState>(null);

/** Tells every link inside which place to come back to; give it what `usePanelPlace` returns. */
export const PanelPlaceProvider = PlaceContext.Provider;

/** The router `state` a link inside a panel passes when it opens another panel. */
export const usePanelLinkState = (): PanelLinkState => useContext(PlaceContext);

const isStop = (value: unknown): value is PanelStop =>
  typeof value === 'object' &&
  value !== null &&
  'to' in value &&
  typeof value.to === 'string' &&
  'name' in value &&
  typeof value.name === 'string';

/** The trail a link passed on; empty when the page was opened any other way. */
export const readTrail = (state: unknown): PanelTrail =>
  typeof state === 'object' &&
  state !== null &&
  'panelTrail' in state &&
  Array.isArray(state.panelTrail) &&
  state.panelTrail.every(isStop)
    ? state.panelTrail
    : NO_TRAIL;

const linkState = (trail: PanelTrail): PanelLinkState =>
  trail.length === 0 ? null : { panelTrail: trail };

/**
 * The router state for links that leave this panel or page. A panel opened over another one
 * answers with the one underneath, because that is what an address can open again.
 *
 * @param stop How to open this place again; `null` until it has loaded.
 * @param back How the person got here.
 */
export const usePanelPlace = (stop: PanelStop | null, back: PanelBack | null): PanelLinkState => {
  const underneath = useContext(PlaceContext);
  if (underneath !== null) return underneath;
  if (stop === null) return null;
  return linkState([...(back === null ? NO_TRAIL : back.trail), stop]);
};

/** Builds the address of a panel, keeping the filters when its own list is the page on screen. */
export const usePanelAddress = (route: AppRoute): ((param: string, key: string) => string) => {
  const location = useLocation();
  return (param, key) => {
    const params = new URLSearchParams(location.pathname === route ? location.search : '');
    params.set(param, key);
    return `${route}?${params.toString()}`;
  };
};

/** Back along the trail one place at a time; `null` when the panel was opened from its own list. */
export const usePanelBack = (trail: PanelTrail): PanelBack | null => {
  const navigate = useNavigate();
  if (trail.length === 0) return null;
  const last = trail[trail.length - 1];
  return {
    name: last.name,
    trail,
    onBack: () => navigate(last.to, { replace: true, state: linkState(trail.slice(0, -1)) }),
  };
};

/** Back for a panel opened over another one: it only has to close. */
export const closesTo = (name: string, onClose: () => void): PanelBack => ({
  name,
  onBack: onClose,
  trail: NO_TRAIL,
});
