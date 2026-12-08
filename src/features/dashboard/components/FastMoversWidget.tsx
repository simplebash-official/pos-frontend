import { t } from '@/shared/i18n/t';
import { Box, Button, Group, Stack, Text } from '@mantine/core';
import { IconArrowRight, IconFlame } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import type { FastMovingItem } from '../types';
import { formatMoney } from '@/shared/lib/money';
import { ROUTES } from '@/constants/routes';
import { DashboardSection } from './DashboardSection';

export interface FastMoversWidgetProps {
  items: FastMovingItem[];
}

const isLow = (item: FastMovingItem): boolean =>
  item.remainingStock !== null &&
  item.minThreshold !== null &&
  item.remainingStock <= item.minThreshold;

export const FastMoversWidget = ({ items }: FastMoversWidgetProps) => {
  const navigate = useNavigate();
  return (
    <DashboardSection
      title={t('Best sellers today')}
      description={t('What sold most at the counter, and what is left on the shelf.')}
      icon={IconFlame}
      accent="--dash-accent-orange"
      aside={
        <Button
          variant="subtle"
          h={44}
          rightSection={<IconArrowRight size={16} />}
          onClick={() => navigate(ROUTES.INVENTORY)}
        >
          {t('Inventory')}
        </Button>
      }
    >
      {items.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t('Products sold at the counter today will show here.')}
        </Text>
      ) : (
        <Stack gap="xs">
          {items.map((item, index) => (
            <Group
              key={item.productId}
              justify="space-between"
              wrap="nowrap"
              gap="sm"
              p="sm"
              style={{ borderRadius: 'var(--mantine-radius-default)', background: 'var(--bg-app)' }}
            >
              <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                <Text
                  fw={800}
                  size="sm"
                  c="var(--dash-accent-orange)"
                  w={24}
                  ta="center"
                  style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                >
                  {index + 1}
                </Text>
                <Box style={{ minWidth: 0 }}>
                  <Text fw={700} size="sm" truncate>
                    {item.name}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {item.category === null ? '' : `${item.category} · `}
                    {formatMoney(item.sellingPriceCents)}
                  </Text>
                </Box>
              </Group>
              <Box ta="right" style={{ flexShrink: 0 }}>
                <Text size="sm" fw={800} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {item.soldTodayUnits} {t('sold')}
                </Text>
                {item.remainingStock !== null && (
                  <Text
                    size="xs"
                    fw={isLow(item) ? 700 : 400}
                    c={isLow(item) ? 'var(--plan-soon)' : 'dimmed'}
                  >
                    {item.remainingStock} {t('left')}
                  </Text>
                )}
              </Box>
            </Group>
          ))}
        </Stack>
      )}
    </DashboardSection>
  );
};
