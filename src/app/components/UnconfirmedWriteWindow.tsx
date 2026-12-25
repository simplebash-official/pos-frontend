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
  }
};

/**
 * Asks the person what to do when a sale, payment, drawer entry or return got no answer: check
 * again (safe, it can never be saved twice) or stop and look for it themselves. Mounted once.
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
