import { useMemo } from 'react';
import { SearchCombobox, type SearchComboboxItem } from '@/shared/components/SearchCombobox';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { PayeePicker } from '@/features/billing/components/sessions/movement/PayeePicker';
import { usePayees } from '@/features/billing/hooks/useCashLookups';
import { savedPayeeType } from '@/features/billing/lib/savedPayee';
import type { CashMovementType } from '@/features/billing/types';
import { formatPhone } from '@/shared/lib/phone';

/** A name typed instead of picked; stands in for a payee in the list until it is saved. */
const TYPED_PAYEE = '__typed__';

interface ChosenPayee {
  payeeKey: string | null;
  payeeName: string;
}

export interface ExpensePayeeFieldProps extends ChosenPayee {
  /** The kind of payment the chosen category belongs to; `undefined` before one is chosen. */
  movementType: CashMovementType | undefined;
  onChange: (payee: ChosenPayee) => void;
  disabled: boolean;
}

/**
 * Who a cost was paid to. Rent and bills, staff and supplier costs pick a saved payee of that kind,
 * as the cash window asks; any other cost takes a typed name, or nobody.
 */
export const ExpensePayeeField = ({
  movementType,
  payeeKey,
  payeeName,
  onChange,
  disabled,
}: ExpensePayeeFieldProps) => {
  const payeeType = savedPayeeType(movementType);
  const canManagePayees = useHasPermission(PERMISSIONS.PAYEES_MANAGE);
  const { data: payees, isLoading } = usePayees({ payeeType }, true);

  const items: SearchComboboxItem[] = useMemo(() => {
    const saved = (payees ?? []).map((p) => ({
      value: p.key,
      label: p.name,
      description: p.phone && formatPhone(p.phone),
    }));
    return payeeType === undefined && payeeName && !payeeKey
      ? [{ value: TYPED_PAYEE, label: payeeName }, ...saved]
      : saved;
  }, [payees, payeeType, payeeName, payeeKey]);

  const pick = (key: string | null) => onChange({ payeeKey: key, payeeName: '' });

  if (payeeType === 'vendor') {
    return (
      <PayeePicker
        items={items}
        loading={isLoading}
        value={payeeKey}
        onChange={pick}
        canCreate={canManagePayees}
      />
    );
  }
  if (payeeType !== undefined) {
    const isStaff = payeeType === 'staff';
    return (
      <SearchCombobox
        label={isStaff ? t('Staff member') : t('Supplier')}
        placeholder={t('Who is being paid?')}
        loading={isLoading}
        items={items}
        value={payeeKey}
        onChange={pick}
        required
        disabled={disabled}
        emptyText={isStaff ? t('No staff found.') : t('No supplier found.')}
      />
    );
  }
  const takeTyped = (typed: string) => onChange({ payeeKey: null, payeeName: typed });
  return (
    <SearchCombobox
      label={t('Paid to (optional)')}
      description={t('Type a name, or pick someone you paid before.')}
      placeholder={t('Name of the person or company')}
      loading={isLoading}
      items={items}
      value={payeeKey ?? (payeeName ? TYPED_PAYEE : null)}
      onChange={(key) => (key === TYPED_PAYEE ? takeTyped(payeeName) : pick(key))}
      clearable
      disabled={disabled}
      onTypedCommit={takeTyped}
      emptyText={t('No one saved yet. Type a name to use it.')}
      create={{
        labelFor: (typed) => `${t('Use')} "${typed}"`,
        emptyLabel: t('Type a name to use it'),
        requiresName: true,
        onCreate: (typed) => typed && takeTyped(typed),
      }}
    />
  );
};
