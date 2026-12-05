import type { ReactNode } from 'react';
import { ActionIcon, Box, Group, Modal, Stack, Text, type ModalProps } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { AnimatePresence, motion, type Transition, type Variants } from 'framer-motion';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import {
  DURATION,
  EASE,
  StepSwitch,
  useMotionPresets,
  WINDOW_EXIT_SECONDS,
  WINDOW_SPRING,
} from '@/shared/motion';
import { SpotlightSteps } from './SpotlightParts';

/** Leaving speeds up as it goes. */
const LEAVE: Transition = { duration: WINDOW_EXIT_SECONDS, ease: [0.4, 0, 1, 1] };

/** On a computer the window pops up and shrinks away. */
const POP: Variants = {
  hidden: { opacity: 0, scale: 0.92, y: 28 },
  shown: { opacity: 1, scale: 1, y: 0, transition: WINDOW_SPRING },
  closed: { opacity: 0, scale: 0.95, y: 16, transition: LEAVE },
};

/** On a phone it fills the screen, so it slides up and down (no bounce, which would show a gap). */
const SHEET: Variants = {
  hidden: { y: '100%' },
  shown: { y: '0%', transition: { duration: 0.35, ease: EASE } },
  closed: { y: '100%', transition: LEAVE },
};

/**
 * No CSS movement of Mantine's own: it only keeps the window (and fades the backdrop) long enough
 * for framer-motion to play the way out.
 */
const HOLD_WHILE_LEAVING: ModalProps['transitionProps'] = {
  transition: { in: {}, out: {}, transitionProperty: 'none' },
  duration: WINDOW_EXIT_SECONDS * 1000 + 20,
};

export interface SpotlightModalProps {
  opened: boolean;
  onClose: () => void;
  /** Called once the window has left the screen: clear what it showed here, not in `onClose`. */
  onClosed?: () => void;
  /** The illustration, usually a `SpotlightStage`. */
  stage: ReactNode;
  /** A short pill above the title ("One-time setup", "New"). */
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Anything under the description: a feature list, a form, a picture. */
  children?: ReactNode;
  /** The footer buttons, usually a soft "back" button on the left and `SpotlightNextButton`. */
  actions: ReactNode;
  /** For a window of several steps: dots show where the person is and the content slides. */
  steps?: { current: number; count: number };
  /** `stacked` puts the stage on top; `split` puts it on the left (on a phone it is stacked). */
  layout: 'stacked' | 'split';
  /** Above the window it is opened from, when that window sits above the usual layer. */
  zIndex?: number;
  /** Off while a window opened from this one is open, so Escape closes only that one. */
  closeOnEscape?: boolean;
  /** Nothing can close the window: no X, Escape or outside click. */
  locked?: boolean;
}

/**
 * A big illustrated window to introduce something: a first-time setup, a new feature, a tour.
 * Built from parts so each use decides its own picture, words, body and buttons.
 */
export const SpotlightModal = ({
  opened,
  onClose,
  onClosed,
  stage,
  eyebrow,
  title,
  description,
  children,
  actions,
  steps,
  layout,
  zIndex,
  closeOnEscape,
  locked = false,
}: SpotlightModalProps) => {
  const isMobile = useIsMobile();
  const { reduced } = useMotionPresets();
  const split = layout === 'split' && !isMobile;
  const stepKey = steps === undefined ? 0 : steps.current;

  const stageSwap = (
    <Box pos="relative" style={{ overflow: 'hidden' }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={stepKey}
          initial={reduced ? false : { opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.35, ease: EASE }}
        >
          {stage}
        </motion.div>
      </AnimatePresence>
    </Box>
  );

  const content = (
    <Stack
      gap="lg"
      px={isMobile ? 'lg' : 'xl'}
      pb={isMobile ? 'lg' : 'xl'}
      pt={split ? 'xl' : 'xs'}
      style={{ flex: 1, minHeight: 0 }}
    >
      {steps !== undefined && steps.count > 1 && (
        <Group justify={split ? 'flex-start' : 'center'}>
          <SpotlightSteps step={steps.current} count={steps.count} />
        </Group>
      )}
      <StepSwitch step={stepKey}>
        <Stack gap="lg" align={split ? 'flex-start' : 'center'}>
          <Stack gap={8} align={split ? 'flex-start' : 'center'} ta={split ? 'left' : 'center'}>
            {eyebrow !== undefined && <span className="spotlight-eyebrow">{eyebrow}</span>}
            <Modal.Title
              fz={isMobile ? 22 : 26}
              fw={800}
              lh={1.2}
              c="var(--text-primary)"
              style={{ letterSpacing: '-0.01em' }}
            >
              {title}
            </Modal.Title>
            {description !== undefined && (
              <Text size="sm" c="var(--text-secondary)" maw={400} lh={1.55}>
                {description}
              </Text>
            )}
          </Stack>
          {children}
        </Stack>
      </StepSwitch>
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0 } : { duration: DURATION.base, ease: EASE, delay: 0.2 }}
        style={{ marginTop: 'auto' }}
      >
        {actions}
      </motion.div>
    </Stack>
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      withCloseButton={false}
      centered
      fullScreen={isMobile}
      size={split ? 860 : 480}
      padding={0}
      transitionProps={HOLD_WHILE_LEAVING}
      onExitTransitionEnd={onClosed}
      // The window you see is the moving box below; Mantine's own box only holds its place.
      styles={{
        content: { background: 'transparent', boxShadow: 'none', border: 0, overflow: 'visible' },
        body: { maxHeight: 'inherit' },
      }}
      zIndex={zIndex}
      closeOnEscape={!locked && closeOnEscape !== false}
      closeOnClickOutside={!locked}
    >
      <motion.div
        className="spotlight-window"
        data-sheet={isMobile ? true : undefined}
        variants={isMobile ? SHEET : POP}
        initial={reduced ? false : 'hidden'}
        animate={opened ? 'shown' : 'closed'}
      >
        <Box
          pos="relative"
          style={
            split
              ? { display: 'grid', gridTemplateColumns: '1fr 1fr', minHeight: 440 }
              : {
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: isMobile ? '100dvh' : undefined,
                }
          }
        >
          {!locked && (
            <ActionIcon
              className="spotlight-close"
              variant="default"
              radius="xl"
              size={isMobile ? 44 : 34}
              onClick={onClose}
              aria-label={t('Close')}
            >
              <IconX size={16} />
            </ActionIcon>
          )}
          {stageSwap}
          {content}
        </Box>
      </motion.div>
    </Modal>
  );
};
