import { useState, useRef, useEffect } from 'react';
import { Box, Group, Text, Badge, ActionIcon, Tooltip, Collapse, rem } from '@mantine/core';
import {
  IconCopy,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconTerminal2,
  IconPlayerTrackNext,
} from '@tabler/icons-react';
import { useClipboard } from '@mantine/hooks';
import { t } from '@/shared/i18n/t';
import type { ProvisioningLogEntry } from '../hooks/useProvisioningOrchestrator';
import { ACCENT } from '@/styles/colors';

export interface ProvisioningConsoleProps {
  logs: ProvisioningLogEntry[];
  isFinished?: boolean;
  onFastForward?: () => void;
}

export const ProvisioningConsole = ({
  logs,
  isFinished = false,
  onFastForward,
}: ProvisioningConsoleProps) => {
  const [opened, setOpened] = useState<boolean>(true);
  const clipboard = useClipboard({ timeout: 2000 });
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as new logs appear
  useEffect(() => {
    if (logContainerRef.current && opened) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs, opened]);

  const handleCopy = () => {
    const textToCopy = logs
      .map((entry) => `[${entry.timestamp}] [${entry.tag}] ${entry.message}`)
      .join('\n');
    clipboard.copy(textToCopy);
  };

  return (
    <Box
      style={{
        borderRadius: rem('12px'),
        overflow: 'hidden',
        border: '1px solid var(--console-border)',
        boxShadow: 'var(--shadow-lg)',
        backgroundColor: 'var(--console-bg)',
      }}
    >
      {/* Terminal Title Bar */}
      <Box
        style={{
          padding: rem('10px 16px'),
          backgroundColor: 'var(--console-bar)',
          borderBottom: '1px solid var(--console-line)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* macOS window control dots */}
        <Group gap="xs" align="center">
          <Group gap={6}>
            <Box
              style={{
                width: rem(10),
                height: rem(10),
                borderRadius: '50%',
                backgroundColor: 'var(--console-dot-close)',
              }}
            />
            <Box
              style={{
                width: rem(10),
                height: rem(10),
                borderRadius: '50%',
                backgroundColor: 'var(--console-dot-min)',
              }}
            />
            <Box
              style={{
                width: rem(10),
                height: rem(10),
                borderRadius: '50%',
                backgroundColor: 'var(--console-dot-max)',
              }}
            />
          </Group>

          <Group gap={6} ml="xs">
            <IconTerminal2 size={15} color="var(--console-muted)" />
            <Text
              size="xs"
              ff="monospace"
              fw={600}
              style={{ color: 'var(--console-title)', letterSpacing: '0.02em' }}
            >
              simplebash-provisioning.log
            </Text>
          </Group>
        </Group>

        {/* Right Status Badges & Controls */}
        <Group gap="xs" align="center">
          <Badge
            size="xs"
            variant="dot"
            color={isFinished ? 'ok' : ACCENT.tour}
            style={{
              backgroundColor: 'var(--console-chip)',
              textTransform: 'none',
              fontFamily: 'monospace',
              fontSize: rem('11px'),
            }}
          >
            {isFinished ? t('STREAM COMPLETE') : t('LIVE LOGS')}
          </Badge>

          {!isFinished && onFastForward && (
            <Tooltip label={t('Fast forward to completion')} withArrow position="top">
              <ActionIcon
                size="sm"
                variant="subtle"
                color="brand"
                onClick={onFastForward}
                aria-label={t('Fast forward')}
                style={{ color: 'var(--console-info)' }}
              >
                <IconPlayerTrackNext size={14} />
              </ActionIcon>
            </Tooltip>
          )}

          <Tooltip
            label={clipboard.copied ? t('Copied!') : t('Copy all logs')}
            withArrow
            position="top"
          >
            <ActionIcon
              size="sm"
              variant="subtle"
              color={clipboard.copied ? 'ok' : 'idle'}
              onClick={handleCopy}
              aria-label={t('Copy logs')}
              style={{ color: clipboard.copied ? 'var(--console-ok)' : 'var(--console-muted)' }}
            >
              {clipboard.copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
            </ActionIcon>
          </Tooltip>

          <ActionIcon
            size="sm"
            variant="subtle"
            color="idle"
            onClick={() => setOpened(!opened)}
            aria-label={opened ? t('Collapse terminal') : t('Expand terminal')}
            style={{ color: 'var(--console-muted)' }}
          >
            {opened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
          </ActionIcon>
        </Group>
      </Box>

      {/* Terminal Viewport */}
      <Collapse expanded={opened}>
        <Box
          ref={logContainerRef}
          style={{
            padding: rem('14px 18px'),
            maxHeight: rem('220px'),
            minHeight: rem('140px'),
            overflowY: 'auto',
            fontFamily:
              "'JetBrains Mono', 'Fira Code', 'SF Mono', Menlo, Monaco, Consolas, monospace",
            fontSize: rem('12px'),
            lineHeight: 1.6,
            color: 'var(--console-text)',
            backgroundColor: 'var(--console-bg)',
          }}
        >
          {logs.length === 0 ? (
            <Text size="xs" c="dimmed" ff="monospace" fs="italic">
              {t('Awaiting setup process logs...')}
            </Text>
          ) : (
            logs.map((log) => (
              <Box
                key={log.id}
                style={{
                  display: 'flex',
                  gap: rem('10px'),
                  alignItems: 'baseline',
                  marginBottom: rem('4px'),
                }}
              >
                {/* Timestamp */}
                <Text
                  component="span"
                  style={{
                    color: 'var(--console-dim)',
                    flexShrink: 0,
                    userSelect: 'none',
                    fontSize: rem('11px'),
                  }}
                >
                  [{log.timestamp}]
                </Text>

                {/* Colored Tag */}
                <Badge
                  size="xs"
                  variant="light"
                  color={log.tagColor}
                  radius="xs"
                  style={{
                    flexShrink: 0,
                    padding: rem('0 4px'),
                    height: rem('18px'),
                    fontSize: rem('10px'),
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    fontFamily: 'monospace',
                  }}
                >
                  {log.tag}
                </Badge>

                {/* Message */}
                <Text
                  component="span"
                  style={{
                    color:
                      log.tag === 'ERROR' ? 'var(--console-error)' : 'var(--console-text-bright)',
                    wordBreak: 'break-word',
                  }}
                >
                  {log.message}
                </Text>
              </Box>
            ))
          )}

          {/* Terminal prompt with blinking cursor */}
          <Box
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: rem('6px'),
              marginTop: rem('6px'),
              color: 'var(--console-info)',
            }}
          >
            <Text component="span" size="xs" fw={700} ff="monospace" c={ACCENT.tour}>
              simplebash@pos:~$
            </Text>
            <span
              className="terminal-blinking-cursor"
              style={{ color: 'var(--console-info)', fontWeight: 900 }}
            >
              ▋
            </span>
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
};
