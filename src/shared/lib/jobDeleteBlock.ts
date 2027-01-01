import { t } from '@/shared/i18n/t';

/** Why a job cannot be deleted yet, or `null` when it can; the server enforces the same rules. */
export const jobDeleteBlock = (job: {
  status: string;
  billedInvoiceNumber?: string;
}): string | null => {
  if (job.billedInvoiceNumber !== undefined) {
    return `${t('Billed on')} ${job.billedInvoiceNumber}. ${t('Void that bill first.')}`;
  }
  if (job.status === 'delivered') {
    return t('It was handed back. Move it back to Ready first.');
  }
  return null;
};
