/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { usePwaUpdate } from '@/app/pwa/PwaUpdateContext';
import { isTauri } from '@/shared/lib/runtime';
import { useDesktopUpdater } from './desktopUpdater';

/** A new version on its way, the same shape for the web and the desktop app. */
export type AppUpdate =
  | { phase: 'idle' }
  /** Desktop only: found on GitHub, not downloaded yet. */
  | { phase: 'available'; version: string; notes: string; download: () => void }
  /** `version` is null on the web until the server has said which one it is. */
  | { phase: 'downloading'; version: string | null; percent: number | null }
  | { phase: 'ready'; version: string | null; restart: () => Promise<void> };

interface Spotlight {
  opened: boolean;
  open: () => void;
  close: () => void;
}

interface AppUpdateValue {
  update: AppUpdate;
  /** The update window: it opens only when someone clicks, never by itself. */
  spotlight: Spotlight;
}

/** The desktop's "Check for updates" button in Settings → About. */
interface DesktopUpdateCheck {
  check: () => Promise<void>;
  checking: boolean;
  lastResult: 'uptodate' | null;
}

const AppUpdateContext = createContext<AppUpdateValue | null>(null);
const DesktopUpdateCheckContext = createContext<DesktopUpdateCheck | null>(null);

const WebSource = ({ spotlight, children }: { spotlight: Spotlight; children: ReactNode }) => {
  const pwa = usePwaUpdate();
  if (pwa === null) throw new Error('AppUpdateProvider must sit inside PwaUpdateProvider');
  const { phase, percent } = pwa.update;
  const { nextVersion, applyUpdate } = pwa;

  const value = useMemo<AppUpdateValue>(() => {
    if (phase === 'downloading') {
      return { update: { phase, version: nextVersion, percent }, spotlight };
    }
    if (phase === 'ready') {
      return { update: { phase, version: nextVersion, restart: applyUpdate }, spotlight };
    }
    return { update: { phase: 'idle' }, spotlight };
  }, [phase, percent, nextVersion, applyUpdate, spotlight]);

  return <AppUpdateContext.Provider value={value}>{children}</AppUpdateContext.Provider>;
};

const DesktopSource = ({ spotlight, children }: { spotlight: Spotlight; children: ReactNode }) => {
  const { state, checking, lastResult, check, download, restart } = useDesktopUpdater();

  const value = useMemo<AppUpdateValue>(() => {
    switch (state.kind) {
      case 'available':
        return {
          update: {
            phase: 'available',
            version: state.version,
            notes: state.notes,
            download: () => void download(),
          },
          spotlight,
        };
      case 'downloading':
        return {
          update: { phase: 'downloading', version: state.version, percent: state.percent },
          spotlight,
        };
      case 'ready':
        return { update: { phase: 'ready', version: state.version, restart }, spotlight };
      case 'idle':
        return { update: { phase: 'idle' }, spotlight };
    }
  }, [state, download, restart, spotlight]);

  const checkValue = useMemo<DesktopUpdateCheck>(
    () => ({ check: () => check(true), checking, lastResult }),
    [check, checking, lastResult]
  );

  return (
    <AppUpdateContext.Provider value={value}>
      <DesktopUpdateCheckContext.Provider value={checkValue}>
        {children}
      </DesktopUpdateCheckContext.Provider>
    </AppUpdateContext.Provider>
  );
};

/** One owner of "is there a new version" for the whole app; sits inside `PwaUpdateProvider`. */
export const AppUpdateProvider = ({ children }: { children: ReactNode }) => {
  const [opened, setOpened] = useState(false);
  const spotlight = useMemo<Spotlight>(
    () => ({ opened, open: () => setOpened(true), close: () => setOpened(false) }),
    [opened]
  );
  return isTauri() ? (
    <DesktopSource spotlight={spotlight}>{children}</DesktopSource>
  ) : (
    <WebSource spotlight={spotlight}>{children}</WebSource>
  );
};

export const useAppUpdate = (): AppUpdateValue => {
  const value = useContext(AppUpdateContext);
  if (value === null) throw new Error('useAppUpdate needs AppUpdateProvider');
  return value;
};

/** Desktop only: the About page's manual check. */
export const useDesktopUpdateCheck = (): DesktopUpdateCheck => {
  const value = useContext(DesktopUpdateCheckContext);
  if (value === null) throw new Error('useDesktopUpdateCheck needs the desktop AppUpdateProvider');
  return value;
};
