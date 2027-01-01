import { t } from '@/shared/i18n/t';
import { useState, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Box, Button, Center, Group, Paper, Stack, Text, rem } from '@mantine/core';
import { IconPlayerPause, IconPlayerPlay, IconTrash } from '@tabler/icons-react';
import { IconAction, RichDrawer } from '@/shared/components/drawer';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import type { HeldCart } from '@/store/slices/cartSlice';
import { useHeldCarts } from '../hooks/useCart';
import { useHeldCartTotals } from '../hooks/useCheckout';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatMoney } from '@/shared/lib/money';
import { MOVE_SPRING } from '@/shared/motion';
import { sumParkedCartsTotal } from '@/shared/calculations';

export interface HeldSalesDrawerProps {
  opened: boolean;
  onClose: () => void;
}

/** A sale held for over this many hours is flagged as stale. */
const STALE_AFTER_HOURS = 2;

export const HeldSalesDrawer = ({ opened, onClose }: HeldSalesDrawerProps) => {
  const { heldCarts, loadHeldCart, removeHeldCart } = useHeldCarts();
  const reduceMotion = useReducedMotion();
  const [nowMs, setNowMs] = useState(0);
  const [discarding, setDiscarding] = useState<HeldCart | null>(null);

  useEffect(() => {
    if (opened) {
      const timer = setTimeout(() => {
        setNowMs(Date.now());
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [opened]);

  const getAgeHours = (heldAt: string, currentNow: number) => {
    if (!currentNow) return 0;
    const elapsedMs = currentNow - new Date(heldAt).getTime();
    return elapsedMs / (1000 * 60 * 60);
  };

  const getAgeLabel = (heldAt: string, currentNow: number) => {
    if (!currentNow) return t('Just now');
    const elapsedMins = Math.floor((currentNow - new Date(heldAt).getTime()) / (1000 * 60));
    if (elapsedMins < 1) return t('Just now');
    if (elapsedMins < 60) return `${elapsedMins}${t('m ago')}`;
    const hours = Math.floor(elapsedMins / 60);
    return `${hours}${t('h')} ${elapsedMins % 60}${t('m ago')}`;
  };

  // What each parked cart comes to is the server's answer; a cart still waiting shows no figure.
  const totals = useHeldCartTotals(heldCarts);
  const answered = heldCarts.every((h) => totals.has(h.id));
  const parkedValueCents = sumParkedCartsTotal(heldCarts, totals);

  return (
    <>
      <RichDrawer
        data={heldCarts}
        opened={opened}
        onClose={onClose}
        closeOnEscape={discarding === null}
        back={null}
        width="narrow"
        slide
        title={{
          icon: <IconPlayerPause size={20} />,
          text: t('Parked / held sales'),
          subtitle: `${heldCarts.length} ${t('parked · Ctrl+H to park the active cart')}`,
        }}
      >
        {() => (
          <Stack gap="md">
            {heldCarts.length === 0 ? (
              <Center py="xl">
                <Text c="dimmed" size="sm" ta="center">
                  {t('No sales currently parked. Press')} <b>{t('Ctrl+H')}</b>{' '}
                  {t('to park the active cart.')}
                </Text>
              </Center>
            ) : (
              <>
                <Box
                  style={{
                    padding: 'var(--mantine-spacing-md)',
                    backgroundColor: 'var(--billing-total-bg)',
                    // The dark theme leaves the background clear, so the edge has to show.
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--mantine-radius-default)',
                  }}
                >
                  <Text size="xs" fw={700} c="var(--billing-total-label)" tt="uppercase" ta="right">
                    {t('parked value')}
                  </Text>
                  <Text
                    fw={800}
                    ta="right"
                    c="var(--billing-total-ink)"
                    style={{
                      fontSize: rem(30),
                      fontFamily: 'monospace',
                      lineHeight: 1.2,
                      minHeight: '1.2em',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {answered ? formatMoney(parkedValueCents) : ''}
                  </Text>
                </Box>

                <Paper p={0} bg="var(--bg-card)" shadow="xs" style={{ overflow: 'hidden' }}>
                  <AnimatePresence initial={false}>
                    {heldCarts.map((h, index) => {
                      const isStale = getAgeHours(h.heldAt, nowMs) >= STALE_AFTER_HOURS;

                      return (
                        <motion.div
                          key={h.id}
                          layout={!reduceMotion}
                          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
                          transition={reduceMotion ? { duration: 0 } : MOVE_SPRING}
                          style={{ borderTop: index === 0 ? undefined : '1px solid var(--border)' }}
                        >
                          <Stack gap="xs" p="sm">
                            <Box>
                              <Group justify="space-between" wrap="nowrap" gap="sm">
                                <Text size="sm" fw={700} lineClamp={1}>
                                  {h.label || h.customerName || 'Unlabeled Sale'}
                                </Text>
                                <Text size="sm" fw={800} style={{ flexShrink: 0 }}>
                                  {totals.has(h.id)
                                    ? formatBillAmount(totals.get(h.id)!.totalCents)
                                    : ''}
                                </Text>
                              </Group>
                              <Text size="xs" c="dimmed">
                                {h.items.length} {t('item(s)')} · {getAgeLabel(h.heldAt, nowMs)}
                                {isStale && (
                                  <Text span inherit fw={700} c="warn">
                                    {' '}
                                    · {t('Stale (>2h)')}
                                  </Text>
                                )}
                              </Text>
                            </Box>
                            <Group gap="xs" wrap="nowrap">
                              <Button
                                variant="light"
                                color="brand"
                                leftSection={<IconPlayerPlay size={14} />}
                                style={{ flex: 1 }}
                                onClick={() => {
                                  if (loadHeldCart(h.id)) onClose();
                                }}
                              >
                                {t('Restore to cart')}
                              </Button>
                              <IconAction
                                kind="danger"
                                label={t('Discard held sale')}
                                icon={<IconTrash size={16} />}
                                onClick={() => setDiscarding(h)}
                              />
                            </Group>
                          </Stack>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </Paper>
              </>
            )}
          </Stack>
        )}
      </RichDrawer>
      <ConfirmDialog
        opened={discarding !== null}
        onClose={() => setDiscarding(null)}
        onConfirm={() => {
          if (discarding) removeHeldCart(discarding.id);
          setDiscarding(null);
        }}
        title={t('Discard held sale')}
        confirmLabel={t('Yes, discard it')}
        cancelLabel={t('Keep it')}
        zIndex={400}
      >
        <Text size="sm">
          {discarding?.label}: {discarding?.items.length} {t('item(s)')}.{' '}
          {t('It cannot be brought back.')}
        </Text>
      </ConfirmDialog>
    </>
  );
};
