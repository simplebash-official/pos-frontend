import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

import { pageOf } from './routePage';

/** How long Back keeps trying to reach the saved place while the page's data is still loading. */
const RESTORE_FOR_MS = 600;

/**
 * Every page scrolls inside the shell's one `Main` box, so its position would otherwise carry over
 * from one page to the next. A new page starts at the top; Back and Forward return to where that
 * page was left. Moving inside a page (a sub-path, a query string) keeps the place.
 */
export const useMainScrollRestoration = (mainRef: RefObject<HTMLElement | null>): void => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const shownPage = useRef(pageOf(location.pathname));

  // Remember where each history entry was scrolled to.
  useEffect(() => {
    const main = mainRef.current;
    if (main === null) return;
    const save = () => positions.current.set(location.key, main.scrollTop);
    main.addEventListener('scroll', save, { passive: true });
    return () => main.removeEventListener('scroll', save);
  }, [location.key, mainRef]);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (main === null) return;
    const previousPage = shownPage.current;
    shownPage.current = pageOf(location.pathname);

    if (navigationType !== 'POP') {
      if (shownPage.current !== previousPage) main.scrollTop = 0;
      return;
    }

    const target = positions.current.get(location.key);
    if (target === undefined) return;
    const reached = () => {
      main.scrollTop = target;
      return Math.abs(main.scrollTop - target) < 1;
    };
    if (reached()) return;

    // The page is still too short (its data is loading): keep trying for a moment, and give up
    // at once if the person starts scrolling themselves.
    const deadline = performance.now() + RESTORE_FOR_MS;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      main.removeEventListener('wheel', stop);
      main.removeEventListener('touchmove', stop);
    };
    const step = () => {
      if (reached() || performance.now() > deadline) {
        stop();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    main.addEventListener('wheel', stop, { passive: true });
    main.addEventListener('touchmove', stop, { passive: true });
    frame = requestAnimationFrame(step);
    return stop;
  }, [location.key, location.pathname, navigationType, mainRef]);
};
