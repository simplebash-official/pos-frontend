import { useEffect, useRef, useState } from 'react';
import { UnstyledButton, rem } from '@mantine/core';
import {
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type TargetAndTransition,
} from 'framer-motion';
import { t } from '@/shared/i18n/t';
import { SPRING_SETTLE, WINDOW_SPRING } from '@/shared/motion';
import { lookToward } from '../lib/lookToward';

export type HelperMood = 'goal' | 'done' | 'evening' | 'morning' | 'idle';

const PET_MS = 1400;

const REST: TargetAndTransition = { y: 0, scaleX: 1, scaleY: 1 };
const BODY: Record<'cheer' | 'done' | 'morning', TargetAndTransition> = {
  cheer: { y: [0, -18, 0], transition: { duration: 0.6, repeat: 3 } },
  done: { y: [0, 7, 0], transition: { duration: 0.45, repeat: 1 } },
  morning: { scaleX: [1, 0.94, 0.94, 1], scaleY: [1, 1.1, 1.1, 1], transition: { duration: 1.6 } },
};
/** The happy wriggle of a pet being stroked. */
const WRIGGLE: TargetAndTransition = {
  rotate: [0, -10, 10, -8, 8, -4, 0],
  scaleX: [1, 1.12, 0.96, 1.06, 0.98, 1, 1],
  scaleY: [1, 0.86, 1.06, 0.94, 1.03, 1, 1],
  transition: { duration: 1.1 },
};
const raise = (degrees: number): TargetAndTransition => ({
  rotate: [0, degrees, degrees, 0],
  transition: { duration: 1.8 },
});
const WAVE: TargetAndTransition = {
  rotate: [0, 100, 70, 100, 0],
  transition: { duration: 1.4, repeat: Infinity, repeatDelay: 5 },
};

const HEARTS = [
  { x: 24, y: 56 },
  { x: 158, y: 48 },
  { x: 52, y: 24 },
  { x: 132, y: 18 },
];
const HEART = 'M0 0c-3-8-14-6-14 2 0 7 9 11 14 15 5-4 14-8 14-15 0-8-11-10-14-2z';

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
 * left alone it shows the mood of the day.
 */
export const BulbHelper = ({ mood, cheer }: { mood: HelperMood; cheer: boolean }) => {
  const reduced = useReducedMotion() === true;
  const { ref, x, y } = useFollowPointer(reduced);
  // The eyes travel a little further than the rest of the face, so the head seems to turn.
  const eyeX = useTransform(x, (value) => value * 0.5);
  const eyeY = useTransform(y, (value) => value * 0.5);
  const [hovered, setHovered] = useState(false);
  const [pets, setPets] = useState(0);
  const [petted, setPetted] = useState(false);
  const wriggle = useAnimationControls();

  useEffect(() => {
    if (pets === 0) return;
    if (!reduced) void wriggle.start(WRIGGLE);
    const timer = setTimeout(() => setPetted(false), PET_MS);
    return () => clearTimeout(timer);
  }, [pets, reduced, wriggle]);

  const pet = () => {
    setPets((count) => count + 1);
    setPetted(true);
  };

  const move = (target: TargetAndTransition) => (reduced ? undefined : target);
  const cheering = mood === 'goal' && cheer;
  // Under the mouse it opens its eyes to look, even when asleep or smiling shut.
  const eyes =
    petted || (!hovered && (mood === 'goal' || mood === 'done'))
      ? 'happy'
      : mood === 'evening' && !hovered
        ? 'sleep'
        : 'open';
  const joyful = petted || hovered || cheering;
  const armsUp = cheering || mood === 'morning';
  const body = cheering ? BODY.cheer : mood === 'done' || mood === 'morning' ? BODY[mood] : REST;
  const limb = {
    fill: 'none',
    stroke: 'var(--dash-helper-limb)',
    strokeWidth: 12,
    strokeLinecap: 'round' as const,
  };
  const line = {
    fill: 'none',
    stroke: 'var(--dash-helper-ink)',
    strokeWidth: 4.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <UnstyledButton
      ref={ref}
      aria-label={t('Pet the helper')}
      onClick={pet}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      data-mood={mood}
      data-cheering={cheering}
      data-eyes={eyes}
      data-petted={petted}
      style={{ lineHeight: 0 }}
    >
      <motion.svg
        viewBox="0 0 180 190"
        aria-hidden
        style={{
          width: `clamp(${rem(130)}, 25cqw, ${rem(200)})`,
          height: 'auto',
          overflow: 'visible',
          originY: 1,
        }}
        animate={move({ scale: hovered ? 1.09 : 1, transition: WINDOW_SPRING })}
      >
        <ellipse
          cx="90"
          cy="178"
          rx="36"
          ry="5"
          style={{ fill: 'var(--mask-solid)' }}
          opacity=".14"
        />
        <motion.g style={{ originY: 1 }} animate={wriggle}>
          <motion.g style={{ originY: 1 }} animate={move(body)}>
            <motion.g
              style={{ originY: 1 }}
              animate={move({
                scaleX: [1, 1.04, 1],
                scaleY: [1, 0.96, 1],
                transition: { duration: mood === 'evening' ? 5.5 : 3.2, repeat: Infinity },
              })}
            >
              <circle
                cx="90"
                cy="84"
                r="72"
                fill="var(--dash-helper-halo)"
                opacity={petted || mood === 'goal' || mood === 'done' ? 0.75 : 0.35}
              />
              <ellipse cx="74" cy="172" rx="11" ry="7" fill="var(--dash-helper-foot)" />
              <ellipse cx="106" cy="172" rx="11" ry="7" fill="var(--dash-helper-foot)" />
              <motion.path
                d="M38 104q-15 5-16 20"
                {...limb}
                style={{ originX: 1, originY: 0 }}
                animate={move(armsUp ? raise(120) : mood === 'idle' ? WAVE : { rotate: 0 })}
              />
              <motion.path
                d="M142 104q15 5 16 20"
                {...limb}
                style={{ originX: 0, originY: 0 }}
                animate={move(armsUp ? raise(-120) : { rotate: 0 })}
              />
              <path
                d="M90 24C54 24 30 50 30 84c0 24 16 36 27 46 6 6 8 9 9 14h48c1-5 3-8 9-14 11-10 27-22 27-46 0-34-24-60-60-60z"
                fill="var(--dash-helper-glass)"
                stroke="var(--dash-helper-rim)"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path
                d="M47 70q5-22 27-31"
                fill="none"
                stroke="var(--dash-helper-shine)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <circle cx="45" cy="86" r="4.5" fill="var(--dash-helper-shine)" />
              <path
                d="M90 60c-3-8-15-9-15 0 0 7 9 11 15 16 6-5 15-9 15-16 0-9-12-8-15 0z"
                fill="none"
                stroke="var(--dash-helper-filament)"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <motion.g style={{ x, y }}>
                <g fill="var(--dash-helper-cheek)" opacity={petted ? 0.95 : 0.65}>
                  <ellipse cx="61" cy="116" rx="8" ry="5.5" />
                  <ellipse cx="119" cy="116" rx="8" ry="5.5" />
                </g>
                <motion.g style={{ x: eyeX, y: eyeY }}>
                  {eyes === 'happy' && <path d="M59 103q9-14 18 0M103 103q9-14 18 0" {...line} />}
                  {eyes === 'sleep' && <path d="M59 101q9 8 18 0M103 101q9 8 18 0" {...line} />}
                  {eyes === 'open' && (
                    <motion.g
                      animate={move({
                        scaleY: [1, 1, 0.1, 1],
                        transition: { duration: 4.5, times: [0, 0.92, 0.95, 1], repeat: Infinity },
                      })}
                    >
                      <g fill="var(--dash-helper-ink)">
                        <ellipse cx="68" cy="100" rx="9.5" ry="11.5" />
                        <ellipse cx="112" cy="100" rx="9.5" ry="11.5" />
                      </g>
                      <g fill="var(--dash-helper-glint)">
                        <circle cx="71.5" cy="95" r="4" />
                        <circle cx="115.5" cy="95" r="4" />
                        <circle cx="65" cy="105" r="2" />
                        <circle cx="109" cy="105" r="2" />
                      </g>
                    </motion.g>
                  )}
                </motion.g>
                {joyful ? (
                  <path
                    d="M81 111q9 17 18 0z"
                    {...line}
                    strokeWidth={3}
                    fill="var(--dash-helper-mouth)"
                  />
                ) : (
                  <path d="M83 112q3.5 5 7 0q3.5 5 7 0" {...line} strokeWidth={3} />
                )}
              </motion.g>
              <rect x="64" y="143" width="52" height="12" rx="6" fill="var(--dash-helper-cap)" />
              <rect x="68" y="155" width="44" height="12" rx="6" fill="var(--dash-helper-thread)" />
            </motion.g>
          </motion.g>
        </motion.g>
        {/* Under reduced motion the happy face alone says it. */}
        {!reduced &&
          (petted || cheering) &&
          HEARTS.map((heart, i) => (
            <motion.path
              key={`${pets}-${i}`}
              d={HEART}
              fill="var(--dash-helper-heart)"
              initial={{ x: heart.x, y: heart.y + 22, scale: 0.4, opacity: 0 }}
              animate={{ y: heart.y - 30, scale: [0.4, 1, 0.8], opacity: [0, 1, 0] }}
              transition={{ duration: 1.2, delay: i * 0.09 }}
            />
          ))}
        {eyes === 'sleep' && (
          <motion.path
            d="M140 36h12l-12 12h12M158 14h9l-9 9h9"
            fill="none"
            stroke="var(--dash-helper-glint)"
            strokeWidth="3"
            strokeLinecap="round"
            animate={move({
              y: [0, -8, 0],
              opacity: [1, 0.4, 1],
              transition: { duration: 3, repeat: Infinity },
            })}
          />
        )}
      </motion.svg>
    </UnstyledButton>
  );
};
