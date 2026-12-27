import { useRef, useState } from 'react';
import { Group, Modal, Text } from '@mantine/core';
import { IconHistory, IconPictureInPicture, IconX } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { Calculator, type CalculatorProps } from './Calculator';
import { CalculatorRoundButton } from './CalculatorRoundButton';
import type { Place } from './floatingCalculator';

/** Above every window in the app and the floating calculator, below dropdowns and tooltips. */
const MODAL_LAYER = 470;

export interface CalculatorModalProps extends Pick<
  CalculatorProps,
  'state' | 'update' | 'onSelectResult'
> {
  opened: boolean;
  onClose: () => void;
  /** Turns it into a floating window, starting exactly where it is now. */
  onPopOut: (place: Place) => void;
  /** Off when it closes by popping out: the floating window has the keyboard then. */
  returnFocus: boolean;
  title?: string;
}

export const CalculatorModal = ({
  opened,
  onClose,
  onPopOut,
  returnFocus,
  title,
  ...calculator
}: CalculatorModalProps) => {
  const isMobile = useIsMobile();
  const [historyOpen, setHistoryOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const popOut = () => {
    const box = contentRef.current!.closest('.mantine-Modal-content')!.getBoundingClientRect();
    setHistoryOpen(false);
    onPopOut({ x: box.left, y: box.top });
  };

  const close = () => {
    setHistoryOpen(false);
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      withCloseButton={false}
      returnFocus={returnFocus}
      zIndex={MODAL_LAYER}
      centered
      fullScreen={isMobile}
      size={320}
      title={
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text fw={700} size="lg" truncate>
            {title || t('Calculator')}
          </Text>
          <Group gap="2xs" wrap="nowrap" flex="none">
            <CalculatorRoundButton
              label={t('History')}
              icon={IconHistory}
              pressed={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
            />
            {!isMobile && (
              <CalculatorRoundButton
                label={t('Pop out')}
                icon={IconPictureInPicture}
                onClick={popOut}
              />
            )}
            <CalculatorRoundButton label={t('Close')} icon={IconX} danger onClick={close} />
          </Group>
        </Group>
      }
      styles={{
        // As tall as the floating window's title bar, so popping out moves nothing.
        header: { paddingBlock: 0, paddingInlineEnd: 'var(--mantine-spacing-md)' },
        title: { flex: 1, minWidth: 0 },
      }}
    >
      <div ref={contentRef}>
        <Calculator
          {...calculator}
          historyOpen={historyOpen}
          onHistoryClose={() => setHistoryOpen(false)}
        />
      </div>
    </Modal>
  );
};
