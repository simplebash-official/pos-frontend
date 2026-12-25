import { useEffect, useRef, useState } from 'react';
import { UnstyledButton, rem } from '@mantine/core';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { STORAGE_KEYS } from '@/constants/storage';
import { t } from '@/shared/i18n/t';
import { SPRING_SETTLE, WINDOW_SPRING } from '@/shared/motion';
import { useRive, type ViewModelInstance } from '@/shared/rive/riveRuntime';
import bulbUrl from '../../../../rive/bulb/bulb.riv?url';
import { lookToward } from '../lib/lookToward';

export type HelperMood = 'done' | 'evening' | 'idle';

export interface BulbHelperProps {
  mood: HelperMood;
  /** The daily goal is reached: it keeps smiling. */
  goalReached: boolean;
  /** Hop with hearts, once. */
  cheer: boolean;
  /** Hold a box while the day is quiet. */
  carrying: boolean;
  /** It is morning: after walking in, it stretches. */
  morning: boolean;
}

const PET_MS = 1400;

/** The scene is wider than the bulb, for walking in and pointing. This lays the bulb on the button. */
const SCENE = {
  position: 'absolute',
  width: `${(320 / 180) * 100}%`,
  height: `${(250 / 190) * 100}%`,
  left: `${(-70 / 180) * 100}%`,
  top: `${(-21 / 190) * 100}%`,
  pointerEvents: 'none',
} as const;

/** The face turns towards the mouse wherever it is on the page, as if expecting to be touched. */
const useFollowPointer = (reduced: boolean) => {
  const ref = useRef<HTMLButtonElement>(null);
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const x = useSpring(targetX, SPRING_SETTLE);
  const y = useSpring(targetY, SPRING_SETTLE);

  useEffect(() => {
    if (reduced) return;
    const follow = (event: PointerEvent) => {
      const box = ref.current!.getBoundingClientRect();
      const look = lookToward(
        event.clientX - (box.left + box.width / 2),
        event.clientY - (box.top + box.height / 2)
      );
      targetX.set(look.x);
      targetY.set(look.y);
    };
    const rest = () => {
      targetX.set(0);
      targetY.set(0);
    };
    window.addEventListener('pointermove', follow, { passive: true });
    document.documentElement.addEventListener('pointerleave', rest);
    return () => {
      window.removeEventListener('pointermove', follow);
      document.documentElement.removeEventListener('pointerleave', rest);
    };
  }, [reduced, targetX, targetY]);

  return { ref, x, y };
};

/**
 * The shop's bulb. It watches the mouse, perks up under it and wriggles with hearts when petted;
 * left alone it shows the mood of the day. The drawing, skeleton and every movement live in
 * `rive/bulb`; this component only tells it what is going on.
 */
export const BulbHelper = ({ mood, goalReached, cheer, carrying, morning }: BulbHelperProps) => {
  const reduced = useReducedMotion() === true;
  const { ref, x, y } = useFollowPointer(reduced);
  const [hovered, setHovered] = useState(false);
  const [pets, setPets] = useState(0);
  const [petted, setPetted] = useState(false);
  // A goal to cheer comes first: then it is simply there, hopping.
  const [walkIn] = useState(
    () => !cheer && sessionStorage.getItem(STORAGE_KEYS.DASHBOARD_HELPER_ARRIVED) === null
  );
  // Under the mouse it opens its eyes to look, even when asleep or smiling shut.
  const eyes =
    petted || (!hovered && mood === 'done')
      ? 'happy'
      : mood === 'evening' && !hovered
        ? 'sleep'
        : 'open';
  const joyful = petted || hovered || goalReached;

  const tell = (scene: ViewModelInstance) => {
    scene.enum('mood')!.value = mood;
    scene.enum('eyes')!.value = eyes;
    scene.boolean('joyful')!.value = joyful;
    scene.boolean('carrying')!.value = carrying;
    scene.boolean('calm')!.value = reduced;
  };
  const { rive, RiveComponent } = useRive({
    src: bulbUrl,
    stateMachine: 'Bulb',
    autoBind: true,
    autoplay: true,
    enableSettling: true,
    shouldDisableRiveListeners: true,
    // The scene reads how to arrive on its very first step, which is before any effect here runs.
    onRiveReady: ({ viewModelInstance }) => {
      tell(viewModelInstance!);
      viewModelInstance!.boolean('walkIn')!.value = walkIn;
      viewModelInstance!.boolean('stretch')!.value = walkIn && morning;
      sessionStorage.setItem(STORAGE_KEYS.DASHBOARD_HELPER_ARRIVED, 'true');
    },
  });
  const bulb = rive?.viewModelInstance;

  useEffect(() => {
    if (bulb) tell(bulb);
  });
  useEffect(() => {
    if (bulb && cheer) bulb.trigger('cheer')!.trigger();
  }, [bulb, cheer]);

  useMotionValueEvent(x, 'change', (value) => {
    if (bulb) bulb.number('lookX')!.value = value;
  });
  useMotionValueEvent(y, 'change', (value) => {
    if (bulb) bulb.number('lookY')!.value = value;
  });

  useEffect(() => {
    if (pets === 0) return;
    const timer = setTimeout(() => setPetted(false), PET_MS);
    return () => clearTimeout(timer);
  }, [pets]);

  const pet = () => {
    if (bulb) bulb.trigger('pet')!.trigger();
    setPets((count) => count + 1);
    setPetted(true);
  };

  return (
    <UnstyledButton
      ref={ref}
      aria-label={t('Pet the helper')}
      onClick={pet}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      data-mood={mood}
      data-eyes={eyes}
      data-petted={petted}
      style={{ width: `clamp(${rem(130)}, 25cqw, ${rem(200)})`, aspectRatio: '180 / 190' }}
    >
      <motion.div
        aria-hidden
        style={{ position: 'relative', width: '100%', height: '100%', originY: 1 }}
        animate={{ scale: hovered && !reduced ? 1.09 : 1, transition: WINDOW_SPRING }}
      >
        <RiveComponent style={SCENE} />
      </motion.div>
    </UnstyledButton>
  );
};
