import { Tooltip, UnstyledButton, rem } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';

export interface InfoHintProps {
  /** What is explained, already translated; screen readers hear "About Profit". */
  label: string;
  /** One or two short, plain sentences, already translated. */
  text: string;
}

/**
 * The app's one "i" mark: a small circle that explains the words beside it. It opens on hover, on
 * keyboard focus and on a tap. Its click stays here, so it can sit on something clickable.
 */
export const InfoHint = ({ label, text }: InfoHintProps) => (
  <Tooltip label={text} multiline maw={rem(280)} events={{ hover: true, focus: true, touch: true }}>
    <UnstyledButton
      className="info-hint"
      aria-label={`${t('About')} ${label}`}
      onClick={(event) => event.stopPropagation()}
    >
      <IconInfoCircle size={14} />
    </UnstyledButton>
  </Tooltip>
);
