import { useRef, type KeyboardEvent } from 'react';
import { ActionIcon, TextInput, rem } from '@mantine/core';
import { IconSearch, IconX } from '@tabler/icons-react';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';

export interface HistorySearchBoxProps {
  value: string;
  onChange: (value: string) => void;
}

/** The one search box over every list of a customer's history. */
export const HistorySearchBox = ({ value, onChange }: HistorySearchBoxProps) => {
  const isMobile = useIsMobile();
  const input = useRef<HTMLInputElement>(null);
  const hasText = value !== '';

  // Escape empties the box first; the drawer closes on the next one.
  const clearOnEscape = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || !hasText || event.nativeEvent.isComposing) return;
    event.stopPropagation();
    onChange('');
  };

  return (
    <TextInput
      ref={input}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      onKeyDown={clearOnEscape}
      data-mantine-stop-propagation={hasText ? 'true' : undefined}
      aria-label={t('Search this customer’s history')}
      placeholder={t('Number, item, amount or date')}
      autoComplete="off"
      leftSection={<IconSearch size={16} />}
      rightSectionWidth={isMobile ? 44 : undefined}
      rightSection={
        hasText ? (
          <ActionIcon
            variant="subtle"
            color="idle"
            size={isMobile ? 44 : 'sm'}
            aria-label={t('Clear search')}
            onClick={() => {
              onChange('');
              input.current?.focus();
            }}
          >
            <IconX size={16} />
          </ActionIcon>
        ) : undefined
      }
      styles={isMobile ? { input: { height: rem(44), fontSize: rem(16) } } : undefined}
    />
  );
};
