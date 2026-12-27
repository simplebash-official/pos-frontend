import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Portal } from '@mantine/core';
import { AnimatePresence } from 'framer-motion';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser, selectIsPOSLocked } from '@/store/slices/authSlice';
import { startWith } from './calculatorEngine';
import { CalculatorContext } from './CalculatorContext';
import { CalculatorModal } from './CalculatorModal';
import { CalculatorWindow } from './CalculatorWindow';
import { forgetSaved, readSaved, writeSaved, type Place } from './floatingCalculator';
import type { OpenCalculatorOptions } from './types';
import { useCalculatorSums, type SumName } from './useCalculatorSums';

export interface CalculatorProviderProps {
  children: ReactNode;
}

/** The centred calculator. `sum` stays while it closes, so its content does not change under it. */
interface Centred {
  opened: boolean;
  sum: SumName;
  returnFocus: boolean;
}

/** The floating calculator. */
interface Floating {
  open: boolean;
  /** Whether the calculator opens floating, because it was floating last time. */
  preferred: boolean;
  place: Place;
  /** Someone just opened it, so it takes the keyboard. Not after a refresh. */
  activate: boolean;
  fadeIn: boolean;
}

const CLOSED: Centred = { opened: false, sum: 'plain', returnFocus: true };
const NOT_FLOATING: Floating = {
  open: false,
  preferred: false,
  place: { x: 0, y: 0 },
  activate: false,
  fadeIn: false,
};

export const CalculatorProvider = ({ children }: CalculatorProviderProps) => {
  const isMobile = useIsMobile();
  const userId = useAppSelector(selectAuthUser)?.id;
  const isLocked = useAppSelector(selectIsPOSLocked);
  const { sums, updatePlain, updateField } = useCalculatorSums();
  const [centred, setCentred] = useState(CLOSED);
  const [floating, setFloating] = useState(NOT_FLOATING);
  const [options, setOptions] = useState<OpenCalculatorOptions | null>(null);
  const returnToRef = useRef<HTMLElement | null>(null);

  // Someone signed in (also after a refresh) or out: show their own calculator, or none.
  const [shownUserId, setShownUserId] = useState<string | undefined>(undefined);
  if (userId !== shownUserId) {
    setShownUserId(userId);
    setCentred(CLOSED);
    const saved = userId === undefined ? null : readSaved(userId);
    setFloating(
      saved
        ? { ...NOT_FLOATING, open: saved.open, preferred: saved.floating, place: saved.place }
        : NOT_FLOATING
    );
    updatePlain((sum) => (saved ? { ...sum, ...saved.sum } : startWith(sum, undefined)));
  }

  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (userId === undefined) {
      if (wasSignedIn.current) forgetSaved();
      wasSignedIn.current = false;
      return;
    }
    wasSignedIn.current = true;
    const { history: _history, errorVersion: _errorVersion, ...sum } = sums.plain;
    writeSaved({
      userId,
      open: floating.open,
      floating: floating.preferred,
      place: floating.place,
      sum,
    });
  }, [userId, floating, sums.plain]);

  const floats = floating.preferred && !isMobile;
  const windowOpen = floating.open && !isMobile;

  const openCalculator = useCallback(
    (newOptions?: OpenCalculatorOptions) => {
      returnToRef.current = document.activeElement as HTMLElement | null;
      setOptions(newOptions ?? null);
      if (newOptions) {
        updateField((sum) => startWith(sum, newOptions.initialValue?.toString()));
        setCentred({ opened: true, sum: 'field', returnFocus: true });
        return;
      }
      // One that is already floating keeps its sum and only becomes active.
      if (!floating.open) updatePlain((sum) => startWith(sum, undefined));
      if (floats) {
        setFloating((prev) => ({
          ...prev,
          open: true,
          activate: true,
          fadeIn: true,
        }));
      } else {
        setCentred({ opened: true, sum: 'plain', returnFocus: true });
      }
    },
    [floating.open, floats, updateField, updatePlain]
  );

  const closeCentred = useCallback(() => setCentred((prev) => ({ ...prev, opened: false })), []);
  const closeWindow = useCallback(() => setFloating((prev) => ({ ...prev, open: false })), []);

  const isOpen = centred.opened || windowOpen;
  const closeCalculator = useCallback(() => {
    // The centred one is on top.
    if (centred.opened) closeCentred();
    else closeWindow();
  }, [centred.opened, closeCentred, closeWindow]);

  const toggleCalculator = useCallback(
    (newOptions?: OpenCalculatorOptions) => {
      if (isOpen) closeCalculator();
      // Never the last field's options: its "Use Value" would write into that field again.
      else openCalculator(newOptions);
    },
    [isOpen, openCalculator, closeCalculator]
  );

  const popOut = (place: Place) => {
    // From a money field the sum comes along, but not the link to the field: it may be gone soon.
    if (centred.sum === 'field') updatePlain(() => sums.field);
    setCentred((prev) => ({ ...prev, opened: false, returnFocus: false }));
    setFloating({ open: true, preferred: true, place, activate: true, fadeIn: false });
  };

  const dock = () => {
    setFloating((prev) => ({ ...prev, open: false, preferred: false }));
    setOptions(null);
    setCentred({ opened: true, sum: 'plain', returnFocus: true });
  };

  const onSelectResult = centred.sum === 'field' ? options?.onSelectResult : undefined;

  const value = useMemo(
    () => ({ isOpen, options, openCalculator, closeCalculator, toggleCalculator }),
    [isOpen, options, openCalculator, closeCalculator, toggleCalculator]
  );

  return (
    <CalculatorContext.Provider value={value}>
      {children}
      <CalculatorModal
        opened={centred.opened}
        onClose={closeCentred}
        onPopOut={popOut}
        returnFocus={centred.returnFocus}
        title={options?.title}
        state={sums[centred.sum]}
        update={centred.sum === 'field' ? updateField : updatePlain}
        onSelectResult={
          onSelectResult &&
          ((result) => {
            onSelectResult(result);
            closeCentred();
          })
        }
      />
      {/* Always there: its content is mounted a step later than the portal itself. */}
      <Portal>
        <AnimatePresence>
          {windowOpen && !isLocked && (
            <CalculatorWindow
              state={sums.plain}
              update={updatePlain}
              place={floating.place}
              onPlace={(place) => setFloating((prev) => ({ ...prev, place }))}
              activate={floating.activate}
              onActivated={() => setFloating((prev) => ({ ...prev, activate: false }))}
              returnToRef={returnToRef}
              fadeIn={floating.fadeIn}
              onDock={dock}
              onClose={closeWindow}
            />
          )}
        </AnimatePresence>
      </Portal>
    </CalculatorContext.Provider>
  );
};
