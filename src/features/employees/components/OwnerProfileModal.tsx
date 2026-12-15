import { useCallback, useEffect, useEffectEvent, useId, useState } from 'react';
import { ActionIcon, Alert, Button, Group, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import {
  IconAlertCircle,
  IconArrowLeft,
  IconBolt,
  IconCoin,
  IconPhone,
  IconSparkles,
  IconUserCheck,
} from '@tabler/icons-react';
import {
  SpotlightFeatureList,
  SpotlightModal,
  SpotlightNextButton,
} from '@/shared/components/spotlight';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import type { ApiError } from '@/shared/types/common';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { useCreateOwnerProfile } from '../hooks/useEmployees';
import type { Employee } from '../types';
import { JoinedScene, ProfileScene, TechnicianScene } from './owner-intro/OwnerIntroScenes';

export interface OwnerProfileModalProps {
  opened: boolean;
  onClose: () => void;
  /** Called with the new profile as soon as it was saved (the window then shows a short "done"). */
  onCreated: (employee: Employee) => void;
}

/** Same letters the server accepts in a phone number. */
const PHONE_PATTERN = /^[0-9+\s-]{9,15}$/;

/** How long the "done" step stays before the window closes by itself. */
const DONE_MS = 2200;

const STEP_COUNT = 2;
type Step = 0 | 1 | 2;

/**
 * Lets the shop owner add themselves as someone who does repair and print jobs: what it means,
 * then their phone number, then a short "you're on the team".
 */
export const OwnerProfileModal = ({ opened, onClose, onCreated }: OwnerProfileModalProps) => {
  const isMobile = useIsMobile();
  const user = useAppSelector(selectAuthUser);
  const name = user === null ? '' : user.name;
  const createProfile = useCreateOwnerProfile();
  const formId = useId();
  const [step, setStep] = useState<Step>(0);
  const [failure, setFailure] = useState<string | null>(null);
  // Every opening starts at the first step (worked out while rendering, not after paint).
  const [seenOpen, setSeenOpen] = useState(opened);
  if (seenOpen !== opened) {
    setSeenOpen(opened);
    if (opened) {
      setStep(0);
      setFailure(null);
    }
  }

  const form = useForm({
    initialValues: { phone: '' },
    validate: {
      phone: (value) =>
        PHONE_PATTERN.test(value.trim()) ? null : t('Enter a phone number, like 0771234567.'),
    },
  });

  // The window around this one re-renders often (and hands a new `onClose` each time); the
  // timer must not restart with it.
  const closeWhenDone = useEffectEvent(onClose);
  useEffect(() => {
    if (!opened || step !== 2) return undefined;
    const timer = setTimeout(closeWhenDone, DONE_MS);
    return () => clearTimeout(timer);
  }, [opened, step]);

  // Desktop only: on a phone the keyboard would cover the picture.
  const focusOnMount = useCallback(
    (node: HTMLInputElement | null) => {
      if (node !== null && !isMobile) node.focus();
    },
    [isMobile]
  );

  const submit = async (values: { phone: string }) => {
    setFailure(null);
    try {
      const employee = await createProfile.mutateAsync({ phone: values.phone.trim() });
      onCreated(employee);
      setStep(2);
    } catch (error) {
      setFailure((error as ApiError).message);
    }
  };

  const buttonHeight = isMobile ? 44 : undefined;

  const screens = {
    0: {
      stage: <TechnicianScene name={name} />,
      eyebrow: (
        <>
          <IconSparkles size={13} />
          {t('One-time setup')}
        </>
      ),
      title: t('Do the repairs yourself?'),
      description: t(
        'Add yourself as a technician, then pick yourself on repair and print jobs like any of your staff.'
      ),
      body: (
        <SpotlightFeatureList
          items={[
            {
              icon: <IconUserCheck size={20} />,
              title: t('Pick yourself on any job'),
              description: t('Repairs and print jobs, from the same list as your staff.'),
            },
            {
              icon: <IconCoin size={20} />,
              title: t('Keep the whole profit'),
              description: t('No commission is paid to you.'),
            },
            {
              icon: <IconBolt size={20} />,
              title: t('Takes a few seconds'),
              description: t('You do this only once.'),
            },
          ]}
        />
      ),
      actions: (
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <Button variant="default" size="md" h={buttonHeight} onClick={onClose}>
            {t('Not now')}
          </Button>
          <SpotlightNextButton h={buttonHeight} onClick={() => setStep(1)}>
            {t('Continue')}
          </SpotlightNextButton>
        </Group>
      ),
    },
    1: {
      stage: <ProfileScene name={name} phone={form.values.phone} />,
      eyebrow: t('Last step'),
      title: t('One last thing'),
      description: t('Every staff profile has a phone number. It is shown only on your profile.'),
      body: (
        <form
          id={formId}
          style={{ width: '100%' }}
          onSubmit={(event) => {
            // This window sits inside the ticket window; its submit must not save the ticket too.
            event.stopPropagation();
            void form.onSubmit(submit)(event);
          }}
        >
          <TextInput
            ref={focusOnMount}
            label={t('Your phone number')}
            placeholder={t('e.g. 0771234567')}
            leftSection={<IconPhone size={18} />}
            size="md"
            inputMode="tel"
            autoComplete="tel"
            required
            {...form.getInputProps('phone')}
          />
          {failure !== null && (
            <Alert
              mt="sm"
              color="error"
              variant="light"
              icon={<IconAlertCircle size={18} />}
              role="alert"
            >
              {failure}
            </Alert>
          )}
        </form>
      ),
      actions: (
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <ActionIcon
            variant="default"
            size={isMobile ? 44 : 42}
            onClick={() => setStep(0)}
            disabled={createProfile.isPending}
            aria-label={t('Back')}
          >
            <IconArrowLeft size={18} />
          </ActionIcon>
          <SpotlightNextButton
            type="submit"
            form={formId}
            h={buttonHeight}
            loading={createProfile.isPending}
          >
            {t('Add me')}
          </SpotlightNextButton>
        </Group>
      ),
    },
    2: {
      stage: <JoinedScene name={name} />,
      eyebrow: undefined,
      title: t("You're on the team!"),
      description: t('You are picked for this job. Next time, choose "Me" from the list.'),
      body: undefined,
      actions: (
        <Group justify="flex-end">
          <Button size="md" h={buttonHeight} onClick={onClose}>
            {t('Done')}
          </Button>
        </Group>
      ),
    },
  }[step];

  return (
    <SpotlightModal
      opened={opened}
      onClose={onClose}
      // Cleared once it is gone, so the typed number does not vanish while the window leaves.
      onClosed={form.reset}
      layout="stacked"
      zIndex={400}
      steps={{ current: step, count: STEP_COUNT }}
      stage={screens.stage}
      eyebrow={screens.eyebrow}
      title={screens.title}
      description={screens.description}
      actions={screens.actions}
    >
      {screens.body}
    </SpotlightModal>
  );
};
