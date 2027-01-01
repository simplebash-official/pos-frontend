import { t } from '@/shared/i18n/t';
import { SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { RequiredMark } from '@/shared/components/RequiredMark';

export interface SerialNumberFieldsProps {
  /** One entry per unit; each gets its own box. */
  serialNumbers: string[];
  onChange: (serialNumbers: string[]) => void;
  size: 'sm' | 'md';
}

/** The serial number of each unit coming into stock, one box per unit. */
export const SerialNumberFields = ({ serialNumbers, onChange, size }: SerialNumberFieldsProps) => (
  <Stack gap={6}>
    <Text size="sm" fw={500}>
      {t('Serial numbers')}
      <RequiredMark />
    </Text>
    <Text size="xs" c="dimmed">
      {t('This item is tracked by serial number. Enter the serial for each unit received.')}
    </Text>
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
      {serialNumbers.map((serialNumber, index) => (
        <TextInput
          key={index}
          aria-label={`${t('Serial number for unit')} ${index + 1}`}
          placeholder={`${t('Serial number for unit')} ${index + 1}`}
          value={serialNumber}
          onChange={(event) => {
            const next = [...serialNumbers];
            next[index] = event.currentTarget.value;
            onChange(next);
          }}
          size={size}
        />
      ))}
    </SimpleGrid>
  </Stack>
);
