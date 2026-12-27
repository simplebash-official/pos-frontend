import {
  ActionIcon,
  Center,
  Group,
  ScrollArea,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatDisplayNumber } from './calculatorEngine';
import type { CalculatorHistoryItem } from './types';

export interface CalculatorHistoryProps {
  history: CalculatorHistoryItem[];
  onRecall: (item: CalculatorHistoryItem) => void;
  onClear: () => void;
}

export const CalculatorHistory = ({ history, onRecall, onClear }: CalculatorHistoryProps) => (
  <>
    <Group justify="space-between" h={32} px="xs">
      <Text size="sm" fw={700}>
        {t('History')}
      </Text>
      {history.length > 0 && (
        <Tooltip label={t('Clear History')}>
          <ActionIcon
            variant="subtle"
            color="error"
            onClick={onClear}
            aria-label={t('Clear History')}
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
    {history.length === 0 ? (
      <Center flex={1}>
        <Text size="sm" c="dimmed">
          {t('No recent calculations')}
        </Text>
      </Center>
    ) : (
      <ScrollArea flex={1} mih={0} classNames={{ viewport: 'scrollarea-fluid-content' }}>
        {history.map((item) => (
          <UnstyledButton
            key={item.id}
            className="calc-history-item"
            onClick={() => onRecall(item)}
          >
            <Text size="xs" c="dimmed" truncate>
              {item.expression}
            </Text>
            <Text size="md" fw={600} truncate>
              {formatDisplayNumber(item.result)}
            </Text>
          </UnstyledButton>
        ))}
      </ScrollArea>
    )}
  </>
);
