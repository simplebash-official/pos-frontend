import { t } from '@/shared/i18n/t';
import type { PrintJobType } from '../types';

/** The shop's words for each kind of print order. */
export const printJobTypeLabel = (type: PrintJobType): string => {
  switch (type) {
    case 'mug':
      return t('Custom Mug Sublimation');
    case 't-shirt':
      return t('T-Shirt Printing');
    case 'handbill':
      return t('Handbill / Flyer Printing');
    case 'banner':
      return t('Flex Banner / Outdoor Display');
    case 'photo-framing':
      return t('Photo & Framing');
    case 'photo-copy':
      return t('Photo Copy');
    case 'print-out':
      return t('Print Outs');
    case 'custom':
      return t('Custom Artwork & Merchandise');
  }
};

const SHORT_NAMES: Record<PrintJobType, string> = {
  mug: 'Mug',
  't-shirt': 'T-shirt',
  handbill: 'Handbill',
  banner: 'Banner',
  'photo-framing': 'Photo & Framing',
  'photo-copy': 'Photo Copy',
  'print-out': 'Print Outs',
  custom: 'Custom',
};

const BILL_NAMES: Record<PrintJobType, string> = {
  mug: 'Mug printing',
  't-shirt': 'T-shirt printing',
  handbill: 'Handbill printing',
  banner: 'Banner printing',
  // Framing, copies and print outs already say what is done.
  'photo-framing': 'Photo & Framing',
  'photo-copy': 'Photo Copy',
  'print-out': 'Print Outs',
  custom: 'Custom printing',
};

/** The short name in the job list, search and dashboard. */
export const printJobTypeName = (type: PrintJobType): string => SHORT_NAMES[type];

/** What the work is called on the bill. */
export const printJobBillName = (type: PrintJobType): string => BILL_NAMES[type];
