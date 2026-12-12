import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import { useLayoutTier } from '@/shared/hooks/useResponsive';
import { computeUiScale } from './uiScaleModel';
import { UiScaleContext } from './uiScaleContext';

/** A window drag fires `resize` every frame; the scale settles once, this long after it stops. */
const SETTLE_DELAY = 120;

/** The CSS variable `html { font-size }` and the icon rule in `global.css` read. */
const SCALE_VARIABLE = '--ui-scale';

interface Viewport {
  width: number;
  height: number;
}

const readViewport = (): Viewport => ({ width: window.innerWidth, height: window.innerHeight });

/**
 * Works out the interface scale once for the whole app and publishes it as `--ui-scale` on
 * `<html>`, where `global.css` turns it into the root font-size. Everything sized in rem (Mantine's
 * components, tokens and numeric props, `rem()` in styles) then scales together; the layout tiers
 * stay on real viewport pixels and do not change.
 *
 * Like `LayoutTierProvider` it is the only subscription: components never listen for the window
 * size themselves. The first scale is worked out while rendering and written in a layout effect, so
 * the first paint is already at the right size.
 */
export const UiScaleProvider = ({ children }: { children: ReactNode }) => {
  const tier = useLayoutTier();
  const coarsePointer = useMediaQuery('(pointer: coarse)', false, {
    getInitialValueInEffect: false,
  });
  const [viewport, setViewport] = useState(readViewport);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const next = readViewport();
        setViewport((current) =>
          current.width === next.width && current.height === next.height ? current : next
        );
      }, SETTLE_DELAY);
    };
    window.addEventListener('resize', settle);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', settle);
    };
  }, []);

  const scale = computeUiScale({
    width: viewport.width,
    height: viewport.height,
    tier,
    coarsePointer,
  });

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty(SCALE_VARIABLE, String(scale));
    return () => {
      root.style.removeProperty(SCALE_VARIABLE);
    };
  }, [scale]);

  return <UiScaleContext.Provider value={scale}>{children}</UiScaleContext.Provider>;
};
