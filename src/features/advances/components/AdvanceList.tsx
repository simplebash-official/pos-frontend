import { Fragment } from 'react';
import { ActionIcon, Box, Button, Group, Menu, Stack, Text } from '@mantine/core';
import { IconArrowBackUp, IconCash, IconDots, IconReceipt, IconX } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { formatMoney } from '@/shared/calculations/currency';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatDate, formatTime } from '@/shared/lib/date';
import type { SearchTerm } from '@/shared/lib/search';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import { colorVar } from '@/styles/colors';
import { methodLabel, spentParts, statusLook } from '../lib/advanceView';
import type { Advance } from '../types';
import type { SettleAdvanceTarget } from './SettleAdvanceModal';

export interface AdvanceListProps {
  advances: readonly Advance[];
  /** Words to mark in the rows; empty for none. */
  terms: readonly SearchTerm[];
  onReceipt: (advance: Advance) => void;
  onSettle: (target: SettleAdvanceTarget) => void;
  /** Told when a "more actions" menu opens or closes, so a window around it ignores Escape. */
  onMenuChange: (open: boolean) => void;
}

/** An advance nothing has happened to yet, so it can still be cancelled as a mistake. */
const untouched = (advance: Advance): boolean =>
  advance.appliedCents === 0 &&
  advance.refundedCents === 0 &&
  advance.forfeitedCents === 0 &&
  advance.reversedCents === 0;

/** Advances newest first, each with when it was paid, how, who took it and what is left. */
export const AdvanceList = ({
  advances,
  terms,
  onReceipt,
  onSettle,
  onMenuChange,
}: AdvanceListProps) => {
  const isMobile = useIsMobile();
  const mayRefund = useHasPermission(PERMISSIONS.ADVANCES_REFUND);
  const mayForfeit = useHasPermission(PERMISSIONS.ADVANCES_FORFEIT);
  const buttonHeight = isMobile ? 44 : undefined;

  return (
    <Stack gap="xs">
      {advances.map((advance, index) => {
        const look = statusLook(advance.status);
        const holds = advance.remainingCents > 0;
        const mayKeep = holds && mayForfeit;
        const mayCancel = holds && mayRefund && untouched(advance);
        return (
          <FadeIn key={advance.key} index={index}>
            <Box
              p="sm"
              style={{
                background: 'var(--bg-app)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--mantine-radius-default)',
              }}
            >
              <Group justify="space-between" wrap="nowrap" gap="xs">
                <Text fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <SearchHighlight text={formatMoney(advance.amountCents)} terms={terms} />
                </Text>
                <Group gap={6} wrap="nowrap">
                  <Box
                    w={8}
                    h={8}
                    style={{ borderRadius: '50%', background: colorVar(look.color, 'filled') }}
                  />
                  <Text size="xs" fw={700} c={look.color}>
                    <SearchHighlight text={look.label} terms={terms} />
                  </Text>
                </Group>
              </Group>

              <Text size="xs" mt={4}>
                <SearchHighlight
                  text={`${methodLabel(advance.paymentMethod)} · ${formatDate(advance.receivedAt)}`}
                  terms={terms}
                />
                , {formatTime(advance.receivedAt)}
              </Text>
              <Text size="xs" c="dimmed">
                <SearchHighlight
                  text={`${advance.advanceNumber} · ${advance.receivedByNameSnapshot}`}
                  terms={terms}
                />
              </Text>
              {advance.remainingCents !== advance.amountCents && (
                <Text size="xs" c="dimmed">
                  {spentParts([advance]).map((part) => (
                    <Fragment key={part.label}>
                      <SearchHighlight
                        text={`${part.label} ${formatMoney(part.cents)} · `}
                        terms={terms}
                      />
                    </Fragment>
                  ))}
                  <SearchHighlight
                    text={`${t('Held')} ${formatMoney(Math.max(0, advance.remainingCents))}`}
                    terms={terms}
                  />
                </Text>
              )}

              <Group
                gap={6}
                wrap="nowrap"
                align="flex-start"
                mt="xs"
                pt="xs"
                style={{ borderTop: '1px solid var(--border)' }}
              >
                {/* Longer words wrap inside this group, so the menu button stays at the right. */}
                <Group gap={6} style={{ flex: 1, minWidth: 0 }}>
                  <Button
                    size="compact-sm"
                    variant="light"
                    color="idle"
                    h={buttonHeight}
                    leftSection={<IconReceipt size={14} />}
                    onClick={() => onReceipt(advance)}
                    data-log-id="advances.open-receipt"
                  >
                    {t('Receipt')}
                  </Button>
                  {holds && mayRefund && (
                    <Button
                      size="compact-sm"
                      variant="light"
                      h={buttonHeight}
                      leftSection={<IconArrowBackUp size={14} />}
                      onClick={() => onSettle({ advance, mode: 'refund' })}
                      data-log-id="advances.open-refund"
                    >
                      {t('Pay back')}
                    </Button>
                  )}
                </Group>
                {(mayKeep || mayCancel) && (
                  <Menu position="bottom-end" shadow="md" withinPortal onChange={onMenuChange}>
                    <Menu.Target>
                      <ActionIcon
                        variant="subtle"
                        color="idle"
                        size={28}
                        w={isMobile ? 32 : undefined}
                        h={buttonHeight}
                        aria-label={t('More actions')}
                      >
                        <IconDots size={16} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      {mayKeep && (
                        <Menu.Item
                          color="warn"
                          leftSection={<IconCash size={16} />}
                          onClick={() => onSettle({ advance, mode: 'forfeit' })}
                        >
                          {t('Keep the money')}
                        </Menu.Item>
                      )}
                      {mayCancel && (
                        <Menu.Item
                          color="error"
                          leftSection={<IconX size={16} />}
                          onClick={() => onSettle({ advance, mode: 'reverse' })}
                        >
                          {t('Cancel this advance')}
                        </Menu.Item>
                      )}
                    </Menu.Dropdown>
                  </Menu>
                )}
              </Group>
            </Box>
          </FadeIn>
        );
      })}
    </Stack>
  );
};
