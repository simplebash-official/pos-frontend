import { useState, type ReactNode } from 'react';
import { ActionIcon, Button, Drawer, Group, Text, ThemeIcon, Tooltip } from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import { IconArrowLeft } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import type { PanelBack } from '@/shared/panelTrail';
import { DRAWER_SLIDE, HOLD_WHILE_LEAVING, useMotionPresets } from '@/shared/motion';
import { DrawerScroll } from './DrawerLayout';

/** Desktop widths: xwide is wide with more room for dense tables, wide is two columns, standard one roomy column, narrow a list. Phones are always full-screen. */
export type RichDrawerWidth = 'xwide' | 'wide' | 'standard' | 'narrow';

export interface RichDrawerProps<T> {
  /** The item shown. The last one is kept while the drawer slides shut, so it does not go blank. */
  data: T | null;
  opened: boolean;
  onClose: () => void;
  /** Where the Back button leads; `null` when the panel was not opened from another one. */
  back: PanelBack | null;
  width: RichDrawerWidth;
  title: { icon: ReactNode; text: string; subtitle: string };
  /** The scrolling content. */
  children: (item: T) => ReactNode;
  /** A pinned bar under the content; render a `DrawerFooter`. */
  footer?: (item: T) => ReactNode;
  /** Custom z-index when stacking drawers (e.g. nested invoice inspection over session drawer). */
  zIndex?: number;
  /** Pass `false` while a window opened from the drawer is up, so Escape closes only that window. */
  closeOnEscape?: boolean;
  /** framer-motion slides the panel instead of Mantine. Keep it mounted to see it leave. */
  slide?: boolean;
}

/** Names the place it leads to, so it is never just an arrow to a screen reader. */
const BackButton = ({ name, onClick }: { name: string; onClick: () => void }) => {
  const isMobile = useIsMobile();
  const label = `${t('Back')}: ${name}`;
  return (
    <Tooltip label={name}>
      {isMobile ? (
        <ActionIcon variant="default" size={44} aria-label={label} onClick={onClick}>
          <IconArrowLeft size={20} />
        </ActionIcon>
      ) : (
        <Button
          variant="default"
          size="sm"
          leftSection={<IconArrowLeft size={16} />}
          aria-label={label}
          onClick={onClick}
          style={{ flexShrink: 0 }}
        >
          {t('Back')}
        </Button>
      )}
    </Tooltip>
  );
};

/**
 * The shell every right-hand detail drawer shares: header with an icon, text and subtitle,
 * an app-coloured canvas that scrolls, and an optional pinned footer. See `global.css`
 * (`.rich-drawer-*`) for the width and layout rules.
 */
export const RichDrawer = <T,>({
  data,
  opened,
  onClose,
  back,
  width,
  title,
  children,
  footer,
  zIndex,
  closeOnEscape,
  slide,
}: RichDrawerProps<T>) => {
  const isMobile = useIsMobile();
  const { reduced } = useMotionPresets();
  // A drawer first rendered already open would not animate, so it opens one render later.
  const mounted = useMounted();
  const [cached, setCached] = useState<T | null>(data);
  if (data !== null && data !== cached) setCached(data);
  const item = data !== null ? data : cached;

  // Kept while the drawer slides shut, like the item, so the title does not jump.
  const backName = back === null ? null : back.name;
  const [shownBack, setShownBack] = useState(backName);
  if (opened && backName !== shownBack) setShownBack(backName);

  const heading = (
    <Group gap="xs" wrap="nowrap">
      {shownBack !== null && <BackButton name={shownBack} onClick={() => back?.onBack()} />}
      <ThemeIcon color="brand" variant="light" size="lg" style={{ flexShrink: 0 }}>
        {title.icon}
      </ThemeIcon>
      <div style={{ minWidth: 0 }}>
        <Text fw={800} size="md">
          {title.text}
        </Text>
        <Text size="xs" c="dimmed">
          {title.subtitle}
        </Text>
      </div>
    </Group>
  );

  const content = item !== null && (
    <>
      <DrawerScroll>{children(item)}</DrawerScroll>
      {footer?.(item)}
    </>
  );

  const shared = {
    onClose,
    position: 'right' as const,
    zIndex,
    closeOnEscape,
    size: isMobile ? '100%' : 'md',
    classNames: { content: `rich-drawer rich-drawer--${width}` },
  };

  if (!slide) {
    return (
      <Drawer {...shared} opened={opened} title={heading}>
        {content}
      </Drawer>
    );
  }

  return (
    <Drawer
      {...shared}
      opened={opened && mounted}
      withCloseButton={false}
      transitionProps={HOLD_WHILE_LEAVING}
      // The panel you see is the moving box below (see `.rich-drawer-slide`).
      styles={{ body: { height: '100%' } }}
    >
      <motion.div
        className="rich-drawer-slide"
        // Nothing on a leaving panel can be pressed again.
        inert={!opened}
        variants={DRAWER_SLIDE}
        initial={reduced ? false : 'hidden'}
        animate={reduced || opened ? 'shown' : 'closed'}
      >
        <Drawer.Header>
          <Drawer.Title>{heading}</Drawer.Title>
          <Drawer.CloseButton aria-label={t('Close')} />
        </Drawer.Header>
        <div className="rich-drawer-slide-body">{content}</div>
      </motion.div>
    </Drawer>
  );
};
