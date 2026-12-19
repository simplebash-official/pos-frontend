import { useState } from 'react';
import { ActionIcon, Box, Button, Group, Modal, Stack, Text, rem } from '@mantine/core';
import { IconDownload, IconPrinter, IconReceipt, IconX } from '@tabler/icons-react';
import { STORAGE_KEYS } from '@/constants/storage';
import { PdfCanvasViewer } from '@/shared/components/PdfCanvasViewer';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { t } from '@/shared/i18n/t';
import { downloadPdfBlob, pdfFileName } from '@/shared/print/pdfFileName';
import { printPdfBlob } from '@/shared/print/printService';
import { useAppSelector } from '@/store/hooks';
import { selectPrintSettings } from '@/store/slices/settingsSlice';
import { useAdvanceReceipt } from '../hooks/useAdvanceReceipt';
import type { Advance, AdvanceReceiptPaper } from '../types';

type Sheet = 'a5' | 'receipt';

const isSheet = (value: string | null): value is Sheet => value === 'a5' || value === 'receipt';

/** The sheet this computer printed on last; the receipt roll the first time. */
const rememberedSheet = (): Sheet => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.ADVANCE_RECEIPT_SHEET);
    if (isSheet(stored)) return stored;
  } catch {
    // Storage can be blocked; the choice then lasts until the window closes.
  }
  return 'receipt';
};

const rememberSheet = (sheet: Sheet) => {
  try {
    localStorage.setItem(STORAGE_KEYS.ADVANCE_RECEIPT_SHEET, sheet);
  } catch {
    // Storage can be blocked; the choice then lasts until the window closes.
  }
};

export interface AdvanceReceiptModalProps {
  /** The advance to print a receipt for; `null` while closed. */
  advance: Advance | null;
  onClose: () => void;
}

/** Full-screen preview of the receipt for money a customer paid before their bill, with Print. */
export const AdvanceReceiptModal = ({ advance, onClose }: AdvanceReceiptModalProps) => {
  const isMobile = useIsMobile();
  const printSettings = useAppSelector(selectPrintSettings);
  const [sheet, setSheet] = useState<Sheet>(rememberedSheet);
  const paper: AdvanceReceiptPaper =
    sheet === 'a5' ? 'a5' : printSettings.receiptPaper === '58mm' ? 'thermal-58' : 'thermal-80';
  const { blob, loading, error, isPaused } = useAdvanceReceipt(
    advance === null ? null : advance.key,
    paper,
    undefined
  );

  const fileName = pdfFileName(`advance-${advance === null ? '' : advance.advanceNumber}`);
  const handlePrint = () => {
    if (!blob || advance === null) return;
    void printPdfBlob(
      blob,
      `${t('Advance receipt')} ${advance.advanceNumber}`,
      undefined,
      fileName
    );
  };
  const handleDownload = () => {
    if (!blob) return;
    downloadPdfBlob(blob, fileName);
  };
  const handleSheet = (next: Sheet) => {
    setSheet(next);
    rememberSheet(next);
  };

  useAppShortcuts(
    [
      { key: 'Enter', handler: handlePrint, ignoreInput: true },
      { key: ['Mod+P', 'Ctrl+P'], handler: handlePrint, ignoreInput: true, preventDefault: true },
    ],
    advance !== null
  );

  const sheets: { value: Sheet; label: string }[] = [
    { value: 'receipt', label: t('Receipt roll') },
    { value: 'a5', label: t('A5 sheet') },
  ];

  return (
    <Modal
      opened={advance !== null}
      onClose={onClose}
      fullScreen
      padding={0}
      withCloseButton={false}
      // Opened from the take-advance window and the job panels, which sit below 400.
      zIndex={450}
      styles={{
        content: { backgroundColor: 'var(--bg-app)', display: 'flex', flexDirection: 'column' },
        body: { display: 'flex', flexDirection: 'column', height: '100%', padding: 0 },
      }}
    >
      <Box
        style={{
          minHeight: isMobile ? rem(56) : rem(60),
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: rem(12),
          padding: isMobile ? rem('8px 12px') : rem('8px 20px'),
          borderBottom: '1px solid var(--border)',
          backgroundColor: 'var(--bg-card)',
        }}
      >
        <Stack gap={0} style={{ minWidth: 0, flex: '1 1 200px' }}>
          <Group gap="xs" wrap="nowrap">
            <IconReceipt size={20} color="var(--mantine-color-brand-mark)" />
            <Text fw={700} size="sm" truncate>
              {t('Advance receipt')} {advance === null ? '' : advance.advanceNumber}
            </Text>
          </Group>
          {advance !== null && (
            <Text size="xs" c="dimmed" truncate>
              {advance.customerNameSnapshot}
            </Text>
          )}
        </Stack>
        <Group gap="sm" wrap="nowrap" style={{ flexShrink: 0 }}>
          <Button.Group aria-label={t('Paper')}>
            {sheets.map(({ value, label }) => (
              <Button
                key={value}
                size={isMobile ? 'sm' : 'md'}
                color="idle"
                variant={sheet === value ? 'filled' : 'default'}
                aria-pressed={sheet === value}
                onClick={() => handleSheet(value)}
                style={{
                  minWidth: isMobile ? rem(96) : rem(120),
                  minHeight: isMobile ? rem(44) : undefined,
                }}
                data-log-id={`advances.receipt-sheet-${value}`}
              >
                {label}
              </Button>
            ))}
          </Button.Group>
          <Button
            size={isMobile ? 'sm' : 'md'}
            color="brand"
            disabled={loading || error || !blob}
            leftSection={<IconPrinter size={16} />}
            onClick={handlePrint}
            data-log-id="advances.receipt-print"
          >
            {t('Print')}
          </Button>
          {!isMobile && (
            <Button
              size="md"
              variant="default"
              disabled={loading || error || !blob}
              leftSection={<IconDownload size={16} />}
              onClick={handleDownload}
              data-log-id="advances.receipt-download"
            >
              {t('Download PDF')}
            </Button>
          )}
          <ActionIcon
            variant="subtle"
            color="idle"
            size={isMobile ? 44 : 36}
            aria-label={t('Close preview')}
            onClick={onClose}
          >
            <IconX size={18} />
          </ActionIcon>
        </Group>
      </Box>
      <Box style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
        <PdfCanvasViewer
          blob={blob}
          loading={loading}
          error={error}
          isPaused={isPaused}
          documentLabel={t('advance receipt')}
        />
      </Box>
    </Modal>
  );
};
