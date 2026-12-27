import type { BulkDeleteResult } from '@/shared/types/common';
import { t } from '@/shared/i18n/t';
import { notify } from './notify';

/** Says what a delete of several records did, with the reason for every record that stayed. */
export const notifyBulkDelete = ({ deletedCount, skipped }: BulkDeleteResult) => {
  const counts = `${t('Deleted')}: ${deletedCount}`;
  if (skipped.length === 0) {
    notify.success({ title: t('Deleted'), message: counts });
    return;
  }
  const reasons = [...new Set(skipped.map((record) => record.message))]
    .map((reason) => (reason.endsWith('.') ? reason : `${reason}.`))
    .join(' ');
  const message = `${counts}. ${t('Not deleted')}: ${skipped.length}. ${reasons}`;
  if (deletedCount === 0) {
    notify.error({ title: t('Nothing was deleted'), message });
    return;
  }
  notify.warning({ title: t('Some were not deleted'), message });
};
