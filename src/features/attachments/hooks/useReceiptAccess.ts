import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { recordPermission } from '../lib/ownerAccess';
import type { AttachmentOwner } from '../types';

/** What this person may do with the photos of one kind of record. */
export const useReceiptAccess = (
  ownerKind: AttachmentOwner
): { canView: boolean; canAdd: boolean } => {
  const canView = useHasPermission(PERMISSIONS.ATTACHMENTS_VIEW);
  const canAttach = useHasPermission(PERMISSIONS.ATTACHMENTS_CREATE);
  const canRecord = useHasPermission(recordPermission(ownerKind));
  return { canView, canAdd: canAttach && canRecord };
};
