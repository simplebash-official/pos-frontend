import { useLayoutEffect, useRef, type RefObject } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { useLocation } from 'react-router-dom';

import { DURATION } from '@/shared/motion';
import { pageOf } from './routePage';

/**
 * Fades the page content in when the person moves to another page. Opacity only: the sidebar and
 * header stay still, the page is never remounted and navigation is never delayed. Moving inside a
 * page (a sub-path, a query string such as an open drawer) does not fade. Off for reduced motion.
 */
export const useRouteFade = (contentRef: RefObject<HTMLElement | null>): void => {
  const page = pageOf(useLocation().pathname);
  const reduced = useReducedMotion();
  const shownPage = useRef(page);

  // A layout effect, so the content is hidden before the new page is first painted.
  useLayoutEffect(() => {
    if (shownPage.current === page) return;
    shownPage.current = page;
    const content = contentRef.current;
    if (content === null || reduced === true) return;
    const fade = animate(
      content,
      { opacity: [0, 1] },
      { duration: DURATION.fast, ease: 'easeOut' }
    );
    // Jump to the end rather than stop, so a page is never left half see-through.
    return () => fade.complete();
  }, [page, reduced, contentRef]);
};
