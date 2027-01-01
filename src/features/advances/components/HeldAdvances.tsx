import { useEffect, useState } from 'react';
import { Text } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import type { Advance } from '../types';
import { AdvanceList } from './AdvanceList';
import { AdvanceReceiptModal } from './AdvanceReceiptModal';
import { SettleAdvanceModal, type SettleAdvanceTarget } from './SettleAdvanceModal';

export interface HeldAdvancesProps {
  /** The advances that still hold money. */
  held: readonly Advance[];
  /** Told when a window or menu of this list opens or closes, so the window around ignores Escape. */
  onNestedWindowChange: (open: boolean) => void;
}

/** The money a job still holds, each payment with its "Actions" (pay it back, keep it). */
export const HeldAdvances = ({ held, onNestedWindowChange }: HeldAdvancesProps) => {
  const [settling, setSettling] = useState<SettleAdvanceTarget | null>(null);
  const [receipt, setReceipt] = useState<Advance | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const nested = settling !== null || receipt !== null || menuOpen;
  useEffect(() => {
    onNestedWindowChange(nested);
    return () => onNestedWindowChange(false);
  }, [nested, onNestedWindowChange]);

  return (
    <>
      {held.length > 0 && (
        <div className="drawer-box">
          <AdvanceList
            advances={held}
            terms={[]}
            startOpen
            onReceipt={setReceipt}
            onSettle={setSettling}
            onMenuChange={setMenuOpen}
          />
        </div>
      )}
      {held.length > 0 && (
        <Text size="xs" c="dimmed">
          {t('Money you leave held stays with the customer and can pay a later bill.')}
        </Text>
      )}
      {receipt !== null && (
        <AdvanceReceiptModal advance={receipt} onClose={() => setReceipt(null)} />
      )}
      <SettleAdvanceModal target={settling} onClose={() => setSettling(null)} />
    </>
  );
};
