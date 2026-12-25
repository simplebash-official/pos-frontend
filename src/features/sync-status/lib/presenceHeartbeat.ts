import { env } from '@/config/env';

/**
 * How often an open tab says it is still there. Browsers wake a hidden tab's timers only once a
 * minute, so this stays under a minute: at 60 s a beat could slip to the next wake-up and leave a
 * two-minute gap. The backend counts a tab as online for 150 s after its last beat.
 */
export const BEAT_MS = 50_000;

/** A beat without an answer by then is given up; the next one is the retry. */
const BEAT_TIMEOUT_MS = 20_000;

/**
 * Tells the cloud that the person signed in with `token` has the POS open in this tab, and
 * whether the tab is on screen (the operator console's "Online now"). Returns a function that
 * ends it, for sign-out. Failures are silent: presence must never disturb the person selling.
 */
export const startPresenceHeartbeat = (token: string): (() => void) => {
  // A new id per sign-in, so one person's late goodbye never removes the next one.
  const tabId = crypto.randomUUID();
  const headers = { Authorization: `Bearer ${token}` };
  let ended = false;
  let sending: Promise<void> | null = null;
  let changedMeanwhile = false;

  const send = async () => {
    try {
      await fetch(`${env.apiBaseUrl}/presence`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ tabId, visible: document.visibilityState === 'visible' }),
        signal: AbortSignal.timeout(BEAT_TIMEOUT_MS),
      });
    } catch {
      // Offline or slow: the next beat tries again.
    }
  };

  // One at a time, so an older state can never arrive after a newer one.
  const beat = () => {
    if (ended) return;
    if (sending) {
      changedMeanwhile = true;
      return;
    }
    sending = send().then(() => {
      sending = null;
      if (!changedMeanwhile) return;
      changedMeanwhile = false;
      beat();
    });
  };

  const sayGoodbye = () => {
    // `keepalive` lets the request finish after the page is gone.
    fetch(`${env.apiBaseUrl}/presence/${tabId}`, {
      method: 'DELETE',
      headers,
      keepalive: true,
    }).catch(() => {
      // Not delivered: the cloud stops counting the tab by itself.
    });
  };

  const timer = setInterval(beat, BEAT_MS);
  document.addEventListener('visibilitychange', beat);
  window.addEventListener('online', beat);
  // Coming back with the browser's Back button restores a page that already said goodbye.
  window.addEventListener('pageshow', beat);
  window.addEventListener('pagehide', sayGoodbye);
  beat();

  return () => {
    ended = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', beat);
    window.removeEventListener('online', beat);
    window.removeEventListener('pageshow', beat);
    window.removeEventListener('pagehide', sayGoodbye);
    if (sending) void sending.then(sayGoodbye);
    else sayGoodbye();
  };
};
