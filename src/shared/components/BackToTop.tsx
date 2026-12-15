import { t } from '@/shared/i18n/t';
import { useEffect, useRef, useState } from 'react';
import { ActionIcon, Tooltip, rem } from '@mantine/core';
import { IconArrowUp } from '@tabler/icons-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMotionPresets } from '@/shared/motion';
import { useIsMobile } from '@/shared/hooks/useResponsive';

/** How far down the page has to be scrolled before the button shows. */
export const BACK_TO_TOP_AFTER_PX = 400;

/**
 * A round button in the bottom-right corner that appears once the page is scrolled down and
 * takes it back to the top. Every page scrolls inside the shell's `<main>` box, not the window,
 * so the button finds that box from where it is placed.
 */
export const BackToTop = () => {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);
  const { reduced, pop, transition } = useMotionPresets();
  const isMobile = useIsMobile();

  useEffect(() => {
    const anchor = anchorRef.current;
    if (anchor === null) return undefined;
    const scroller = anchor.closest('main');
    if (scroller === null) throw new Error('BackToTop must be placed inside the app shell');
    scrollerRef.current = scroller;
    const follow = () => setShown(scroller.scrollTop > BACK_TO_TOP_AFTER_PX);
    follow();
    scroller.addEventListener('scroll', follow, { passive: true });
    return () => scroller.removeEventListener('scroll', follow);
  }, []);

  const size = isMobile ? 48 : 44;
  const inset = isMobile ? 16 : 24;

  return (
    <>
      <span ref={anchorRef} hidden />
      <AnimatePresence>
        {shown && (
          <motion.div
            key="back-to-top"
            initial={pop.initial}
            animate={pop.animate}
            exit={
              reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.85 }
            }
            transition={transition}
            style={{
              position: 'fixed',
              right: rem(inset),
              bottom: `calc(${rem(inset)} + env(safe-area-inset-bottom))`,
              // Above the page, below Mantine's drawers and windows (200).
              zIndex: 150,
            }}
          >
            <Tooltip label={t('Back to top')} disabled={isMobile} position="left">
              <ActionIcon
                size={size}
                radius="xl"
                variant="filled"
                color="brand"
                aria-label={t('Back to top')}
                onClick={() =>
                  scrollerRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
                }
                style={{ boxShadow: 'var(--mantine-shadow-md)' }}
              >
                <IconArrowUp size={20} />
              </ActionIcon>
            </Tooltip>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
