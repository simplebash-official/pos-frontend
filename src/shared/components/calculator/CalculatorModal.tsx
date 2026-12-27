import { useState } from 'react';
import { ActionIcon, Group, Modal, Text, Tooltip } from '@mantine/core';
import { IconHistory } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { Calculator } from './Calculator';

export interface CalculatorModalProps {
  opened: boolean;
  onClose: () => void;
  onSelectResult?: (value: string) => void;
  initialValue?: string;
  title?: string;
}

export const CalculatorModal = ({
  opened,
  onClose,
  onSelectResult,
  initialValue,
  title,
}: CalculatorModalProps) => {
  const isMobile = useIsMobile();
  const [historyOpen, setHistoryOpen] = useState(false);

  const handleClose = () => {
    setHistoryOpen(false);
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      centered
      fullScreen={isMobile}
      size={320}
      title={
        <Group justify="space-between" wrap="nowrap" pr="xs">
          <Text fw={700} size="lg" truncate>
            {title || t('Calculator')}
          </Text>
          <Tooltip label={t('History')}>
            <ActionIcon
              size={isMobile ? 44 : 'md'}
              variant={historyOpen ? 'light' : 'subtle'}
              color={historyOpen ? 'brand' : 'idle'}
              aria-label={t('History')}
              aria-pressed={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
            >
              <IconHistory size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>
      }
      styles={{ title: { flex: 1, minWidth: 0 } }}
    >
      <Calculator
        initialValue={initialValue}
        onSelectResult={onSelectResult}
        historyOpen={historyOpen}
        onHistoryClose={() => setHistoryOpen(false)}
      />
    </Modal>
  );
};
