import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { CloseButton, Group, Text } from '@mantine/core';
import { IconHistory, IconPictureInPictureOff } from '@tabler/icons-react';
import { motion, useIsPresent } from 'framer-motion';
import { t } from '@/shared/i18n/t';
import { useMotionPresets } from '@/shared/motion';
import { Calculator, type CalculatorProps } from './Calculator';
import { CalculatorHeaderButton } from './CalculatorHeaderButton';
import { keepOnScreen, type Place, type Size } from './floatingCalculator';

export interface CalculatorWindowProps extends Pick<CalculatorProps, 'state' | 'update'> {
  place: Place;
  onPlace: (place: Place) => void;
  /** Take the keyboard now, then report it with `onActivated`. */
  activate: boolean;
  onActivated: () => void;
  /** What had the keyboard before the calculator, to give it back on closing. */
  returnToRef: RefObject<HTMLElement | null>;
  /** Off when it takes the place of the centred one, which is already on the screen. */
  fadeIn: boolean;
  onDock: () => void;
  onClose: () => void;
}

/** The calculator as a window of its own: it floats over the POS and the page stays usable. */
export const CalculatorWindow = ({
  state,
  update,
  place,
  onPlace,
  activate,
  onActivated,
  returnToRef,
  fadeIn,
  onDock,
  onClose,
}: CalculatorWindowProps) => {
  const { reduced, transition } = useMotionPresets();
  const isPresent = useIsPresent();
  const rootRef = useRef<HTMLDivElement>(null);
  /** Where it is now. Kept out of React, so carrying it renders nothing. */
  const at = useRef(place);
  const grab = useRef<{ dx: number; dy: number; size: Size; screen: Size } | null>(null);
  const [active, setActive] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const measure = () => ({
    size: { width: rootRef.current!.offsetWidth, height: rootRef.current!.offsetHeight },
    screen: { width: window.innerWidth, height: window.innerHeight },
  });

  // Written straight to the element: a motion value or a render would wait for a later step.
  const moveTo = (wanted: Place, { size, screen }: ReturnType<typeof measure>) => {
    const { x, y } = keepOnScreen(wanted, size, screen);
    at.current = { x: Math.round(x), y: Math.round(y) };
    rootRef.current!.style.transform = `translate3d(${at.current.x}px, ${at.current.y}px, 0)`;
  };

  // Before the first paint: the screen can be smaller than when the place was saved.
  useLayoutEffect(() => {
    const fit = () => moveTo(place, measure());
    fit();
    window.addEventListener('resize', fit);
    // The interface scale follows the screen a moment later and changes the window's own size.
    const sizes = new ResizeObserver(fit);
    sizes.observe(rootRef.current!);
    return () => {
      window.removeEventListener('resize', fit);
      sizes.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- moveTo only reads refs
  }, [place]);

  useEffect(() => {
    if (!activate) return;
    rootRef.current!.focus({ preventScroll: true });
    onActivated();
  }, [activate, onActivated]);

  const hasKeyboard = () => rootRef.current!.contains(document.activeElement);
  const giveKeyboardBack = () => {
    if (returnToRef.current?.isConnected) returnToRef.current.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement).blur();
  };

  useEffect(() => {
    if (!isPresent && hasKeyboard()) giveKeyboardBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it starts to close
  }, [isPresent]);

  // A click on the page moves the keyboard there by itself, except on controls that stop that to
  // keep the cashier in the scan box: those would leave it here, so it goes back by hand.
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Element;
      if (!e.defaultPrevented || !hasKeyboard() || rootRef.current!.contains(target)) return;
      const centred = target.closest<HTMLElement>('.calc');
      if (centred) centred.focus();
      else giveKeyboardBack();
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs only
  }, []);

  const handleFocus = (e: FocusEvent<HTMLElement>) => {
    setActive(true);
    // Mantine's windows close on Esc wherever it is pressed, unless the element says otherwise.
    e.target.setAttribute('data-mantine-stop-propagation', 'true');
    const from = e.relatedTarget;
    // Not the centred calculator it was popped out of, which is on its way out.
    if (
      from instanceof HTMLElement &&
      !rootRef.current!.contains(from) &&
      !from.closest('.mantine-Modal-content')?.querySelector('.calc')
    ) {
      returnToRef.current = from;
    }
  };

  const handleBlur = (e: FocusEvent) => {
    if (!rootRef.current!.contains(e.relatedTarget)) setActive(false);
  };

  // Its keys stay in it, as in another program; only Alt+C still reaches the app, to close it.
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!(e.altKey && e.code === 'KeyC')) e.stopPropagation();
  };

  const startDrag = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    // Measured once: asking for sizes during the drag makes the browser lay out the page each time.
    grab.current = {
      dx: e.clientX - at.current.x,
      dy: e.clientY - at.current.y,
      ...measure(),
    };
    rootRef.current!.dataset.dragging = 'true';
  };
  const drag = (e: PointerEvent) => {
    if (!grab.current) return;
    const { dx, dy } = grab.current;
    moveTo({ x: e.clientX - dx, y: e.clientY - dy }, grab.current);
  };
  const endDrag = () => {
    if (!grab.current) return;
    grab.current = null;
    delete rootRef.current!.dataset.dragging;
    onPlace(at.current);
  };

  const away = reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 };

  return (
    <div
      ref={rootRef}
      className="calc-window"
      role="dialog"
      aria-label={t('Calculator')}
      tabIndex={-1}
      data-active={active || undefined}
      style={{ pointerEvents: isPresent ? 'auto' : 'none' }}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onPointerDown={() => {
        if (!hasKeyboard()) rootRef.current!.focus({ preventScroll: true });
      }}
      // An open window behind it locks scrolling for the rest of the page, its history included.
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <motion.div
        className="calc-window-face"
        initial={fadeIn ? away : false}
        animate={{ opacity: 1, scale: 1 }}
        exit={away}
        transition={transition}
      >
        <div
          className="calc-titlebar"
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          // The buttons do not take the keyboard from the calculator.
          onMouseDown={(e) => e.preventDefault()}
        >
          <Text fw={700} size="lg" truncate>
            {t('Calculator')}
          </Text>
          <Group gap="3xs" wrap="nowrap">
            <CalculatorHeaderButton
              label={t('History')}
              icon={<IconHistory size={18} />}
              pressed={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
            />
            <CalculatorHeaderButton
              label={t('Back to the center')}
              icon={<IconPictureInPictureOff size={18} />}
              onClick={onDock}
            />
            <CloseButton aria-label={t('Close')} onClick={onClose} />
          </Group>
        </div>
        <Calculator
          state={state}
          update={update}
          keysFrom={rootRef}
          historyOpen={historyOpen}
          onHistoryClose={() => setHistoryOpen(false)}
        />
      </motion.div>
    </div>
  );
};
