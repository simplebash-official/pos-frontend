import { t } from '@/shared/i18n/t';
import { useMemo } from 'react';
import {
  Paper,
  Stack,
  Group,
  Text,
  Progress,
  SimpleGrid,
  ThemeIcon,
  Button,
  Box,
} from '@mantine/core';
import { IconHammer, IconPrinter, IconArrowRight } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { PipelineStageCount } from '../types';
import { isJobStage, jobsLink } from '@/features/jobs/lib/jobsView';
import type { JobKind } from '@/features/jobs/types';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { sumPipelineStages } from '@/shared/calculations';

export interface ServicePipelineWidgetProps {
  repairPipeline: PipelineStageCount[];
  printPipeline: PipelineStageCount[];
}

/** The Jobs screen at this pipeline stage; a stage the Jobs screen has no filter for shows the kind. */
const stageLink = (kind: JobKind, stage: string): string =>
  jobsLink({ kind, stage: isJobStage(stage) ? stage : undefined });

export const ServicePipelineWidget = ({
  repairPipeline,
  printPipeline,
}: ServicePipelineWidgetProps) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const totalRepairs = useMemo(() => sumPipelineStages(repairPipeline), [repairPipeline]);
  const totalPrints = useMemo(() => sumPipelineStages(printPipeline), [printPipeline]);

  return (
    <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
      {/* Workshop Phone Repairs Pipeline */}
      <Paper
        p={isMobile ? 'md' : 'lg'}
        withBorder
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border)',
        }}
      >
        <Stack gap="md">
          <Group justify="space-between" align="center">
            <Group gap="xs">
              <ThemeIcon color="orange" variant="light" size="lg" radius="md">
                <IconHammer size={20} />
              </ThemeIcon>
              <div>
                <Text fw={700} size="md">
                  {t('Phone Repairs Workshop')}
                </Text>
                <Text size="xs" c="dimmed">
                  {t('Live workflow pipeline across diagnosis and repair stages')}
                </Text>
              </div>
            </Group>

            <Button
              size="xs"
              variant="subtle"
              color="blue"
              rightSection={<IconArrowRight size={14} />}
              onClick={() => navigate(jobsLink({ kind: 'repair' }))}
            >
              {t('Open Board')}
            </Button>
          </Group>

          {/* Modern Connected Workflow Cards */}
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
            {repairPipeline.map((stage) => {
              const stageColor =
                stage.stage === 'ready'
                  ? 'teal'
                  : stage.stage === 'pending_approval'
                    ? 'orange'
                    : 'blue';

              const pct = totalRepairs > 0 ? Math.round((stage.count / totalRepairs) * 100) : 0;

              return (
                <Paper
                  key={stage.stage}
                  p="sm"
                  withBorder
                  bg="var(--mantine-color-body)"
                  className="dashboard-interactive-card"
                  style={{
                    borderColor: 'var(--border)',
                  }}
                  onClick={() => navigate(stageLink('repair', stage.stage))}
                >
                  <Stack gap="xs" justify="space-between" h="100%">
                    {/* Fixed Height Title Area */}
                    <Box style={{ minHeight: 34, display: 'flex', alignItems: 'center' }}>
                      <Text size="xs" fw={700} lineClamp={2} style={{ lineHeight: 1.25 }}>
                        {stage.label}
                      </Text>
                    </Box>

                    {/* Unified Metric */}
                    <div>
                      <Text
                        size="xl"
                        fw={800}
                        c={totalRepairs > 0 ? undefined : 'dimmed'}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {stage.count}
                        <Text component="span" size="xs" c="dimmed" fw={500} ml={4}>
                          {t('tickets')}
                        </Text>
                      </Text>
                    </div>

                    {/* Bottom Progress Track */}
                    <Progress value={pct} color={stageColor} size={4} radius="xl" />
                  </Stack>
                </Paper>
              );
            })}
          </SimpleGrid>
        </Stack>
      </Paper>

      {/* Print Shop Production Queue */}
      <Paper
        p={isMobile ? 'md' : 'lg'}
        withBorder
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border)',
        }}
      >
        <Stack gap="md">
          <Group justify="space-between" align="center">
            <Group gap="xs">
              <ThemeIcon color="teal" variant="light" size="lg" radius="md">
                <IconPrinter size={20} />
              </ThemeIcon>
              <div>
                <Text fw={700} size="md">
                  {t('Print Services Queue')}
                </Text>
                <Text size="xs" c="dimmed">
                  {t('Mugs, t-shirts, documents, and promotional media')}
                </Text>
              </div>
            </Group>

            <Button
              size="xs"
              variant="subtle"
              color="blue"
              rightSection={<IconArrowRight size={14} />}
              onClick={() => navigate(jobsLink({ kind: 'print' }))}
            >
              {t('View Queue')}
            </Button>
          </Group>

          {/* Modern Connected Workflow Cards */}
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
            {printPipeline.map((stage) => {
              const isDelivered = stage.stage === 'delivered';
              const stageColor = isDelivered ? 'teal' : 'blue';
              const pct = totalPrints > 0 ? Math.round((stage.count / totalPrints) * 100) : 0;

              return (
                <Paper
                  key={stage.stage}
                  p="sm"
                  withBorder
                  bg="var(--mantine-color-body)"
                  className="dashboard-interactive-card"
                  style={{
                    borderColor: 'var(--border)',
                  }}
                  onClick={() => navigate(stageLink('print', stage.stage))}
                >
                  <Stack gap="xs" justify="space-between" h="100%">
                    {/* Fixed Height Title Area */}
                    <Box style={{ minHeight: 34, display: 'flex', alignItems: 'center' }}>
                      <Text size="xs" fw={700} lineClamp={2} style={{ lineHeight: 1.25 }}>
                        {stage.label}
                      </Text>
                    </Box>

                    {/* Unified Metric */}
                    <div>
                      <Text
                        size="xl"
                        fw={800}
                        c={totalPrints > 0 ? undefined : 'dimmed'}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {stage.count}
                        <Text component="span" size="xs" c="dimmed" fw={500} ml={4}>
                          {t('orders')}
                        </Text>
                      </Text>
                    </div>

                    {/* Bottom Progress Track */}
                    <Progress value={pct} color={stageColor} size={4} radius="xl" />
                  </Stack>
                </Paper>
              );
            })}
          </SimpleGrid>
        </Stack>
      </Paper>
    </SimpleGrid>
  );
};
