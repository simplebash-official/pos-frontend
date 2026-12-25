import { useEffect, useRef, useSyncExternalStore } from 'react';
import { connectivityMonitor } from '@/offline/connectivity/ConnectivityMonitor';
import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';

const LOST_NOTICE_ID = 'connection-lost';

const subscribe = (listener: () => void) => connectivityMonitor.subscribe(listener);
const isOffline = () => connectivityMonitor.getSnapshot().state === 'offline';

/**
 * Watches the connection to the server while the app is open and says when it is lost and when
 * it is back. Screens stop loading while it is lost (`onlineManagerBridge`), so without this
 * notice they would only look stuck.
 */
export const ConnectionWatcher = () => {
  const offline = useSyncExternalStore(subscribe, isOffline);
  const wasOffline = useRef(false);

  useEffect(() => {
    connectivityMonitor.start();
    return () => connectivityMonitor.stop();
  }, []);

  useEffect(() => {
    if (offline) {
      notify.warning({
        id: LOST_NOTICE_ID,
        title: t('No connection to the server'),
        message: t('Nothing can be saved until it is back. The app keeps trying by itself.'),
        autoClose: false,
      });
    } else if (wasOffline.current) {
      notify.hide(LOST_NOTICE_ID);
      notify.success({ message: t('Connected again') });
    }
    wasOffline.current = offline;
  }, [offline]);

  return null;
};
