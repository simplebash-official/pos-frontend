import { useEffect, useState } from 'react';
import { Button, Group, Progress, ScrollArea, Stack, Text } from '@mantine/core';
import { IconSparkles } from '@tabler/icons-react';
import { shouldOfferUpdate, updateSteps } from '@/app/pwa/updatePolicy';
import { SpotlightModal, SpotlightNextButton } from '@/shared/components/spotlight';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { isTauri } from '@/shared/lib/runtime';
import { useAppSelector } from '@/store/hooks';
import { selectCartItemsCount } from '@/store/slices/cartSlice';
import { useAppUpdate, type AppUpdate } from './AppUpdateContext';
import { DownloadScene, NewVersionScene, ReadyScene } from './UpdateScenes';

type ShownUpdate = Exclude<AppUpdate, { phase: 'idle' }>;

/**
 * The update window: new version → downloading → ready → restart. It opens only from a click
 * (the header or Settings → About) and follows the update while it is open. Restart waits until
 * the cart is empty, because a sale that is not finished is not kept.
 */
export const UpdateSpotlight = () => {
  const { update, spotlight } = useAppUpdate();
  const cartItemsCount = useAppSelector(selectCartItemsCount);
  const isMobile = useIsMobile();
  const [restarting, setRestarting] = useState(false);
  // The last real update, so the window keeps its content while it leaves.
  const [shown, setShown] = useState<ShownUpdate | null>(update.phase === 'idle' ? null : update);
  if (update.phase !== 'idle' && update !== shown) setShown(update);

  // A failed check or download drops back to idle: there is nothing left to show.
  const { opened, close } = spotlight;
  useEffect(() => {
    if (update.phase === 'idle' && opened) close();
  }, [update.phase, opened, close]);

  if (shown === null) return null;

  const buttonHeight = isMobile ? 44 : undefined;
  const later = (
    <Button
      variant="default"
      size="md"
      h={buttonHeight}
      onClick={close}
      data-log-id="update.spotlight.later"
    >
      {t('Later')}
    </Button>
  );

  const restart = async (run: () => Promise<void>) => {
    setRestarting(true);
    await run();
    // Still here: the restart did not happen (its error was already shown).
    setRestarting(false);
  };

  const screen = (() => {
    switch (shown.phase) {
      case 'available':
        return {
          stage: <NewVersionScene version={shown.version} />,
          eyebrow: (
            <>
              <IconSparkles size={13} />
              {t('New version')}
            </>
          ),
          title: t('A new version is here'),
          description: t(
            'Download it now and keep working while it downloads. Your sales and settings are not touched.'
          ),
          body:
            shown.notes === '' ? undefined : (
              <Stack gap={6} w="100%">
                <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                  {t("What's new")}
                </Text>
                <ScrollArea.Autosize mah={160} type="auto" className="spotlight-card">
                  <Text size="sm" p="sm" style={{ whiteSpace: 'pre-wrap' }}>
                    {shown.notes}
                  </Text>
                </ScrollArea.Autosize>
              </Stack>
            ),
          actions: (
            <Group justify="space-between" wrap="nowrap" gap="sm">
              {later}
              <SpotlightNextButton
                h={buttonHeight}
                onClick={shown.download}
                data-log-id="update.spotlight.download"
              >
                {t('Download')}
              </SpotlightNextButton>
            </Group>
          ),
        };
      case 'downloading':
        return {
          stage: <DownloadScene percent={shown.percent} />,
          eyebrow: shown.version === null ? undefined : `${t('Version')} ${shown.version}`,
          title: t('Downloading the update…'),
          description: t('You can keep working. The button at the top shows when it is ready.'),
          body: (
            <Progress
              w="100%"
              size="md"
              value={shown.percent ?? 100}
              animated={shown.percent === null}
              striped={shown.percent === null}
              aria-label={t('Downloading the update…')}
            />
          ),
          actions: (
            <Group justify="flex-end">
              <Button
                variant="default"
                size="md"
                h={buttonHeight}
                onClick={close}
                data-log-id="update.spotlight.keep-working"
              >
                {t('Keep working')}
              </Button>
            </Group>
          ),
        };
      case 'ready': {
        const canRestart = shouldOfferUpdate(true, cartItemsCount);
        const run = shown.restart;
        return {
          stage: <ReadyScene version={shown.version} />,
          // The picture already shows the version.
          eyebrow: undefined,
          title: t('Ready to update'),
          description: canRestart
            ? t('Restart now to start using the new version. It takes a few seconds.')
            : t('Finish the current sale first. Restarting clears a sale that is not finished.'),
          body: undefined,
          actions: (
            <Group justify="space-between" wrap="nowrap" gap="sm">
              {later}
              <SpotlightNextButton
                h={buttonHeight}
                disabled={!canRestart}
                loading={restarting}
                onClick={() => void restart(run)}
                data-log-id="update.spotlight.restart"
              >
                {t('Restart now')}
              </SpotlightNextButton>
            </Group>
          ),
        };
      }
    }
  })();

  return (
    <SpotlightModal
      opened={opened && update.phase !== 'idle'}
      onClose={close}
      layout="stacked"
      steps={updateSteps(shown.phase, isTauri())}
      stage={screen.stage}
      eyebrow={screen.eyebrow}
      title={screen.title}
      description={screen.description}
      actions={screen.actions}
    >
      {screen.body}
    </SpotlightModal>
  );
};
