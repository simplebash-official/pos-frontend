import { Group, Text } from '@mantine/core';
import { IconArrowBackUp, IconCash, IconReceipt, IconWallet, IconX } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { IconAction } from '@/shared/components/drawer/IconAction';
import { IconTile } from '@/shared/components/drawer/DrawerHero';
import { ListRow } from '@/shared/components/drawer/ListRow';
import { formatMoney } from '@/shared/calculations/currency';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { formatDateTime } from '@/shared/lib/date';
import { t } from '@/shared/i18n/t';
import { methodLabel, statusLook } from '../lib/advanceView';
import type { Advance } from '../types';
import type { SettleAdvanceTarget } from './SettleAdvanceModal';

export interface AdvanceListProps {
  advances: readonly Advance[];
  onReceipt: (advance: Advance) => void;
  onSettle: (target: SettleAdvanceTarget) => void;
}

/** An advance nothing has happened to yet, so it can still be cancelled as a mistake. */
const untouched = (advance: Advance): boolean =>
  advance.appliedCents === 0 &&
  advance.refundedCents === 0 &&
  advance.forfeitedCents === 0 &&
  advance.reversedCents === 0;

/** Advances newest first, each with when it was paid, how, who took it and what is left. */
export const AdvanceList = ({ advances, onReceipt, onSettle }: AdvanceListProps) => {
  const mayRefund = useHasPermission(PERMISSIONS.ADVANCES_REFUND);
  const mayForfeit = useHasPermission(PERMISSIONS.ADVANCES_FORFEIT);

  return (
    <div>
      {advances.map((advance, index) => {
        const look = statusLook(advance.status);
        const holds = advance.remainingCents > 0;
        return (
          <ListRow
            key={advance.key}
            index={index}
            first={index === 0}
            icon={
              <IconTile color={look.color} size={32}>
                <IconWallet size={16} />
              </IconTile>
            }
            title={`${advance.advanceNumber} · ${formatMoney(advance.amountCents)}`}
            meta={
              <>
                <div>
                  {formatDateTime(advance.receivedAt)} · {methodLabel(advance.paymentMethod)} ·{' '}
                  {advance.receivedByNameSnapshot}
                </div>
                <div>
                  {advance.appliedCents > 0 && (
                    <>
                      {t('Used')} {formatMoney(advance.appliedCents)} ·{' '}
                    </>
                  )}
                  {t('Held')} {formatMoney(Math.max(0, advance.remainingCents))}
                </div>
                <Group gap={6} wrap="wrap" mt={6}>
                  <IconAction
                    kind="neutral"
                    label={t('Print receipt')}
                    icon={<IconReceipt size={16} />}
                    onClick={() => onReceipt(advance)}
                  />
                  {holds && mayRefund && (
                    <IconAction
                      kind="edit"
                      label={t('Pay the money back')}
                      icon={<IconArrowBackUp size={16} />}
                      onClick={() => onSettle({ advance, mode: 'refund' })}
                    />
                  )}
                  {holds && mayForfeit && (
                    <IconAction
                      kind="danger"
                      label={t('Keep the money')}
                      icon={<IconCash size={16} />}
                      onClick={() => onSettle({ advance, mode: 'forfeit' })}
                    />
                  )}
                  {holds && mayRefund && untouched(advance) && (
                    <IconAction
                      kind="danger"
                      label={t('Cancel this advance')}
                      icon={<IconX size={16} />}
                      onClick={() => onSettle({ advance, mode: 'reverse' })}
                    />
                  )}
                </Group>
              </>
            }
            trailing={
              <Text size="xs" fw={600} c={look.color}>
                {look.label}
              </Text>
            }
          />
        );
      })}
    </div>
  );
};
