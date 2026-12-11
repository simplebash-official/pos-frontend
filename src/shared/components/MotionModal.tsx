import type { ReactNode } from 'react';
import { Box, Modal, Text } from '@mantine/core';
import { motion } from 'framer-motion';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { HOLD_WHILE_LEAVING, useMotionPresets, WINDOW_POP, WINDOW_SHEET } from '@/shared/motion';

export interface MotionModalProps {
  /** `false` plays the way out; keep the window mounted until `onClosed`. */
  opened: boolean;
  /** The person asked to close it (X, Escape, outside click). */
  onClose: () => void;
  /** The window has left the screen. */
  onClosed: () => void;
  title: ReactNode;
  size: 'md' | 'lg' | 'xl';
  children: ReactNode;
}

/** A centred window (a full screen on a phone) that framer-motion pops up and puts away. */
export const MotionModal = ({
  opened,
  onClose,
  onClosed,
  title,
  size,
  children,
}: MotionModalProps) => {
  const isMobile = useIsMobile();
  const { reduced } = useMotionPresets();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      onExitTransitionEnd={onClosed}
      withCloseButton={false}
      size={size}
      centered
      fullScreen={isMobile}
      transitionProps={HOLD_WHILE_LEAVING}
      // The window you see is the moving box below; Mantine's own box only holds its place.
      styles={{
        content: { background: 'transparent', boxShadow: 'none', border: 0, overflow: 'visible' },
        body: { padding: 0, maxHeight: 'inherit' },
      }}
    >
      <motion.div
        className="spotlight-window"
        data-sheet={isMobile ? true : undefined}
        // Nothing on a leaving window can be pressed again.
        inert={!opened}
        variants={isMobile ? WINDOW_SHEET : WINDOW_POP}
        initial={reduced ? false : 'hidden'}
        animate={opened ? 'shown' : 'closed'}
      >
        <Modal.Header bg="var(--bg-card)">
          <Modal.Title>
            <Text fw={700} size="lg">
              {title}
            </Text>
          </Modal.Title>
          <Modal.CloseButton aria-label={t('Close')} />
        </Modal.Header>
        <Box px="md" pb="md">
          {children}
        </Box>
      </motion.div>
    </Modal>
  );
};
