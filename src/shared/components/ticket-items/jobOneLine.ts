import type { ProductWarranty } from '@/features/warranties';
import { t } from '@/shared/i18n/t';

export const ONE_LINE_NAME_MAX_LENGTH = 100;

/** "Print as one line" as the server keeps it on a job. */
export interface JobOneLine {
  name: string;
  warranty: ProductWarranty;
}

/** While it is being set up: `null` is switched off. */
export type OneLineDraft = JobOneLine | null;

export const oneLineDraft = (saved: JobOneLine | undefined): OneLineDraft =>
  saved === undefined ? null : { name: saved.name, warranty: saved.warranty };

/** What still has to be filled in before it can be saved. */
export const oneLineProblem = (draft: OneLineDraft): string | null => {
  if (draft === null) return null;
  if (draft.name.trim() === '') return t('Type the name to print, or switch this off');
  return null;
};

/** The value to save; `null` switches it off. */
export const toOneLine = (draft: OneLineDraft): JobOneLine | null =>
  draft === null ? null : { name: draft.name.trim(), warranty: draft.warranty };
