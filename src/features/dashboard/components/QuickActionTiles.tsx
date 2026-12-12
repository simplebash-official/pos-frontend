import { Box, Kbd, SimpleGrid, Text, rem } from '@mantine/core';
import { IconPackageImport, IconPrinter, IconReceipt, IconTool } from '@tabler/icons-react';
import type { Icon } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { newJobLink } from '@/features/jobs/lib/jobsView';
import { t } from '@/shared/i18n/t';
import { getActionShortcut } from '@/shared/lib/shortcuts';

interface Tile {
  key: string;
  label: string;
  hint: string;
  icon: Icon;
  /** A `--dash-accent-*` token for the icon. */
  accent: string;
  to: string;
  primary: boolean;
}

const TILES: Tile[] = [
  {
    key: 'sale',
    label: 'New sale',
    hint: 'Start a bill',
    icon: IconReceipt,
    accent: '--dash-on-primary',
    to: ROUTES.BILLING,
    primary: true,
  },
  {
    key: 'repair',
    label: 'Check in a repair',
    hint: 'Take in a device',
    icon: IconTool,
    accent: '--dash-accent-orange',
    to: newJobLink('repair'),
    primary: false,
  },
  {
    key: 'print',
    label: 'New print job',
    hint: 'Photos, mugs and more',
    icon: IconPrinter,
    accent: '--dash-accent-teal',
    to: newJobLink('print'),
    primary: false,
  },
  {
    key: 'stock',
    label: 'Receive stock',
    hint: 'Add what arrived',
    icon: IconPackageImport,
    accent: '--dash-accent-violet',
    to: ROUTES.INVENTORY,
    primary: false,
  },
];

/** The four things a shop starts most often, as large tiles; New sale is the main one. */
export const QuickActionTiles = ({ besideGoal }: { besideGoal: boolean }) => {
  const navigate = useNavigate();
  return (
    <SimpleGrid
      h="100%"
      // One column while the tiles sit next to the goal card (see .dash-top).
      cols={besideGoal ? { base: 2, sm: 1, lg: 4 } : { base: 2, md: 4 }}
      spacing={{ base: 'sm', sm: 'md' }}
    >
      {TILES.map((tile) => {
        const TileIcon = tile.icon;
        return (
          <Box
            key={tile.key}
            component="button"
            type="button"
            className="dash-card dash-tile"
            data-primary={tile.primary ? true : undefined}
            onClick={() => navigate(tile.to)}
            style={{ borderRadius: 'var(--mantine-radius-default)' }}
          >
            <Box
              aria-hidden
              style={{
                width: rem(44),
                height: rem(44),
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 'var(--mantine-radius-default)',
                color: `var(${tile.accent})`,
                background: tile.primary
                  ? 'color-mix(in srgb, var(--dash-on-primary) 20%, transparent)'
                  : `color-mix(in srgb, var(${tile.accent}) 14%, transparent)`,
              }}
            >
              <TileIcon size={22} stroke={1.8} />
            </Box>
            <Box style={{ minWidth: 0 }}>
              <Text fw={700} size="md" lh={1.25}>
                {t(tile.label)}
                {tile.primary && (
                  <Kbd visibleFrom="sm" ml={6} size="xs">
                    {getActionShortcut('completeCheckout').formattedPrimary}
                  </Kbd>
                )}
              </Text>
              <Text size="xs" mt={2} c={tile.primary ? 'var(--dash-on-primary-soft)' : 'dimmed'}>
                {t(tile.hint)}
              </Text>
            </Box>
          </Box>
        );
      })}
    </SimpleGrid>
  );
};
