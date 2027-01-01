import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Update } from '@tauri-apps/plugin-updater';
import { cloudPing } from '@/features/account';
import { downloadPercent } from '@/features/settings/lib/updateView';
import {
  CHECK_TIMEOUT_MS,
  DESKTOP_CHECK_INTERVAL_MS,
  DESKTOP_FIRST_CHECK_MS,
} from '@/app/pwa/updatePolicy';
import { t } from '@/shared/i18n/t';
import { logger } from '@/shared/logging';
import { notify } from '@/shared/notify';
import { cancelRestartFade, fadeOutForRestart } from './restartFade';

export type DesktopUpdateState =
  | { kind: 'idle' }
  | { kind: 'available'; version: string; notes: string }
  | { kind: 'downloading'; version: string; percent: number | null }
  | { kind: 'ready'; version: string };

const availableFrom = (update: Update): DesktopUpdateState => ({
  kind: 'available',
  version: update.version,
  notes: update.body ?? '',
});

/**
 * The desktop app's updates: look on GitHub (by itself after start and every few hours, or when
 * asked), download the installer when asked, then swap the app and relaunch. A newer version takes
 * the place of one that is not installed yet, so one restart is always enough. Local data (sales,
 * settings) lives outside the app and is untouched.
 */
export const useDesktopUpdater = () => {
  const [state, setState] = useState<DesktopUpdateState>({ kind: 'idle' });
  const [checking, setChecking] = useState(false);
  const [lastResult, setLastResult] = useState<'uptodate' | null>(null);
  /** The newest version found. */
  const updateRef = useRef<Update | null>(null);
  /** The same update once its file is here: the only one that can be installed. */
  const downloadedRef = useRef<Update | null>(null);
  /** A download or a restart is using the update, so a check must not replace it. */
  const busyRef = useRef(false);

  /** Holds what GitHub answered; an update that is still the newest keeps its downloaded file. */
  const adopt = useCallback(async (found: Update | null) => {
    const held = updateRef.current;
    if (found !== null && held !== null && found.version === held.version) {
      await found.close();
      return;
    }
    updateRef.current = found;
    downloadedRef.current = null;
    setState(found === null ? { kind: 'idle' } : availableFrom(found));
    await held?.close(); // frees the downloaded file
  }, []);

  /** `manual`: someone pressed the button, so a failure is shown; a background check stays quiet. */
  const check = useCallback(
    async (manual: boolean) => {
      setChecking(true);
      setLastResult(null);
      logger.info('updater', 'check.start', { manual });
      try {
        const { check: runCheck } = await import('@tauri-apps/plugin-updater');
        const update = await runCheck();
        void cloudPing(); // opt-out usage ping; silent on any failure
        if (busyRef.current) {
          await update?.close();
          return;
        }
        if (!update) {
          logger.info('updater', 'check.up_to_date', undefined, 'No update available');
          setLastResult('uptodate');
          await adopt(null);
          return;
        }
        logger.info(
          'updater',
          'check.available',
          { version: update.version, currentVersion: update.currentVersion, notes: update.body },
          `Update ${update.version} available`
        );
        await adopt(update);
      } catch (err) {
        logger.error('updater', 'check.error', err, { manual });
        if (manual) {
          notify.error({
            title: t('Could not check for updates'),
            message: t('Please check your internet connection and try again.'),
          });
        }
      } finally {
        setChecking(false);
      }
    },
    [adopt]
  );

  // Also while an update is waiting, because a newer one may be published before the restart. Not
  // while offline (the request would just fail).
  const checkInBackground = useEffectEvent(() => {
    if (state.kind !== 'downloading' && !checking && navigator.onLine) void check(false);
  });
  useEffect(() => {
    const first = setTimeout(checkInBackground, DESKTOP_FIRST_CHECK_MS);
    const every = setInterval(checkInBackground, DESKTOP_CHECK_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, []);

  const download = useCallback(async () => {
    const update = updateRef.current;
    if (!update) return;
    busyRef.current = true;
    const version = update.version;
    let downloaded = 0;
    let total = 0;
    let lastLoggedDecile = -1;
    setState({ kind: 'downloading', version, percent: null });
    logger.info('updater', 'download.start', { version });
    try {
      await update.download((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0;
          logger.info('updater', 'download.started', { version, contentLength: total });
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          const percent = downloadPercent(downloaded, total);
          const decile = percent === null ? -1 : Math.floor(percent / 10);
          if (decile > lastLoggedDecile) {
            lastLoggedDecile = decile;
            logger.info('updater', 'download.progress', { version, percent, downloaded, total });
          }
          setState({ kind: 'downloading', version, percent });
        }
      });
      logger.info(
        'updater',
        'download.finished',
        { version, downloaded },
        `Update ${version} downloaded`
      );
      downloadedRef.current = update;
      setState({ kind: 'ready', version });
    } catch (err) {
      logger.error('updater', 'download.error', err, { version, downloaded, total });
      notify.error({
        title: t('The update could not be installed'),
        message: t('Nothing on this computer was changed. Please try again later.'),
      });
      setState(availableFrom(update));
    } finally {
      busyRef.current = false;
    }
  }, []);

  /** Installs the downloaded update and relaunches, unless a newer one is found: that is offered. */
  const restart = useCallback(async () => {
    const update = downloadedRef.current;
    if (!update) return;
    busyRef.current = true;
    const version = update.version;
    try {
      const { check: runCheck } = await import('@tauri-apps/plugin-updater');
      await adopt(await runCheck({ timeout: CHECK_TIMEOUT_MS }));
    } catch (err) {
      // No answer from GitHub: the downloaded version is complete and can be installed.
      logger.error('updater', 'restart.check_error', err, { version });
    }
    if (downloadedRef.current !== update) {
      logger.info('updater', 'restart.replaced', { version }, `Update ${version} was replaced`);
      busyRef.current = false;
      return;
    }
    logger.info('updater', 'install.start', { version }, `Installing update ${version}`);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('prepare_for_update').catch((err: unknown) => {
        logger.error('updater', 'prepare_for_update.error', err, { version });
      });
      await logger.flush();

      await update.install();
      logger.info('updater', 'install.done', { version });

      logger.info('updater', 'relaunch', { version }, 'Restarting to finish the update');
      await logger.flush();

      const { relaunch } = await import('@tauri-apps/plugin-process');
      await fadeOutForRestart();
      await relaunch();
    } catch (err) {
      logger.error('updater', 'install.error', err, { version });
      cancelRestartFade();
      downloadedRef.current = null;
      notify.error({
        title: t('The update could not be installed'),
        message: t('Nothing on this computer was changed. Please try again later.'),
      });
      setState(availableFrom(update));
    } finally {
      busyRef.current = false;
    }
  }, [adopt]);

  return { state, checking, lastResult, check, download, restart };
};
