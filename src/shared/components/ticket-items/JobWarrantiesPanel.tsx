import { Anchor, Box, Group, Loader, Paper, Stack, Text } from '@mantine/core';
import { IconShieldCheck } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { ClaimLauncher, WarrantyStateDot, useWarranties, validUntil } from '@/features/warranties';
import { ROUTES } from '@/constants';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { usePanelLinkState } from '@/shared/panelTrail';

export interface JobWarrantiesPanelProps {
  /** The repair job or print job whose warranties are shown. */
  job: { repairKey: string } | { printJobKey: string };
  /** The claim window is open, so the job window must not close on Escape. */
  onNestedWindowChange: (open: boolean) => void;
}

/**
 * The warranties a handed-back job's work came with, each with where it stands and, while it
 * can still be claimed, a "Start claim" button that opens the claim window right here.
 */
export const JobWarrantiesPanel = ({ job, onNestedWindowChange }: JobWarrantiesPanelProps) => {
  const navigate = useNavigate();
  const from = usePanelLinkState();
  const canView = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const warranties = useWarranties(canView ? job : null);

  if (!canView) return null;

  return (
    <Paper withBorder p="sm" bg="var(--bg-app)">
      <Stack gap="xs">
        <Group gap={6}>
          <IconShieldCheck size={16} style={{ color: 'var(--mantine-color-ok-text)' }} />
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
            {t('Warranty on this work')}
          </Text>
        </Group>
        {warranties.isLoading ? (
          <Loader size="sm" />
        ) : warranties.data === undefined || warranties.data.items.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t('None of the work on this job came with a warranty.')}
          </Text>
        ) : (
          warranties.data.items.map((warranty) => (
            <Group key={warranty.key} justify="space-between" gap="sm" wrap="wrap">
              <Box style={{ minWidth: 0, flex: 1 }}>
                <Anchor
                  component="button"
                  type="button"
                  size="sm"
                  fw={600}
                  onClick={() =>
                    navigate(`${ROUTES.WARRANTIES}?key=${warranty.key}`, { state: from })
                  }
                  style={{ textAlign: 'left' }}
                >
                  {warranty.itemName}
                </Anchor>
                <Group gap="xs">
                  <WarrantyStateDot state={warranty.state} size="xs" />
                  <Text size="xs" c="dimmed">
                    {validUntil(warranty)}
                  </Text>
                </Group>
              </Box>
              <ClaimLauncher
                warranty={warranty}
                compact
                onNestedWindowChange={onNestedWindowChange}
              />
            </Group>
          ))
        )}
      </Stack>
    </Paper>
  );
};
