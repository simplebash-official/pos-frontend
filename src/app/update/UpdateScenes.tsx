import type { CSSProperties, ReactNode } from 'react';
import { Box, Group, Text, ThemeIcon, rem } from '@mantine/core';
import {
  IconArrowDown,
  IconPrinter,
  IconReceipt2,
  IconRefresh,
  IconRocket,
  IconSparkles,
  IconTool,
} from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { SpotlightFloat, SpotlightStage } from '@/shared/components/spotlight';
import { t } from '@/shared/i18n/t';
import { EASE, SPRING, useMotionPresets } from '@/shared/motion';

const STAGE_HEIGHT = 220;
const CARD_WIDTH = 248;

/** A small app icon far behind the scene, blurred for depth. */
const FarTile = ({ icon, style }: { icon: ReactNode; style: CSSProperties }) => (
  <SpotlightFloat
    far
    enter="pop"
    delay={0.3}
    bob={4}
    bobDuration={5.5}
    style={{ position: 'absolute', ...style }}
  >
    <div
      className="spotlight-card"
      style={{ padding: rem(8), display: 'grid', placeItems: 'center' }}
    >
      {icon}
    </div>
  </SpotlightFloat>
);

const Backdrop = () => (
  <>
    <FarTile icon={<IconReceipt2 size={18} />} style={{ left: '9%', top: '18%' }} />
    <FarTile icon={<IconPrinter size={18} />} style={{ right: '10%', bottom: '16%' }} />
    <FarTile icon={<IconTool size={16} />} style={{ right: '15%', top: '12%' }} />
  </>
);

const Label = ({ children }: { children: ReactNode }) => (
  <Text fz={10} fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.06em' }}>
    {children}
  </Text>
);

/** The POS as a little window: three dots on top, then the given content. */
const AppWindow = ({ children }: { children: ReactNode }) => (
  <div className="spotlight-card" style={{ width: CARD_WIDTH, padding: rem(14) }}>
    <Group gap={5} mb={12} aria-hidden>
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          style={{
            width: rem(7),
            height: rem(7),
            borderRadius: '50%',
            background: 'var(--border)',
          }}
        />
      ))}
    </Group>
    {children}
  </div>
);

const VersionChip = ({ version, delay }: { version: string; delay: number }) => (
  <SpotlightFloat enter="pop" delay={delay} bob={3} bobDuration={4.6}>
    <span className="spotlight-chip">
      <IconSparkles size={14} color="var(--mantine-primary-color-filled)" />
      {t('Version')} {version}
    </span>
  </SpotlightFloat>
);

/** Step 1 (desktop): the app with a new version chip popping out of it. */
export const NewVersionScene = ({ version }: { version: string }) => (
  <SpotlightStage variant="fade" height={STAGE_HEIGHT} grid sparkles>
    <Backdrop />
    <Box pos="relative">
      <SpotlightFloat enter="rise" bob={3} bobDuration={6}>
        <AppWindow>
          <Group gap={10} wrap="nowrap">
            <ThemeIcon size={36} radius="md">
              <IconRocket size={20} />
            </ThemeIcon>
            <div>
              <Label>{t('New version')}</Label>
              <Text fw={700} size="sm">
                SimpleBash POS
              </Text>
            </div>
          </Group>
        </AppWindow>
      </SpotlightFloat>
      <Box pos="absolute" right={-34} top={-18}>
        <VersionChip version={version} delay={0.45} />
      </Box>
    </Box>
  </SpotlightStage>
);

/** The download bar: fills to `percent`, or sweeps while the size is not known yet. */
const DownloadBar = ({ percent }: { percent: number | null }) => {
  const { reduced } = useMotionPresets();
  return (
    <Box
      style={{
        position: 'relative',
        height: rem(8),
        overflow: 'hidden',
        borderRadius: 'var(--mantine-radius-xl)',
        background: 'var(--border)',
      }}
    >
      {percent === null ? (
        <motion.div
          style={{
            position: 'absolute',
            inset: 0,
            width: '40%',
            borderRadius: 'inherit',
            background: 'var(--mantine-primary-color-filled)',
          }}
          initial={false}
          animate={reduced ? { x: '75%' } : { x: ['-100%', '250%'] }}
          transition={
            reduced ? { duration: 0 } : { duration: 1.2, ease: 'easeInOut', repeat: Infinity }
          }
        />
      ) : (
        <motion.div
          style={{
            position: 'absolute',
            inset: 0,
            transformOrigin: 'left',
            borderRadius: 'inherit',
            background: 'var(--mantine-primary-color-filled)',
          }}
          initial={false}
          animate={{ scaleX: percent / 100 }}
          transition={reduced ? { duration: 0 } : { duration: 0.35, ease: EASE }}
        />
      )}
    </Box>
  );
};

/** Step 2: an arrow drops into the app while the bar fills. */
export const DownloadScene = ({ percent }: { percent: number | null }) => (
  <SpotlightStage variant="fade" height={STAGE_HEIGHT} grid sparkles>
    <Backdrop />
    <Box pos="relative" pt={28}>
      <Box
        pos="absolute"
        top={-14}
        left={0}
        right={0}
        style={{ display: 'flex', justifyContent: 'center', zIndex: 1 }}
      >
        <SpotlightFloat enter="pop" delay={0.2} bob={5} bobDuration={1.6}>
          <ThemeIcon size={44} radius="xl" style={{ boxShadow: 'var(--mantine-shadow-md)' }}>
            <IconArrowDown size={24} />
          </ThemeIcon>
        </SpotlightFloat>
      </Box>
      <SpotlightFloat enter="rise" bob={2} bobDuration={6}>
        <AppWindow>
          <Group justify="space-between" mb={8}>
            <Label>{t('Downloading')}</Label>
            <Text
              size="xs"
              fw={700}
              style={{ visibility: percent === null ? 'hidden' : 'visible' }}
            >
              {percent === null ? '' : `${percent}%`}
            </Text>
          </Group>
          <DownloadBar percent={percent} />
        </AppWindow>
      </SpotlightFloat>
    </Box>
  </SpotlightStage>
);

/**
 * Step 3: a tick pops in with a ring of light; the version sits under it. While restarting, the
 * tick turns into a spinning arrow inside a spinning ring.
 */
export const ReadyScene = ({
  version,
  restarting,
}: {
  version: string | null;
  restarting: boolean;
}) => {
  const { reduced } = useMotionPresets();
  return (
    <SpotlightStage variant="fade" height={STAGE_HEIGHT} grid sparkles>
      <Backdrop />
      <Box pos="relative" w={92} h={92}>
        {!reduced &&
          [0, 0.35].map((delay) => (
            <motion.span
              key={delay}
              aria-hidden
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                border: '2px solid var(--mantine-primary-color-filled)',
              }}
              initial={{ opacity: 0.6, scale: 1 }}
              animate={{ opacity: 0, scale: 1.9 }}
              transition={{ duration: 1.2, delay: 0.25 + delay, ease: 'easeOut' }}
            />
          ))}
        {restarting && (
          <motion.div
            aria-hidden
            data-testid="restart-spinner"
            style={{ position: 'absolute', inset: rem(-12) }}
            initial={reduced ? false : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduced ? { duration: 0 } : SPRING}
          >
            <div className="restart-ring" />
          </motion.div>
        )}
        <motion.div
          initial={reduced ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={reduced ? { duration: 0 } : SPRING}
          style={{
            width: rem(92),
            height: rem(92),
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--mantine-primary-color-filled)',
            boxShadow: '0 18px 40px -12px var(--mantine-primary-color-filled)',
          }}
        >
          {restarting ? (
            <motion.div
              initial={reduced ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={reduced ? { duration: 0 } : SPRING}
            >
              <IconRefresh
                size={44}
                className="restart-spin"
                color="var(--mantine-primary-color-contrast)"
                style={{ display: 'block' }}
                aria-hidden
              />
            </motion.div>
          ) : (
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" aria-hidden>
              <motion.path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="var(--mantine-primary-color-contrast)"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={reduced ? { duration: 0 } : { duration: 0.45, delay: 0.25, ease: EASE }}
              />
            </svg>
          )}
        </motion.div>
        {version !== null && (
          <Box
            pos="absolute"
            left={-60}
            right={-60}
            bottom={-46}
            style={{ display: 'flex', justifyContent: 'center' }}
          >
            <VersionChip version={version} delay={0.5} />
          </Box>
        )}
      </Box>
    </SpotlightStage>
  );
};
