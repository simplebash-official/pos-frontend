import type { AdvancePaymentInput } from '@/features/advances/types';
import type { JobOneLine } from '@/shared/components/ticket-items/jobOneLine';
import type { JobStatus } from '@/constants';
import type { SplitType } from '@/features/employees/types';
import type { ProductWarranty } from '@/features/warranties/types';
import type { CustomerRef, AssignmentInfo } from '@/shared/types/ticketInput';
import type { AppliedDiscount } from '@/shared/components/ticket-items/itemDiscount';
import type { ItemDiscount } from '@/wasm';
import type { BillJobRow } from '@/shared/types/billJobRow';

/** Where an item's part came from, as the server stores it. */
export type RepairPart =
  | {
      source: 'stock';
      productKey: string;
      /** The product's name when the part was chosen. */
      productName: string;
      /** The exact unit, for a product with serial numbers. */
      serialNumber?: string;
      /** The price the unit is taken from, for a product without serial numbers. */
      sellingPriceCents?: number;
    }
  | { source: 'outside'; name: string };

/** One piece of work on a job: labour, at most one part, and its own warranty. */
export interface RepairItem {
  key: string;
  description: string;
  laborCents: number;
  /** What the work cost the shop; absent when none is recorded. */
  laborCostCents?: number;
  part?: RepairPart;
  /** What the customer pays for the part (always 0 on a warranty rework). */
  partCents: number;
  /** What the part cost the shop; worked out by the server for a stock part. */
  partCostCents: number;
  /** The discount off this item; absent for none. Never on a warranty rework. */
  discount?: AppliedDiscount;
  warranty: ProductWarranty;
}

/** A part as the repair form sends it; the server prices a stock part itself. */
export type RepairPartInput =
  | { source: 'stock'; productKey: string; serialNumber?: string; sellingPriceCents?: number }
  | { source: 'outside'; name: string; priceCents: number; costCents: number };

export interface RepairItemInput {
  /** The key of an item already on the job, so it keeps it. */
  key?: string;
  description: string;
  laborCents: number;
  /** What the work cost the shop; left out to record none. */
  laborCostCents?: number;
  part?: RepairPartInput;
  /** The discount typed on this item; the server works out what it comes to. */
  discount?: ItemDiscount;
  warranty: ProductWarranty;
}

/** Ordinary paid work, or free work redoing an earlier job under its warranty. */
export type RepairKind =
  | { kind: 'standard' }
  | {
      kind: 'warranty_rework';
      claimKey: string;
      claimNumber: string;
      originalRepairKey: string;
      originalTicketNumber: string;
    };

export interface RepairJob {
  id: string;
  ticketNumber: string;
  customerKey: string;
  customerName: string;
  customerPhone: string;
  deviceModel: string;
  serialNumber?: string;
  issueDescription: string;
  promisedReadyAt?: string; // "YYYY-MM-DD" — date promised to the customer
  isOverdue?: boolean; // server-computed: promised date passed and job still being worked on
  status: JobStatus;
  kind: RepairKind;
  items: RepairItem[];
  /** Labour and part prices less the item discounts: what the customer pays. Server-worked. */
  priceCents: number;
  /** What the job cost the shop: parts and recorded work costs. Server-worked. */
  costCents: number;
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  splitType?: SplitType;
  splitValue?: number; // % or cents fixed
  employeeEarningsCents?: number; // calculated split
  /** The invoice that billed this job; absent until it is billed. Set together with the number. */
  billedInvoiceKey?: string;
  billedInvoiceNumber?: string;
  /** Goes up with every save; an edit names the one it was made on. */
  version: number;
  createdAt: string;
  /** Set when the customer reads one line with one warranty instead of the items. */
  oneLine?: JobOneLine;
  /** The rows the bill lists under the job; absent when it prints as one line. */
  billItems?: BillJobRow[];
}

export interface RepairJobInput {
  customer: CustomerRef;
  assignment?: AssignmentInfo;
  deviceModel: string;
  serialNumber?: string;
  issueDescription: string;
  promisedReadyAt?: string;
  status: JobStatus;
  /** The whole list of items; left out of an update to keep them as they are. */
  items?: RepairItemInput[];
  /** Omitted keeps it as it is; `null` switches it off. */
  oneLine?: JobOneLine | null;
}

/** A new job: what was typed, and the advance taken with it (`null` when none). */
export type NewRepairJobInput = RepairJobInput & { advance: AdvancePaymentInput | null };

/** A shop's ready-made repair service. */
export interface RepairService {
  id: string;
  key: string;
  name: string;
  laborCents: number;
  /** What the work usually costs the shop; absent when none is saved. */
  laborCostCents?: number;
  warranty: ProductWarranty;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaveRepairServiceInput {
  name: string;
  laborCents: number;
  /** Required so a save cannot forget it; `undefined` saves no cost. */
  laborCostCents: number | undefined;
  warranty: ProductWarranty;
  active: boolean;
}
