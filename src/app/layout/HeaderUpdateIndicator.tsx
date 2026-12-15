import { t } from '@/shared/i18n/t';
import {
  ActionIcon,
  Button,
  Group,
  Loader,
  RingProgress,
  Text,
  Tooltip,
  UnstyledButton,
  rem,
} from '@mantine/core';
import { IconCircleCheck, IconDownload, IconSparkles } from '@tabler/icons-react';

import { useAppUpdate } from '@/app/update/AppUpdateContext';
import { shouldOfferUpdate } from '@/app/pwa/updatePolicy';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAppSelector } from '@/store/hooks';
import { selectCartItemsCount } from '@/store/slices/cartSlice';

/**
 * Shows a new version in the header, on the web and in the desktop app: "New version" (desktop,
 * not downloaded yet), the download's progress, then "Update ready". It never interrupts; a
 * click opens the update window (`UpdateSpotlight`), which also keeps the restart until the cart
 * is empty.
 */
export const HeaderUpdateIndicator = () => {
  const { update, spotlight } = useAppUpdate();
  const isMobile = useIsMobile();
  const cartItemsCount = useAppSelector(selectCartItemsCount);
  // Restarting clears an unfinished sale, so the button stays visible but off until the cart is empty.
  const canUpdate = shouldOfferUpdate(true, cartItemsCount);

  if (update.phase === 'idle') return null;

  if (update.phase === 'available') {
    return (
      <Tooltip label={t('A new version is here')}>
        <Group
          gap={8}
          wrap="nowrap"
          className="update-pill update-pill-ready"
          data-log-id="update.available"
        >
          {isMobile ? (
            <ActionIcon
              variant="filled"
              color="brand"
              size={44}
              aria-label={t("See what's new")}
              onClick={spotlight.open}
            >
              <IconSparkles size={20} />
            </ActionIcon>
          ) : (
            <>
              <IconSparkles size={16} color="var(--mantine-color-brand-light-color)" />
              <Text size="xs" fw={600} style={{ whiteSpace: 'nowrap' }}>
                {t('New version')}
              </Text>
              <Button size="compact-sm" variant="filled" color="brand" onClick={spotlight.open}>
                {t("See what's new")}
              </Button>
            </>
          )}
        </Group>
      </Tooltip>
    );
  }

  if (update.phase === 'downloading') {
    const { percent } = update;
    const label = t('Downloading the update…');
    return (
      <>
        <Tooltip label={label}>
          <UnstyledButton
            className="update-pill"
            aria-label={label}
            onClick={spotlight.open}
            data-log-id="update.downloading"
            style={
              isMobile
                ? { minWidth: rem(44), minHeight: rem(44), display: 'grid', placeItems: 'center' }
                : undefined
            }
          >
            <Group gap={8} wrap="nowrap" role="status">
              {isMobile ? (
                <RingProgress
                  size={28}
                  thickness={3}
                  sections={[{ value: percent ?? 12, color: 'brand' }]}
                  className={percent === null ? 'update-ring-indeterminate' : undefined}
                />
              ) : (
                <>
                  <Loader size={14} />
                  <Text
                    size="xs"
                    fw={600}
                    style={{
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: rem(6),
                    }}
                  >
                    <span>{label}</span>
                    <span
                      className="update-pill-percent"
                      style={{ visibility: percent === null ? 'hidden' : 'visible' }}
                      aria-hidden={percent === null ? true : undefined}
                    >
                      {percent === null ? '' : `${percent}%`}
                    </span>
                  </Text>
                </>
              )}
            </Group>
          </UnstyledButton>
        </Tooltip>
        <div className="update-progress-track" aria-hidden="true">
          <div
            className={
              percent === null
                ? 'update-progress-bar update-progress-indeterminate'
                : 'update-progress-bar'
            }
            style={percent === null ? undefined : { transform: `scaleX(${percent / 100})` }}
          />
        </div>
      </>
    );
  }

  return (
    <Tooltip
      label={
        canUpdate
          ? t('A newer version of the POS is ready.')
          : t('Finish the current sale first. Restarting clears a sale that is not finished.')
      }
    >
      <Group
        gap={8}
        wrap="nowrap"
        className="update-pill update-pill-ready"
        data-log-id="update.ready"
      >
        {isMobile ? (
          <ActionIcon
            variant="filled"
            color="brand"
            size={44}
            aria-label={t('Update now')}
            disabled={!canUpdate}
            onClick={spotlight.open}
          >
            <IconDownload size={20} />
          </ActionIcon>
        ) : (
          <>
            <IconCircleCheck size={16} color="var(--mantine-color-brand-light-color)" />
            <Text size="xs" fw={600} style={{ whiteSpace: 'nowrap' }}>
              {t('Update ready')}
            </Text>
            <Button
              size="compact-sm"
              variant="filled"
              color="brand"
              leftSection={<IconDownload size={14} />}
              disabled={!canUpdate}
              onClick={spotlight.open}
            >
              {t('Update now')}
            </Button>
          </>
        )}
      </Group>
    </Tooltip>
  );
};
