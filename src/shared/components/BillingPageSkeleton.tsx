import { Grid, Paper, Skeleton, Stack } from '@mantine/core';
import { useLayoutTier } from '@/shared/hooks/useResponsive';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { layoutForTier } from '@/features/billing/lib/billingLayout';

const FILL: React.CSSProperties = { height: '100%', minHeight: 0 };

const RegionPlaceholder = () => (
  <Paper p="md" h="100%" withBorder>
    <Stack gap="sm">
      <Skeleton height={36} />
      <Skeleton height={20} width="70%" />
      <Skeleton height={80} />
      <Skeleton height={80} />
      <Skeleton height={80} />
    </Stack>
  </Paper>
);

/**
 * Mirrors the billing layout (Counter, the chooser, or `BillingRegions`' tier-based column
 * spans) with placeholder content, so the `Suspense` fallback for the billing route doesn't jump
 * from a generic list-shaped skeleton to the real layout once the lazy chunk resolves.
 */
export const BillingPageSkeleton = () => {
  const tier = useLayoutTier();
  const layout = layoutForTier(tier, useAppSelector(selectAuthUser)?.preferences?.billingLayout);

  if (layout === 'choose') {
    return <Paper h="100%" withBorder />;
  }

  if (layout === 'counter') {
    return (
      <Grid h="100%" styles={{ inner: { height: '100%' } }}>
        <Grid.Col span={9} style={FILL}>
          <Stack gap="xs" h="100%">
            <Skeleton height={62} />
            <Skeleton height={56} />
            <Paper p="md" withBorder style={{ flex: 1 }}>
              <Stack gap="sm">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} height={36} />
                ))}
              </Stack>
            </Paper>
          </Stack>
        </Grid.Col>
        <Grid.Col span={3} style={FILL}>
          <RegionPlaceholder />
        </Grid.Col>
      </Grid>
    );
  }

  if (tier === 'desktop') {
    return (
      <Grid h="100%" styles={{ inner: { height: '100%' } }}>
        <Grid.Col span={5} style={FILL}>
          <RegionPlaceholder />
        </Grid.Col>
        <Grid.Col span={4} style={FILL}>
          <RegionPlaceholder />
        </Grid.Col>
        <Grid.Col span={3} style={FILL}>
          <RegionPlaceholder />
        </Grid.Col>
      </Grid>
    );
  }

  if (tier === 'tablet') {
    return (
      <Grid h="100%" styles={{ inner: { height: '100%' } }}>
        <Grid.Col span={7} style={FILL}>
          <RegionPlaceholder />
        </Grid.Col>
        <Grid.Col span={5} style={FILL}>
          <RegionPlaceholder />
        </Grid.Col>
      </Grid>
    );
  }

  return (
    <div style={{ height: '100%' }}>
      <RegionPlaceholder />
    </div>
  );
};
