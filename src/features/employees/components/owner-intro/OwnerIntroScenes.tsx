import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Box, Group, Text, ThemeIcon, rem } from '@mantine/core';
import {
  IconCoin,
  IconDeviceMobile,
  IconPhone,
  IconPointerFilled,
  IconPrinter,
  IconReceipt2,
  IconShieldCheck,
  IconTool,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SpotlightFloat, SpotlightStage } from '@/shared/components/spotlight';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatMoney } from '@/shared/lib/money';
import { AnimatedNumber, EASE, SPRING, useMotionPresets } from '@/shared/motion';
import { formatPhone } from '@/shared/lib/phone';

const STAGE_HEIGHT = 232;

/** Up to two letters for an avatar, or nothing when the name has none. */
const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter((word) => word !== '')
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');

const Avatar = ({ name, size }: { name: string; size: number }) => {
  const initials = initialsOf(name);
  return (
    <Box
      style={{
        width: rem(size),
        height: rem(size),
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        borderRadius: '50%',
        background: 'var(--mantine-primary-color-filled)',
        color: 'var(--mantine-primary-color-contrast)',
        fontSize: size * 0.4,
        fontWeight: 700,
      }}
    >
      {initials === '' ? <IconUser size={size * 0.5} /> : initials}
    </Box>
  );
};

/** A small app icon far behind the scene, blurred for depth. */
const FarTile = ({
  icon,
  style,
  delay,
}: {
  icon: ReactNode;
  style: CSSProperties;
  delay: number;
}) => (
  <SpotlightFloat
    far
    enter="pop"
    delay={delay}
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

/** Phones get the scene a little smaller so its side chips stay on screen. */
const SceneBox = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  return (
    <Box pos="relative" style={{ transform: isMobile ? 'scale(0.86)' : undefined }}>
      {children}
    </Box>
  );
};

const Label = ({ children }: { children: ReactNode }) => (
  <Text fz={10} fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.06em' }}>
    {children}
  </Text>
);

/**
 * Step 1: a repair ticket where a cursor picks "You" as the technician, then the profit
 * lands with the owner and no commission is taken.
 */
export const TechnicianScene = ({ name }: { name: string }) => {
  const { reduced } = useMotionPresets();
  // 0: nobody picked · 1: you are picked · 2: the chips arrive · 3: the profit counts up.
  const [phase, setPhase] = useState(reduced ? 3 : 0);
  useEffect(() => {
    if (reduced) return undefined;
    const timers = [
      setTimeout(() => setPhase(1), 1750),
      setTimeout(() => setPhase(2), 2050),
      setTimeout(() => setPhase(3), 2300),
    ];
    return () => timers.forEach(clearTimeout);
  }, [reduced]);

  return (
    <SpotlightStage variant="fade" height={STAGE_HEIGHT} grid sparkles>
      <FarTile icon={<IconPrinter size={18} />} style={{ left: '9%', top: '16%' }} delay={0.3} />
      <FarTile
        icon={<IconDeviceMobile size={18} />}
        style={{ right: '10%', bottom: '14%' }}
        delay={0.4}
      />
      <FarTile icon={<IconTool size={16} />} style={{ right: '16%', top: '10%' }} delay={0.5} />

      <SceneBox>
        <SpotlightFloat enter="rise" bob={3} bobDuration={6}>
          <div
            className="spotlight-card"
            style={{ width: rem(264), padding: rem(14), position: 'relative' }}
          >
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Group gap={8} wrap="nowrap">
                <ThemeIcon variant="light" size={30}>
                  <IconTool size={16} />
                </ThemeIcon>
                <div>
                  <Text size="xs" fw={700} c="var(--text-primary)">
                    iPhone 13
                  </Text>
                  <Text fz={11} c="dimmed">
                    {t('Screen replacement')}
                  </Text>
                </div>
              </Group>
              <Group gap={5} wrap="nowrap">
                <Box
                  w={7}
                  h={7}
                  style={{ borderRadius: '50%', background: 'var(--mantine-color-busy-text)' }}
                />
                <Text fz={11} fw={600} c="var(--mantine-color-busy-text)">
                  {t('In Repair')}
                </Text>
              </Group>
            </Group>

            <Box my={12} h={1} style={{ background: 'var(--border)' }} />

            <Label>{t('Technician')}</Label>
            <Box mt={6} h={34} pos="relative">
              <AnimatePresence mode="popLayout" initial={false}>
                {phase >= 1 ? (
                  <motion.div
                    key="you"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={reduced ? { duration: 0 } : SPRING}
                    style={{ display: 'inline-block', transformOrigin: 'left center' }}
                  >
                    <span
                      className="spotlight-chip"
                      style={{
                        padding: rem('4px 12px 4px 4px'),
                        borderColor: 'var(--mantine-primary-color-filled)',
                        background: 'var(--mantine-primary-color-light)',
                      }}
                    >
                      <Avatar name={name} size={24} />
                      {t('You')}
                      <Text span fz={11} c="dimmed" fw={500}>
                        · {t('Owner')}
                      </Text>
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="nobody"
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.15 }}
                    style={{ display: 'inline-block' }}
                  >
                    <span
                      className="spotlight-chip"
                      style={{
                        borderStyle: 'dashed',
                        boxShadow: 'none',
                        color: 'var(--text-muted)',
                        background: 'transparent',
                        padding: rem('8px 14px'),
                      }}
                    >
                      {t('Choose who does this job')}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {!reduced && (
                // The pointer glides in, clicks the field and leaves.
                <motion.div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    left: rem(74),
                    top: rem(12),
                    zIndex: 2,
                    pointerEvents: 'none',
                  }}
                  initial={{ x: 130, y: 70, opacity: 0, scale: 1 }}
                  animate={{
                    x: [130, 0, 0, 0, 30],
                    y: [70, 0, 0, 0, 22],
                    opacity: [0, 1, 1, 1, 0],
                    scale: [1, 1, 0.82, 1, 1],
                  }}
                  transition={{
                    duration: 2,
                    delay: 0.45,
                    times: [0, 0.5, 0.62, 0.72, 1],
                    ease: EASE,
                  }}
                >
                  <motion.span
                    style={{
                      position: 'absolute',
                      left: rem(-10),
                      top: rem(-10),
                      width: rem(22),
                      height: rem(22),
                      borderRadius: '50%',
                      background: 'var(--mantine-primary-color-filled)',
                    }}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: [0, 0.45, 0], scale: [0, 1.8, 2.4] }}
                    transition={{ duration: 0.55, delay: 0.45 + 2 * 0.62 }}
                  />
                  <IconPointerFilled
                    size={22}
                    style={{
                      color: 'var(--text-primary)',
                      filter: 'drop-shadow(0 2px 3px var(--shadow-color))',
                      transform: 'rotate(-12deg)',
                    }}
                  />
                </motion.div>
              )}
            </Box>
          </div>
        </SpotlightFloat>

        {phase >= 2 && (
          <>
            <SpotlightFloat
              enter="right"
              bob={5}
              bobDuration={4.2}
              style={{ position: 'absolute', right: rem(-74), top: rem(58) }}
            >
              <span className="spotlight-chip" style={{ padding: rem('6px 12px 6px 6px') }}>
                <ThemeIcon variant="light" color="ok" size={26} radius="xl">
                  <IconCoin size={15} />
                </ThemeIcon>
                <span>
                  <Text fz={10} c="dimmed" fw={600} lh={1.1}>
                    {t('Profit')}
                  </Text>
                  <Text fz={13} fw={800} c="ok" lh={1.2}>
                    <AnimatedNumber
                      value={phase >= 3 ? 100 : 0}
                      format={(value) => `${Math.round(value)}%`}
                      duration={0.9}
                    />{' '}
                    {t('yours')}
                  </Text>
                </span>
              </span>
            </SpotlightFloat>
            <SpotlightFloat
              enter="left"
              delay={0.15}
              bob={4}
              bobDuration={4.8}
              style={{ position: 'absolute', left: rem(-72), bottom: rem(-18) }}
            >
              <span className="spotlight-chip">
                <IconReceipt2 size={15} style={{ color: 'var(--text-secondary)' }} />
                {t('Commission')}
                <Text span fz={12} fw={800} c="var(--text-primary)">
                  {formatMoney(0)}
                </Text>
              </span>
            </SpotlightFloat>
          </>
        )}
      </SceneBox>
    </SpotlightStage>
  );
};

const PlaceholderRow = ({ widths }: { widths: [number, number] }) => (
  <Group gap={10} wrap="nowrap" style={{ opacity: 0.55 }}>
    <Box
      w={30}
      h={30}
      style={{ borderRadius: '50%', background: 'var(--bg-active)', flexShrink: 0 }}
    />
    <div style={{ flex: 1 }}>
      <Box h={8} w={widths[0]} style={{ borderRadius: rem(4), background: 'var(--bg-active)' }} />
      <Box
        mt={6}
        h={6}
        w={widths[1]}
        style={{ borderRadius: rem(4), background: 'var(--bg-active)' }}
      />
    </div>
  </Group>
);

/** Step 2: your own row joins the staff list, with the phone number as it is typed. */
export const ProfileScene = ({ name, phone }: { name: string; phone: string }) => {
  const { reduced } = useMotionPresets();
  const [joined, setJoined] = useState(reduced);
  useEffect(() => {
    if (reduced) return undefined;
    const timer = setTimeout(() => setJoined(true), 450);
    return () => clearTimeout(timer);
  }, [reduced]);
  const typed = formatPhone(phone.trim());
  const layout = reduced ? { duration: 0 } : SPRING;

  return (
    <SpotlightStage variant="fade" height={STAGE_HEIGHT} grid sparkles>
      <FarTile icon={<IconUsers size={18} />} style={{ left: '10%', top: '18%' }} delay={0.3} />
      <FarTile icon={<IconPhone size={16} />} style={{ right: '12%', top: '14%' }} delay={0.4} />

      <SceneBox>
        <SpotlightFloat enter="rise" bob={3} bobDuration={6}>
          <div className="spotlight-card" style={{ width: rem(272), padding: rem(14) }}>
            <Group justify="space-between" mb={10}>
              <Label>{t('Your staff')}</Label>
              <IconUsers size={14} style={{ color: 'var(--text-muted)' }} />
            </Group>
            <motion.div layout transition={layout} style={{ display: 'grid', gap: rem(10) }}>
              <AnimatePresence initial={false}>
                {joined && (
                  <motion.div
                    key="you"
                    layout
                    initial={{ opacity: 0, y: -14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={layout}
                    style={{
                      padding: rem(8),
                      margin: rem(-8),
                      marginBottom: 0,
                      borderRadius: 'var(--mantine-radius-default)',
                      background: 'var(--mantine-primary-color-light)',
                      border: '1px solid var(--mantine-primary-color-light-hover)',
                    }}
                  >
                    <Group gap={10} wrap="nowrap">
                      <Avatar name={name} size={30} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <Group gap={6} wrap="nowrap">
                          <Text size="xs" fw={700} c="var(--text-primary)" truncate>
                            {name === '' ? t('You') : name}
                          </Text>
                          <Text fz={10} fw={700} c="var(--mantine-primary-color-filled)">
                            {t('Owner')}
                          </Text>
                        </Group>
                        <Group gap={4} wrap="nowrap">
                          <IconPhone size={11} style={{ color: 'var(--text-muted)' }} />
                          <Text
                            fz={11}
                            c={typed === '' ? 'var(--text-muted)' : 'var(--text-secondary)'}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {typed === '' ? '07X XXX XXXX' : typed}
                          </Text>
                        </Group>
                      </div>
                    </Group>
                  </motion.div>
                )}
              </AnimatePresence>
              <motion.div layout transition={layout}>
                <PlaceholderRow widths={[110, 70]} />
              </motion.div>
              <motion.div layout transition={layout}>
                <PlaceholderRow widths={[86, 96]} />
              </motion.div>
            </motion.div>
          </div>
        </SpotlightFloat>

        <SpotlightFloat
          enter="right"
          delay={0.7}
          bob={4}
          bobDuration={4.6}
          style={{ position: 'absolute', right: rem(-64), bottom: rem(-16) }}
        >
          <span className="spotlight-chip">
            <IconShieldCheck size={15} style={{ color: 'var(--mantine-color-ok-text)' }} />
            {t('Only on your staff profile')}
          </span>
        </SpotlightFloat>
      </SceneBox>
    </SpotlightStage>
  );
};

/** Done: a tick draws itself while two rings ripple out. */
export const JoinedScene = ({ name }: { name: string }) => {
  const { reduced } = useMotionPresets();
  return (
    <SpotlightStage variant="fade" height={STAGE_HEIGHT} grid sparkles>
      <Box pos="relative" w={96} h={96}>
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
        <motion.div
          initial={reduced ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 16 }}
          style={{
            width: rem(96),
            height: rem(96),
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--mantine-primary-color-filled)',
            boxShadow: '0 18px 40px -12px var(--mantine-primary-color-filled)',
          }}
        >
          <svg width="46" height="46" viewBox="0 0 24 24" fill="none" aria-hidden>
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
        </motion.div>
        {/* Centred by flex: the float animates its own transform. */}
        <Box
          pos="absolute"
          left={0}
          right={0}
          bottom={-48}
          style={{ display: 'flex', justifyContent: 'center' }}
        >
          <SpotlightFloat enter="rise" delay={0.55}>
            <span className="spotlight-chip" style={{ padding: rem('4px 12px 4px 4px') }}>
              <Avatar name={name} size={22} />
              {t('Me')}
              {name === '' ? '' : ` (${name})`}
            </span>
          </SpotlightFloat>
        </Box>
      </Box>
    </SpotlightStage>
  );
};
