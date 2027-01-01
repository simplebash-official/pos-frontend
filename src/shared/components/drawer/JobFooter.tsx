import type { ReactNode } from 'react';
import { Button, Group, Stack, Tooltip, rem } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useIsMobile } from '@/shared/hooks/useResponsive';

/** A small footer action: a word and what it does. */
export interface FooterAction {
  id: string;
  label: string;
  onClick: () => void;
}

export interface FooterMainProps {
  label: string;
  icon: ReactNode;
  /** Which side of the word the icon sits on; a forward arrow reads best on the right. */
  iconSide: 'left' | 'right';
  /** A Mantine colour; the next status' colour for a ticket. */
  color: string;
  onClick: () => void;
  loading?: boolean;
  /** When set the button is disabled and this says why, in a tooltip. */
  blockedMessage?: string;
  /** The `data-log-id` the click log uses. */
  logId?: string;
}

/** The one filled action of a footer. Full width and 44px on a phone. */
export const FooterMain = ({
  label,
  icon,
  iconSide,
  color,
  onClick,
  loading,
  blockedMessage,
  logId,
}: FooterMainProps) => {
  const isMobile = useIsMobile();
  const blocked = blockedMessage !== undefined;
  return (
    <Tooltip label={blockedMessage ?? ''} disabled={!blocked} withArrow>
      {/* The span lets the tooltip show on a disabled button. */}
      <span style={isMobile ? { display: 'block' } : undefined}>
        <Button
          variant="filled"
          color={color}
          autoContrast
          size="sm"
          h={isMobile ? 44 : undefined}
          px="xl"
          miw={isMobile ? undefined : 140}
          fw={600}
          fullWidth={isMobile}
          disabled={blocked}
          loading={loading}
          leftSection={iconSide === 'left' ? icon : undefined}
          rightSection={iconSide === 'right' ? icon : undefined}
          onClick={onClick}
          data-log-id={logId}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );
};

/** An outlined footer button. On a phone it is a tall cell that wraps its label. */
const FooterTool = ({ label, onClick }: Omit<FooterAction, 'id'>) => {
  const isMobile = useIsMobile();
  if (!isMobile) {
    return (
      <Button variant="default" size="sm" onClick={onClick}>
        {label}
      </Button>
    );
  }
  return (
    <Button
      variant="light"
      color="idle"
      fullWidth
      onClick={onClick}
      styles={{
        root: { height: 'auto', minHeight: rem(52), padding: rem('8px 4px') },
        label: {
          height: 'auto',
          overflow: 'visible',
          whiteSpace: 'normal',
          textAlign: 'center',
          lineHeight: 1.2,
          fontSize: rem(12),
        },
      }}
    >
      {label}
    </Button>
  );
};

export interface FooterDangerProps {
  label: string;
  onClick: () => void;
  /** When set the button is disabled and this says why, in a tooltip. */
  blockedMessage: string | null;
  logId: string;
}

/** The red action at the left of the tools; as tall as they are on a phone. */
export const FooterDanger = ({ label, onClick, blockedMessage, logId }: FooterDangerProps) => {
  const isMobile = useIsMobile();
  const blocked = blockedMessage !== null;
  return (
    <Tooltip
      label={blockedMessage}
      disabled={!blocked}
      withArrow
      multiline
      maw={rem(280)}
      events={{ hover: true, focus: true, touch: true }}
    >
      {/* The span lets the tooltip show on a disabled button. */}
      <span style={isMobile ? { display: 'flex' } : undefined}>
        <Button
          variant="light"
          color="error"
          size="sm"
          mih={isMobile ? 52 : undefined}
          px={isMobile ? 'xs' : undefined}
          fullWidth={isMobile}
          disabled={blocked}
          leftSection={<IconTrash size={16} />}
          onClick={onClick}
          data-log-id={logId}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );
};

export interface JobFooterProps {
  /** The destructive action, a `FooterDanger`, or `null` for someone who may not use it. */
  danger: ReactNode;
  /** Quiet actions, for example Edit and Print invoice. */
  tools: FooterAction[];
  /** The filled next step, a `FooterMain`, or `null` when there is none. */
  main: ReactNode;
}

/**
 * The pinned bar of a ticket panel. Desktop: outlined tools at the left, the filled main action
 * at the right. Phone: the main action across the top, the tools in equal cells below. The
 * header's cross closes the panel, so there is no Close here.
 */
export const JobFooter = ({ danger, tools, main }: JobFooterProps) => {
  const isMobile = useIsMobile();
  const cells = tools.length + (danger === null ? 0 : 1);

  if (isMobile) {
    return (
      <Stack gap="xs" className="rich-drawer-footer job-footer-phone">
        {main}
        {cells > 0 && (
          <div
            className="job-footer-grid"
            style={{ gridTemplateColumns: `repeat(${cells}, minmax(0, 1fr))` }}
          >
            {danger}
            {tools.map((tool) => (
              <FooterTool key={tool.id} label={tool.label} onClick={tool.onClick} />
            ))}
          </div>
        )}
      </Stack>
    );
  }

  return (
    <Group justify="space-between" gap="sm" wrap="wrap" className="rich-drawer-footer">
      <Group gap="xs" wrap="wrap">
        {danger}
        {tools.map((tool) => (
          <FooterTool key={tool.id} label={tool.label} onClick={tool.onClick} />
        ))}
      </Group>
      <Group gap="sm" wrap="wrap" justify="flex-end" ml="auto">
        {main}
      </Group>
    </Group>
  );
};
