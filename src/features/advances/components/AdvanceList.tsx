import { useId, useState, type ReactNode } from 'react';
import { Button, Menu, Stack, Text, UnstyledButton } from '@mantine/core';
import {
  IconArrowBackUp,
  IconCash,
  IconChevronDown,
  IconReceipt,
  IconX,
} from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { formatMoney } from '@/shared/calculations/currency';
import { InfoRow } from '@/shared/components/drawer';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatDate, formatTime } from '@/shared/lib/date';
import { colorVar } from '@/styles/colors';
import type { SearchTerm } from '@/shared/lib/search';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import { isHeld, methodLabel, spentParts, statusLook } from '../lib/advanceView';
import type { Advance } from '../types';
import type { SettleAdvanceTarget } from './SettleAdvanceModal';

export interface AdvanceListProps {
  /** Newest first, as the server sends them. */
  advances: readonly Advance[];
  /** Words to mark in the rows; empty for none. */
  terms: readonly SearchTerm[];
  /** Whether the lines show their details and actions without being tapped first. */
  startOpen: boolean;
  onReceipt: (advance: Advance) => void;
  onSettle: (target: SettleAdvanceTarget) => void;
  /** Told when an "Actions" menu opens or closes, so a window around it ignores Escape. */
  onMenuChange: (open: boolean) => void;
}

/** An advance nothing has happened to yet, so it can still be cancelled as a mistake. */
const untouched = (advance: Advance): boolean =>
  advance.appliedCents === 0 &&
  advance.refundedCents === 0 &&
  advance.forfeitedCents === 0 &&
  advance.reversedCents === 0;

/** One choice of the "Actions" menu: what it does, with a line that explains it. */
const ActionItem = ({
  icon,
  label,
  hint,
  color,
  onClick,
  logId,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  /** Left out for a choice that changes nothing. */
  color?: 'brand' | 'warn' | 'error';
  onClick: () => void;
  logId: string;
}) => {
  // The shade that is easy to read on a card in both themes.
  const readable = color === undefined ? undefined : colorVar(color, 'light-color');
  return (
    <Menu.Item
      color={color}
      leftSection={
        <Text span inherit c={readable} display="inline-flex">
          {icon}
        </Text>
      }
      onClick={onClick}
      data-log-id={logId}
    >
      <Text size="sm" fw={700} c={readable}>
        {label}
      </Text>
      <Text size="xs" c="dimmed">
        {hint}
      </Text>
    </Menu.Item>
  );
};

type AdvanceLineProps = Omit<AdvanceListProps, 'advances'> & { advance: Advance };

/** One advance: when, how and how much; opened, who took it, what became of it and what can be done. */
const AdvanceLine = ({
  advance,
  terms,
  startOpen,
  onReceipt,
  onSettle,
  onMenuChange,
}: AdvanceLineProps) => {
  const isMobile = useIsMobile();
  const mayRefund = useHasPermission(PERMISSIONS.ADVANCES_REFUND);
  const mayForfeit = useHasPermission(PERMISSIONS.ADVANCES_FORFEIT);
  const [open, setOpen] = useState(startOpen);
  const detailsId = useId();
  const look = statusLook(advance.status);
  const holds = isHeld(advance);
  const mayPayBack = holds && mayRefund;
  const mayKeep = holds && mayForfeit;
  const mayCancel = mayPayBack && untouched(advance);
  /** Where the money went, once any of it was used, paid back or kept. */
  const parts =
    advance.remainingCents === advance.amountCents
      ? []
      : [
          ...spentParts([advance]),
          { label: t('Held'), cents: Math.max(0, advance.remainingCents) },
        ];

  return (
    <div className="advance-line">
      <UnstyledButton
        className="drawer-box-row drawer-box-button"
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        onClick={() => setOpen(!open)}
        data-log-id="advances.toggle-line"
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm">
            <SearchHighlight
              text={`${formatDate(advance.receivedAt)}, ${methodLabel(advance.paymentMethod)}`}
              terms={terms}
            />
          </Text>
          {advance.status !== 'held' && (
            <Text size="xs" fw={700} c={look.color}>
              <SearchHighlight text={look.label} terms={terms} />
            </Text>
          )}
        </div>
        <Text
          size="sm"
          fw={700}
          c={holds ? 'ok' : 'dimmed'}
          style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
        >
          <SearchHighlight text={formatMoney(advance.amountCents)} terms={terms} />
        </Text>
        <IconChevronDown size={16} className="advance-row-arrow" />
      </UnstyledButton>

      {open && (
        <div id={detailsId}>
          <FadeIn className="advance-row-details">
            <Stack gap={4}>
              <InfoRow label={t('Time')}>{formatTime(advance.receivedAt)}</InfoRow>
              <InfoRow label={t('Advance no.')}>
                <SearchHighlight text={advance.advanceNumber} terms={terms} />
              </InfoRow>
              <InfoRow label={t('Recorded by')}>
                <SearchHighlight text={advance.receivedByNameSnapshot} terms={terms} />
              </InfoRow>
              {parts.map((part) => (
                <InfoRow key={part.label} label={part.label}>
                  <SearchHighlight text={formatMoney(part.cents)} terms={terms} />
                </InfoRow>
              ))}
            </Stack>
            <Menu width="target" shadow="md" withinPortal onChange={onMenuChange}>
              <Menu.Target>
                <Button
                  className="advance-actions"
                  variant="default"
                  fullWidth
                  h={isMobile ? 44 : 36}
                  mt="xs"
                  rightSection={<IconChevronDown size={16} />}
                  data-log-id="advances.open-actions"
                >
                  {t('Actions')}
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <ActionItem
                  icon={<IconReceipt size={18} />}
                  label={t('Receipt')}
                  hint={t('See or print the receipt')}
                  onClick={() => onReceipt(advance)}
                  logId="advances.open-receipt"
                />
                {mayPayBack && (
                  <ActionItem
                    color="brand"
                    icon={<IconArrowBackUp size={18} />}
                    label={t('Pay back')}
                    hint={t('Return the money to the customer')}
                    onClick={() => onSettle({ advance, mode: 'refund' })}
                    logId="advances.open-refund"
                  />
                )}
                {(mayKeep || mayCancel) && <Menu.Divider />}
                {mayKeep && (
                  <ActionItem
                    color="warn"
                    icon={<IconCash size={18} />}
                    label={t('Keep the money')}
                    hint={t('The customer does not get it back')}
                    onClick={() => onSettle({ advance, mode: 'forfeit' })}
                    logId="advances.open-forfeit"
                  />
                )}
                {mayCancel && (
                  <ActionItem
                    color="error"
                    icon={<IconX size={18} />}
                    label={t('Cancel this advance')}
                    hint={t('Use this if it was added by mistake')}
                    onClick={() => onSettle({ advance, mode: 'reverse' })}
                    logId="advances.open-reverse"
                  />
                )}
              </Menu.Dropdown>
            </Menu>
          </FadeIn>
        </div>
      )}
    </div>
  );
};

/**
 * Advances oldest first, as the rows of a `.drawer-box`. While something is being looked for every
 * line is open, so that a match in its details is seen.
 */
export const AdvanceList = ({ advances, terms, startOpen, ...actions }: AdvanceListProps) => {
  const searching = terms.length > 0;
  return [...advances]
    .reverse()
    .map((advance) => (
      <AdvanceLine
        key={`${advance.key}-${searching}`}
        advance={advance}
        terms={terms}
        startOpen={startOpen || searching}
        {...actions}
      />
    ));
};
