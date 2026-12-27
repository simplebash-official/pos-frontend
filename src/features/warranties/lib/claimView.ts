import { ROUTES } from '@/constants';
import { t } from '@/shared/i18n/t';
import type {
  ClaimDecision,
  ClaimStatus,
  SupplierOutcome,
  VoidChecks,
  Warranty,
  WarrantyClaim,
} from '../types';
import type { StateLook } from './warrantyView';
import { ACCENT } from '@/styles/colors';

const STATUS_LOOK: Record<ClaimStatus, { color: string; label: string }> = {
  received: { color: 'busy', label: 'Received' },
  inspected: { color: ACCENT.claimInspected, label: 'Inspected' },
  decided: { color: ACCENT.claimDecided, label: 'Decided' },
  at_supplier: { color: 'warn', label: 'At supplier' },
  resolved: { color: 'ok', label: 'Done' },
  returned: { color: 'idle', label: 'Given back' },
};

export const claimStatusLook = (status: ClaimStatus): StateLook => ({
  color: STATUS_LOOK[status].color,
  label: t(STATUS_LOOK[status].label),
});

const DECISION_LABEL: Record<ClaimDecision, string> = {
  repair: 'Repair it',
  replace: 'Replace it',
  refund: 'Refund it',
  reject: 'Not covered',
};

export const decisionLabel = (decision: ClaimDecision): string => t(DECISION_LABEL[decision]);

/** What each decision means for the customer, shown under it when choosing. */
const DECISION_HINT: Record<ClaimDecision, string> = {
  repair: 'Fix the item and give it back. The warranty carries on to the same day.',
  replace: 'Give a new unit from stock. Its warranty ends on the same day as the old one.',
  refund: 'Give the money back with a credit note. The warranty ends.',
  reject: 'The fault is not covered. The item goes back as it came.',
};

export const decisionHint = (decision: ClaimDecision): string => t(DECISION_HINT[decision]);

export const DECISIONS: ClaimDecision[] = ['repair', 'replace', 'refund', 'reject'];

const OUTCOME_LABEL: Record<SupplierOutcome, string> = {
  repaired: 'Repaired by the supplier',
  replaced: 'Replaced by the supplier',
  credited: 'Supplier gave credit',
  rejected: 'Supplier refused it',
};

export const outcomeLabel = (outcome: SupplierOutcome): string => t(OUTCOME_LABEL[outcome]);

export const OUTCOMES: SupplierOutcome[] = ['repaired', 'replaced', 'credited', 'rejected'];

const CHECK_LABEL: Record<string, string> = {
  physicalDamage: 'Physical damage / cracks',
  liquidDamage: 'Liquid damage',
  sealBroken: 'Seal broken',
  tampered: 'Opened or tampered with',
  screenCracked: 'Physical damage / cracks',
};

export const VOID_CHECK_KEYS: ('physicalDamage' | 'liquidDamage' | 'sealBroken' | 'tampered')[] = [
  'physicalDamage',
  'liquidDamage',
  'sealBroken',
  'tampered',
];

export const voidCheckLabel = (key: string): string => t(CHECK_LABEL[key] ?? key);

export const NO_CHECKS: VoidChecks = {
  physicalDamage: false,
  liquidDamage: false,
  sealBroken: false,
  tampered: false,
  screenCracked: false,
};

/** The checks that were ticked, as words; empty when the item came in clean. */
export const tickedChecks = (checks: VoidChecks): string[] => {
  const flagged: string[] = [];
  if (checks.physicalDamage || checks.screenCracked) flagged.push(voidCheckLabel('physicalDamage'));
  if (checks.liquidDamage) flagged.push(voidCheckLabel('liquidDamage'));
  if (checks.sealBroken) flagged.push(voidCheckLabel('sealBroken'));
  if (checks.tampered) flagged.push(voidCheckLabel('tampered'));
  return flagged;
};

/** "Today", "1 day", "12 days" since the claim came in. */
export const ageLabel = (ageDays: number): string => {
  if (ageDays === 0) return t('Today');
  return `${ageDays} ${t(ageDays === 1 ? 'day' : 'days')}`;
};

/** Days a claim may wait before it is marked as waiting too long. */
export const CLAIM_SLOW_AFTER_DAYS = 7;

/** Waiting too long: still open after a week, or with a supplier past the day they gave. */
export const needsAttention = (claim: WarrantyClaim): boolean =>
  claim.supplierOverdue ||
  (claim.status !== 'resolved' &&
    claim.status !== 'returned' &&
    claim.ageDays > CLAIM_SLOW_AFTER_DAYS);

export interface ClaimStage {
  key: string;
  label: string;
  /** `YYYY-MM-DD` when known. */
  on: string | undefined;
  state: 'done' | 'current' | 'todo';
}

/**
 * The steps of this claim for the timeline. The supplier step appears only when the item went
 * to one, the decision step is skipped for nothing, and a refund has no "given back" step.
 */
export const claimStages = (claim: WarrantyClaim): ClaimStage[] => {
  const decided = claim.decision !== undefined;
  const finished = claim.status === 'resolved' || claim.status === 'returned';
  const stages: Omit<ClaimStage, 'state'>[] = [
    { key: 'received', label: t('Received'), on: claim.receivedOn },
    { key: 'inspected', label: t('Inspected'), on: undefined },
    { key: 'decided', label: t('Decided'), on: undefined },
  ];
  if (claim.supplier !== undefined) {
    stages.push({ key: 'at_supplier', label: t('At supplier'), on: claim.supplier.sentOn });
  }
  stages.push({ key: 'resolved', label: t('Done'), on: claim.resolvedOn });
  if (claim.decision !== 'refund') {
    stages.push({ key: 'returned', label: t('Given back'), on: claim.returnedOn });
  }

  const done = (key: string): boolean => {
    switch (key) {
      case 'received':
        return true;
      case 'inspected':
        return claim.status !== 'received';
      case 'decided':
        return decided;
      case 'at_supplier':
        return claim.supplier?.receivedBackOn !== undefined;
      case 'resolved':
        return finished;
      case 'returned':
        return claim.status === 'returned';
      default:
        throw new Error(`unknown claim stage ${key}`);
    }
  };
  const currentKey = claim.status === 'at_supplier' ? 'at_supplier' : undefined;
  let currentPlaced = false;
  return stages.map((stage) => {
    if (done(stage.key)) return { ...stage, state: 'done' };
    const isCurrent = currentKey === undefined ? !currentPlaced : stage.key === currentKey;
    if (isCurrent) currentPlaced = true;
    return { ...stage, state: isCurrent ? 'current' : 'todo' };
  });
};

/** The steps someone can take on this claim now; the server checks them again. */
export type ClaimAction =
  | 'inspect'
  | 'decide'
  | 'reject'
  | 'sendToSupplier'
  | 'supplierReturn'
  | 'resolve'
  | 'refund'
  | 'return'
  | 'paidRepair'
  | 'paidPrintJob'
  | 'rework';

/** What the next steps of a claim depend on from the warranty it is about. */
export type ClaimedWarranty = Pick<Warranty, 'sourceType' | 'state'>;

/**
 * The steps that can be taken next, first one first. `warranty` is the claimed warranty, `null`
 * while it is not known. Repair or print work can be redone as a free rework job, and a rejected
 * claim on print work becomes a paid print job instead of a paid repair. When the warranty was
 * cancelled meanwhile, a claim that is not a repair can only be rejected.
 */
export const claimActions = (
  claim: WarrantyClaim,
  warranty: ClaimedWarranty | null
): ClaimAction[] => {
  const source = warranty === null ? null : warranty.sourceType;
  const waitsForOutcome =
    claim.status === 'inspected' || (claim.status === 'decided' && claim.decision !== 'repair');
  if (warranty !== null && warranty.state === 'void' && waitsForOutcome) return ['reject'];
  const paidJobMade = claim.paidRepairKey !== undefined || claim.paidPrintJobKey !== undefined;
  const paidJob: ClaimAction[] =
    claim.decision === 'reject' && !paidJobMade
      ? [source === 'print' ? 'paidPrintJob' : 'paidRepair']
      : [];
  const reworked = claim.reworkRepairKey !== undefined || claim.reworkPrintJobKey !== undefined;
  const rework: ClaimAction[] =
    (source === 'repair' || source === 'print') && claim.decision === 'repair' && !reworked
      ? ['rework']
      : [];
  switch (claim.status) {
    case 'received':
      return ['inspect'];
    case 'inspected':
      return ['decide', 'sendToSupplier'];
    case 'decided':
      if (claim.decision === 'refund') return ['refund'];
      return [...rework, 'resolve', 'sendToSupplier'];
    case 'at_supplier':
      return ['supplierReturn'];
    case 'resolved':
      return claim.decision === 'refund' ? [] : ['return', ...paidJob];
    case 'returned':
      return paidJob;
  }
};

/** Where a claim decided as a refund goes to give the money back: its invoice, with the credit note ready. */
export const refundPath = (claim: Pick<WarrantyClaim, 'invoiceKey' | 'key'>): string =>
  `${ROUTES.INVOICES}?invoiceKey=${claim.invoiceKey}&refundClaim=${claim.key}`;
