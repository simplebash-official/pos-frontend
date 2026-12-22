/** How the customer handed an advance over. */
export type AdvanceMethod = 'cash' | 'card' | 'online';

/** The kind of job an advance was taken for. */
export type AdvanceJobKind = 'repair' | 'print_job';

/** Where an advance stands. Worked out by the server on every read. */
export type AdvanceStatus =
  'held' | 'partly_used' | 'used' | 'refunded' | 'forfeited' | 'reversed' | 'over_applied';

export type SettlementKind = 'refunded' | 'forfeited' | 'reversed';

export interface AdvanceJob {
  kind: AdvanceJobKind;
  key: string;
  ticketNumber: string;
  /** What the job costs the customer; 0 while it has no price yet. */
  priceCents: number;
}

/** One receipt of money from a customer before a bill, with its amounts worked out. */
export interface Advance {
  id: string;
  key: string;
  advanceNumber: string;
  customerKey: string;
  customerNameSnapshot: string;
  job?: AdvanceJob;
  amountCents: number;
  paymentMethod: AdvanceMethod;
  cardLast4?: string;
  reference?: string;
  note?: string;
  sessionKey?: string;
  receivedByNameSnapshot: string;
  receivedAt: string;
  appliedCents: number;
  refundedCents: number;
  forfeitedCents: number;
  reversedCents: number;
  remainingCents: number;
  status: AdvanceStatus;
  version: number;
  createdAt: string;
}

export interface AdvanceSettlement {
  id: string;
  key: string;
  advanceKey: string;
  kind: SettlementKind;
  amountCents: number;
  paymentMethod?: AdvanceMethod;
  reference?: string;
  reason: string;
  sessionKey?: string;
  recordedByNameSnapshot: string;
  approvedByNameSnapshot?: string;
  recordedAt: string;
}

export interface AdvanceApplication {
  invoiceKey: string;
  amountCents: number;
  recordedAt: string;
}

export interface AdvanceDetail {
  advance: Advance;
  settlements: AdvanceSettlement[];
  applications: AdvanceApplication[];
}

export interface AdvanceListFilters {
  customerKey?: string;
  jobKey?: string;
  status?: AdvanceStatus;
  from?: string;
  to?: string;
  q?: string;
  page: number;
  limit: number;
}

export interface AdvanceListResponse {
  advances: Advance[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** What the customer hands over and how. */
export interface AdvancePaymentInput {
  amountCents: number;
  paymentMethod: AdvanceMethod;
  cardLast4?: string;
  reference?: string;
  note?: string;
}

export interface ReceiveAdvanceInput extends AdvancePaymentInput {
  customerKey: string;
  job?: { kind: AdvanceJobKind; key: string };
}

/** A new job, with the advance saved along with it. */
export interface CreatedJob<Job> {
  job: Job;
  advance: Advance | null;
}

export interface RefundAdvanceInput {
  amountCents: number;
  reason: string;
  reference?: string;
}

export interface ForfeitAdvanceInput {
  amountCents: number;
  reason: string;
}

export interface ReverseAdvanceInput {
  reason: string;
  reference?: string;
}

export interface HeldAdvanceCustomer {
  customerKey: string;
  customerName: string;
  heldCents: number;
  advanceCount: number;
  oldestReceivedAt: string;
}

export interface AdvanceAgeingBucket {
  fromDays: number;
  toDays?: number;
  heldCents: number;
  advanceCount: number;
}

export interface HeldAdvanceSummary {
  totalHeldCents: number;
  advanceCount: number;
  customers: HeldAdvanceCustomer[];
  ageing: AdvanceAgeingBucket[];
  overApplied: Advance[];
}

/** One advance chosen for a bill and how much of it the bill takes. */
export interface AppliedAdvance {
  advanceKey: string;
  amountCents: number;
}

export type AdvanceReceiptPaper = 'a5' | 'thermal-58' | 'thermal-80';
