import type { AdvancePaymentInput } from '@/features/advances/types';
import type { JobOneLine } from '@/shared/components/ticket-items/jobOneLine';
import type { PrintJobStatus } from '@/constants';
import type { SplitType } from '@/features/employees/types';
import type { ProductWarranty } from '@/features/warranties/types';
import type { AppliedDiscount } from '@/shared/components/ticket-items/itemDiscount';
import type { CustomerRef, AssignmentInfo } from '@/shared/types/ticketInput';
import type { ItemDiscount } from '@/wasm';
import type { BillJobRow } from '@/shared/types/billJobRow';

export type PrintJobType =
  | 'mug'
  | 't-shirt'
  | 'handbill'
  | 'banner'
  | 'photo-framing'
  | 'photo-copy'
  | 'print-out'
  | 'custom';

/** What a line sells, as the server stores it. */
export type PrintItemSource =
  /** `unitCostCents` is what one costs the shop; absent when none is recorded. */
  | { type: 'service'; unitCostCents?: number }
  | {
      type: 'stock';
      productKey: string;
      /** The product's name when the part was chosen. */
      productName: string;
      /** The exact unit, for a product with serial numbers. */
      serialNumber?: string;
      /** The price the units are taken from, for a product without serial numbers. */
      sellingPriceCents?: number;
    }
  | { type: 'outside'; name: string; unitCostCents: number };

/** One line of a print job: a service fee or a part, with a quantity and its own warranty. */
export interface PrintJobItem {
  key: string;
  description: string;
  quantity: number;
  source: PrintItemSource;
  /** What the customer pays for one (always 0 on a warranty rework). */
  unitPriceCents: number;
  /** What the whole line costs the shop; worked out by the server. */
  costCents: number;
  /** The discount off the line; absent for none. Never on a warranty rework. */
  discount?: AppliedDiscount;
  warranty: ProductWarranty;
}

/** A line's source as the form sends it; the server prices a stock part itself. */
export type PrintItemSourceInput =
  | { type: 'service'; unitPriceCents: number; unitCostCents?: number }
  | { type: 'stock'; productKey: string; serialNumber?: string; sellingPriceCents?: number }
  | { type: 'outside'; name: string; unitPriceCents: number; unitCostCents: number };

export interface PrintJobItemInput {
  /** The key of a line already on the job, so it keeps it. */
  key?: string;
  description: string;
  quantity: number;
  source: PrintItemSourceInput;
  /** The discount typed on this line; the server works out what it comes to. */
  discount?: ItemDiscount;
  warranty: ProductWarranty;
}

/** Ordinary paid work, or free work redoing an earlier job under its warranty. */
export type PrintJobKind =
  | { kind: 'standard' }
  | {
      kind: 'warranty_rework';
      claimKey: string;
      claimNumber: string;
      originalPrintJobKey: string;
      originalTicketNumber: string;
    };

export interface PrintJob {
  id: string;
  ticketNumber: string;
  customerKey: string;
  customerName: string;
  customerPhone: string;
  jobType: PrintJobType;
  /** How many were ordered; it describes the order and prices nothing. */
  quantity: number;
  promisedReadyAt?: string; // "YYYY-MM-DD" — date promised to the customer
  isOverdue?: boolean; // server-computed: promised date passed and job still being worked on
  status: PrintJobStatus;
  /** A staff note; never printed for the customer. */
  note?: string;
  kind: PrintJobKind;
  items: PrintJobItem[];
  /** The frames the customer wants; empty on every other kind of order. */
  frames: PrintJobFrame[];
  /** Every line's price less the line discounts: what the customer pays. Server-worked. */
  priceCents: number;
  /** What the lines cost the shop. Server-worked. */
  costCents: number;
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  splitType?: SplitType;
  splitValue?: number; // % or cents fixed
  employeeEarningsCents?: number;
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

export interface PrintJobInput {
  customer: CustomerRef;
  assignment?: AssignmentInfo;
  jobType: PrintJobType;
  quantity: number;
  promisedReadyAt?: string;
  status: PrintJobStatus;
  /** Left out of an update to keep the note; blank removes it. */
  note?: string;
  /** The whole list of lines; left out of an update to keep them as they are. */
  items?: PrintJobItemInput[];
  /** The whole list of wanted frames; omitted keeps the saved ones, `[]` removes them. */
  frames?: PrintJobFrameInput[];
  /** Omitted keeps it as it is; `null` switches it off. */
  oneLine?: JobOneLine | null;
}

/** A new job: what was typed, and the advance taken with it (`null` when none). */
export type NewPrintJobInput = PrintJobInput & { advance: AdvancePaymentInput | null };

/** A shop's ready-made print service. */
export interface PrintService {
  id: string;
  key: string;
  name: string;
  /** The usual price of one. */
  unitPriceCents: number;
  /** What one usually costs the shop; absent when none is saved. */
  unitCostCents?: number;
  warranty: ProductWarranty;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavePrintServiceInput {
  name: string;
  unitPriceCents: number;
  /** Required so a save cannot forget it; `undefined` saves no cost. */
  unitCostCents: number | undefined;
  warranty: ProductWarranty;
  active: boolean;
}

/** A frame the shop makes: a size with a frame width. It has no price. */
export interface PrintFrameSize {
  id: string;
  key: string;
  /** The frame size as the shop writes it ("8x10", "A4"). Never changes. */
  size: string;
  /** The width of the frame itself in hundredths of an inch (75 is 0.75 inch). Never changes. */
  widthHundredthsInch: number;
  /** A hidden size is not offered on new jobs. */
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePrintFrameSizeInput {
  size: string;
  widthHundredthsInch: number;
}

/** A frame the customer wants on a photo and framing job. It prices nothing. */
export interface PrintJobFrame {
  frameSizeKey: string;
  /** Copied from the frame size when it was picked. */
  size: string;
  widthHundredthsInch: number;
  quantity: number;
}

/** A wanted frame as the form sends it; the server reads the size and width from the list. */
export interface PrintJobFrameInput {
  frameSizeKey: string;
  quantity: number;
}
