import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import {
  checkAgain,
  closeWriteDesk,
  getUnconfirmedWrite,
  openWriteDesk,
  stopChecking,
  subscribeUnconfirmedWrite,
  type UnconfirmedWrite,
  type WriteKind,
} from '@/api/confirmedWrite';
import { toCompletedSale } from '@/features/billing/api/invoicesApi';
import { isSameBill } from '@/features/billing/lib/sameBill';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { completeSaleSuccess, selectActiveCartItems } from '@/store/slices/cartSlice';

/** Above every window a payment can be made from (the highest is 400), below its own question. */
const WINDOW_LAYER = 450;
const QUESTION_LAYER = 460;

const words = (
  kind: WriteKind
): { title: string; saved: string; refused: string; look: string } => {
  switch (kind) {
    case 'sale':
      return {
        title: t('We could not confirm this sale'),
        saved: t('The sale was saved'),
        refused: t('The sale was not saved'),
        look: t('Look for this sale on the Invoices page before you bill it again.'),
      };
    case 'payment':
      return {
        title: t('We could not confirm this payment'),
        saved: t('The payment was saved'),
        refused: t('The payment was not saved'),
        look: t('Look at the payments on the invoice before you enter it again.'),
      };
    case 'cash_movement':
    case 'cash_reversal':
      return {
        title: t('We could not confirm this cash entry'),
        saved: t('The cash entry was saved'),
        refused: t('The cash entry was not saved'),
        look: t('Look at the cash entries of this shift before you enter it again.'),
      };
    case 'credit_note':
      return {
        title: t('We could not confirm this return'),
        saved: t('The return was saved'),
        refused: t('The return was not saved'),
        look: t('Look at the returns on the invoice before you enter it again.'),
      };
    case 'expense':
      return {
        title: t('We could not confirm this expense'),
        saved: t('The expense was saved'),
        refused: t('The expense was not saved'),
        look: t('Look on the Expenses page before you enter it again.'),
      };
    case 'expense_payment':
      return {
        title: t('We could not confirm this bill payment'),
        saved: t('The bill payment was saved'),
        refused: t('The bill payment was not saved'),
        look: t('Look at the payments on the bill before you enter it again.'),
      };
    case 'supplier_payment':
      return {
        title: t('We could not confirm this supplier payment'),
        saved: t('The supplier payment was saved'),
        refused: t('The supplier payment was not saved'),
        look: t('Look on the Expenses page and at the supplier’s bills before you pay again.'),
      };
    case 'income':
      return {
        title: t('We could not confirm this income'),
        saved: t('The income was saved'),
        refused: t('The income was not saved'),
        look: t('Look on the Income page before you enter it again.'),
      };
    case 'advance_received':
      return {
        title: t('We could not confirm this advance'),
        saved: t('The advance was saved'),
        refused: t('The advance was not saved'),
        look: t('Look at this customer’s advances before you take it again.'),
      };
    case 'advance_change':
      return {
        title: t('We could not confirm this change to the advance'),
        saved: t('The change to the advance was saved'),
        refused: t('The change to the advance was not saved'),
        look: t('Look at the history of the advance before you do it again.'),
      };
    case 'job_advance':
      return {
        title: t('We could not confirm this new job'),
        saved: t('The job was saved'),
        refused: t('The job was not saved'),
        look: t('Look for this job on the Jobs page before you save it again.'),
      };
    case 'stock_receipt':
      return {
        title: t('We could not confirm this stock bill'),
        saved: t('The stock bill was saved'),
        refused: t('The stock bill was not saved'),
        look: t('Look at the supplier’s bills before you enter it again.'),
      };
    case 'supplier_credit':
      return {
        title: t('We could not confirm this supplier credit'),
        saved: t('The supplier credit was saved'),
        refused: t('The supplier credit was not saved'),
        look: t('Look at the supplier’s bills before you enter it again.'),
      };
    case 'staff_recovery':
      return {
        title: t('We could not confirm this recovery'),
        saved: t('The recovery was saved'),
        refused: t('The recovery was not saved'),
        look: t('Look at the advance history of this staff member before you enter it again.'),
      };
    case 'stock_adjustment':
      return {
        title: t('We could not confirm this stock change'),
        saved: t('The stock change was saved'),
        refused: t('The stock change was not saved'),
        look: t('Look at the stock of this item before you change it again.'),
      };
    case 'new_item':
      return {
        title: t('We could not confirm this new item'),
        saved: t('The item was saved'),
        refused: t('The item was not saved'),
        look: t('Look for this item in Inventory before you add it again.'),
      };
    case 'stock_import':
      return {
        title: t('We could not confirm this import'),
        saved: t('The import was saved'),
        refused: t('The import was not saved'),
        look: t('Look at your items and their stock before you import again.'),
      };
  }
};

// Every open window closes on Escape, so the form behind this one would close and unlock while its
// save is unanswered. Added when this file loads, ahead of the listener of any window opened later.
window.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Escape' && getUnconfirmedWrite() !== null) event.stopImmediatePropagation();
  },
  true
);

/**
 * Asks the person what to do when a money or stock entry got no answer: check again (safe, it can
 * never be saved twice) or stop and look for it themselves. Mounted once.
 */
export const UnconfirmedWriteWindow = () => {
  const userId = useAppSelector(selectAuthUser)?.id;
  const write = useSyncExternalStore(subscribeUnconfirmedWrite, getUnconfirmedWrite);

  useEffect(() => {
    if (userId === undefined) closeWriteDesk();
    else openWriteDesk(userId);
  }, [userId]);

  return write === null ? null : <Question key={write.startedAt} write={write} />;
};

const Question = ({ write }: { write: UnconfirmedWrite }) => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const cartItems = useAppSelector(selectActiveCartItems);
  const [stillNoAnswer, setStillNoAnswer] = useState(false);
  const [confirmingStop, setConfirmingStop] = useState(false);
  const { title, look } = words(write.kind);

  const check = async () => {
    setStillNoAnswer(false);
    const result = await checkAgain();
    if (result === null) return;
    if (result.outcome === 'unconfirmed') {
      setStillNoAnswer(true);
      return;
    }
    // A screen that is still waiting shows its own answer.
    if (!result.restored) return;
    if (result.outcome === 'refused') {
      notify.error({ title: words(result.kind).refused, message: result.error.message });
      return;
    }
    void queryClient.invalidateQueries();
    if (result.kind !== 'sale') {
      notify.success({ message: words(result.kind).saved });
      return;
    }
    const sale = toCompletedSale(result.reply);
    // After a reload the counter may hold this very bill, or already the next customer's.
    if (isSameBill(cartItems, sale.invoice.items)) dispatch(completeSaleSuccess(sale));
    notify.success({ title: words('sale').saved, message: sale.invoice.invoiceNumber });
  };

  const stop = () => {
    stopChecking(t('This may already have been saved. Look for it before you enter it again.'));
    void queryClient.invalidateQueries();
  };

  // Takes the keys of the screen behind it, so F2 or Enter there cannot act meanwhile.
  useAppShortcuts([
    {
      key: ['Enter', 'F2', 'Mod+Enter', 'Ctrl+Enter'],
      ignoreInput: true,
      handler: () => {
        if (write.canCheck && !write.checking && !confirmingStop) void check();
      },
    },
  ]);

  return (
    <>
      <Modal
        opened
        onClose={() => undefined}
        withCloseButton={false}
        closeOnEscape={false}
        closeOnClickOutside={false}
        centered
        size="sm"
        zIndex={WINDOW_LAYER}
        title={
          <Text fw={700} size="lg">
            {title}
          </Text>
        }
      >
        <Stack gap="sm">
          <Text size="sm">
            {write.canCheck
              ? t(
                  'The connection was lost before the answer came back, so it may already be saved. Check again to find out. It will not be saved twice.'
                )
              : t(
                  'The connection was lost before the answer came back, so it may already be saved.'
                )}
          </Text>
          {!write.canCheck && <Text size="sm">{look}</Text>}
          {stillNoAnswer && (
            <Alert color="warn">
              {t('Still no answer. Check the internet connection, then try again.')}
            </Alert>
          )}
          <Group justify="flex-end" gap="sm" mt="md">
            {write.canCheck ? (
              <>
                <Button
                  variant="default"
                  h={44}
                  disabled={write.checking}
                  onClick={() => setConfirmingStop(true)}
                >
                  {t('Stop checking')}
                </Button>
                <Button h={44} loading={write.checking} onClick={() => void check()} data-autofocus>
                  {t('Check again')}
                </Button>
              </>
            ) : (
              <Button h={44} onClick={stop} data-autofocus>
                {t('I have checked')}
              </Button>
            )}
          </Group>
        </Stack>
      </Modal>
      <ConfirmDialog
        opened={confirmingStop}
        onClose={() => setConfirmingStop(false)}
        onConfirm={stop}
        title={t('Stop checking?')}
        confirmLabel={t('Yes, I will look myself')}
        cancelLabel={t('Go back')}
        confirmColor="warn"
        zIndex={QUESTION_LAYER}
      >
        {t('It may already be saved.')} {look}
      </ConfirmDialog>
    </>
  );
};
