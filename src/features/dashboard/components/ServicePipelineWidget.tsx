import { t } from '@/shared/i18n/t';
import { useMemo } from 'react';
import { Button, Progress, SimpleGrid, Stack, Text, UnstyledButton, rem } from '@mantine/core';
import { IconArrowRight, IconHammer, IconPrinter, type Icon } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import type { PipelineStageCount } from '../types';
import { isJobStage, jobsLink } from '@/features/jobs/lib/jobsView';
import type { JobKind } from '@/features/jobs/types';
import { sumPipelineStages } from '@/shared/calculations';
import { DashboardSection } from './DashboardSection';

export interface ServicePipelineWidgetProps {
  repairPipeline: PipelineStageCount[];
  printPipeline: PipelineStageCount[];
}

/** The Jobs screen at this pipeline stage; a stage the Jobs screen has no filter for shows the kind. */
const stageLink = (kind: JobKind, stage: string): string =>
  jobsLink({ kind, stage: isJobStage(stage) ? stage : undefined });

/** Finished stages read as done (teal); everything else as work in hand. */
const DONE_STAGES = new Set(['ready', 'delivered']);

interface PipelineProps {
  kind: JobKind;
  title: string;
  description: string;
  icon: Icon;
  accent: string;
  unit: string;
  openLabel: string;
  stages: PipelineStageCount[];
}

const Pipeline = ({
  kind,
  title,
  description,
  icon,
  accent,
  unit,
  openLabel,
  stages,
}: PipelineProps) => {
  const navigate = useNavigate();
  const total = useMemo(() => sumPipelineStages(stages), [stages]);

  return (
    <DashboardSection
      title={title}
      description={description}
      icon={icon}
      accent={accent}
      aside={
        <Button
          variant="subtle"
          h={44}
          rightSection={<IconArrowRight size={16} />}
          onClick={() => navigate(jobsLink({ kind }))}
        >
          {openLabel}
        </Button>
      }
    >
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
        {stages.map((stage) => {
          const pct = total > 0 ? Math.round((stage.count / total) * 100) : 0;
          const tone = DONE_STAGES.has(stage.stage) ? '--dash-accent-teal' : accent;
          return (
            <UnstyledButton
              key={stage.stage}
              className="dashboard-interactive-card"
              p="sm"
              onClick={() => navigate(stageLink(kind, stage.stage))}
              aria-label={`${stage.label}: ${stage.count} ${unit}`}
              style={{
                borderRadius: 'var(--mantine-radius-default)',
                background: 'var(--bg-app)',
                minHeight: rem(44),
              }}
            >
              <Stack gap={6} justify="space-between" h="100%">
                <Text size="xs" fw={700} c="dimmed" lineClamp={2} style={{ lineHeight: 1.25 }}>
                  {stage.label}
                </Text>
                <Text
                  fz={26}
                  fw={800}
                  lh={1}
                  c={stage.count > 0 ? undefined : 'dimmed'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {stage.count}
                </Text>
                <Progress value={pct} color={`var(${tone})`} size={4} />
              </Stack>
            </UnstyledButton>
          );
        })}
      </SimpleGrid>
    </DashboardSection>
  );
};

export const ServicePipelineWidget = ({
  repairPipeline,
  printPipeline,
}: ServicePipelineWidgetProps) => (
  <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
    <Pipeline
      kind="repair"
      title={t('Repairs in the workshop')}
      description={t('Where each phone repair is right now.')}
      icon={IconHammer}
      accent="--dash-accent-orange"
      unit={t('tickets')}
      openLabel={t('Open repairs')}
      stages={repairPipeline}
    />
    <Pipeline
      kind="print"
      title={t('Print orders')}
      description={t('Mugs, t-shirts, banners and photos in progress.')}
      icon={IconPrinter}
      accent="--dash-accent-violet"
      unit={t('orders')}
      openLabel={t('Open print orders')}
      stages={printPipeline}
    />
  </SimpleGrid>
);
