/* tslint:disable */
/* eslint-disable */
export interface AdvanceJobAmounts {
  totalCents: number;
  paidCents: number;
}

export interface AdvanceJobBalance {
  leftCents: number;
  extraCents: number;
}

export interface BatchCost {
  quantity: number;
  unit_cost_cents: number;
}

export interface Blocker {
  code: BlockerCode;
  line: number | undefined;
  charge: number | undefined;
}

export interface CalcAdvanceReply {
  heldAfterCents: number;
  job: AdvanceJobBalance | undefined;
}

export interface CalcAdvanceRequest {
  customerHeldCents: number;
  payingCents: number;
  job: AdvanceJobAmounts | undefined;
}

export interface CalcCartLine {
  key: string;
  unitPriceCents: number;
  quantity: number;
  discount: CalcDiscount | undefined;
  sourceType: CalcSource;
}

export interface CalcCashCountReply {
  lines: CashCountLine[];
  totalCents: number;
}

export interface CalcCashCountRequest {
  counts: Record<string, number>;
}

export interface CalcCharge {
  kind: ChargeKind | undefined;
  amountCents: number;
  billedBy: BilledBy | undefined;
  allocation: Allocation | undefined;
  description: string;
}

export interface CalcChargesPayment {
  source: PaymentSource | undefined;
  paidOn: string;
}

export interface CalcCheckoutPayment {
  method: CalcPaymentMethod;
  tenderedCents: number;
  splitLegsCents: number[];
  customerBalanceCents: number | undefined;
  isCredit: boolean;
  creditDepositCents: number;
  advanceCents: number;
}

export interface CalcCheckoutReply {
  items: CalcLineReply[];
  itemCount: number;
  totalUnitCount: number;
  subtotalCents: number;
  orderDiscountCents: number;
  totalCents: number;
  sourceBreakdown: CalcSourceBreakdown;
  payment: CalcPaymentReply;
  quickTenderCents: number[];
}

export interface CalcCheckoutRequest {
  items: CalcCartLine[];
  orderDiscount: CalcDiscount | undefined;
  payment: CalcCheckoutPayment;
}

export interface CalcDiscount {
  type: CalcDiscountType;
  value: number;
}

export interface CalcEarningsReply {
  priceEntered: boolean;
  profitCents: number;
  commissionCents: number;
  capped: boolean;
  shopKeepsCents: number;
}

export interface CalcEarningsRequest {
  priceCents: number | undefined;
  materialCostCents: number;
  splitType: SplitKind | undefined;
  splitValue: number;
}

export interface CalcLine {
  productKey: string | undefined;
  serialized: boolean;
  quantity: number | undefined;
  costMode: CostMode;
  costCents: number;
  pricingMode: PricingMode;
  sellingPriceCents: number | undefined;
  marginTenths: number | undefined;
  stepCents: number | undefined;
  serialNumbers: string[];
}

export interface CalcLineReply {
  key: string;
  grossCents: number;
  discountCents: number;
  totalCents: number;
}

export interface CalcMargin {
  profitEachCents: number;
  lotProfitCents: number;
  marginTenths: number;
  belowCost: boolean;
}

export interface CalcPayment {
  mode: PaymentMode;
  source: PaymentSource | undefined;
  partCents: number;
  paidOn: string;
  categoryKey: string | undefined;
}

export interface CalcPaymentReply {
  advanceCents: number;
  payableCents: number;
  effectiveTenderedCents: number;
  changeDueCents: number;
  shortByCents: number;
  isCashShort: boolean;
  isCardShort: boolean;
  isFullyPaid: boolean;
  splitAllocatedCents: number;
  splitRemainingCents: number;
  isSplitValid: boolean;
  newCustomerBalanceCents: number | undefined;
  creditPaidNowCents: number;
  creditRemainderCents: number;
  amountReceivedCents: number;
  maxCreditDepositCents: number;
}

export interface CalcPrintItem {
  kind: PrintLineKind;
  quantity: number | undefined;
  unitPriceCents: number | undefined;
  cost: CalcPrintCost | undefined;
  discount: ItemDiscount | undefined;
}

export interface CalcPrintJobRequest {
  items: CalcPrintItem[];
}

export interface CalcPrintLine {
  grossCents: number;
  discountCents: number;
  netCents: number;
  costCents: number | undefined;
  profitCents: number | undefined;
}

export interface CalcQuotationLine {
  key: string;
  name: string;
  unitPriceCents: number | undefined;
  quantity: number;
  discount: CalcQuotationLineDiscount | undefined;
}

export interface CalcQuotationLineDiscount {
  type: QuotationDiscountType;
  scope: QuotationDiscountScope;
  value: number;
}

export interface CalcQuotationLineReply {
  key: string;
  grossCents: number;
  discountCents: number;
  totalCents: number;
}

export interface CalcQuotationOrderDiscount {
  type: QuotationDiscountType;
  value: number;
}

export interface CalcQuotationReply {
  lines: CalcQuotationLineReply[];
  grossSubtotalCents: number;
  lineDiscountsCents: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  blockers: QuotationBlocker[];
}

export interface CalcQuotationRequest {
  customerKey: string | undefined;
  customerName: string;
  lines: CalcQuotationLine[];
  orderDiscount: CalcQuotationOrderDiscount | undefined;
  validUntil: string;
}

export interface CalcReceiptLineReply {
  goodsCents: number;
  landedCents: number;
  unitCostCents: number;
  costAsUnitCents: number | undefined;
  costAsLotCents: number;
  sellingPriceCents: number | undefined;
  priceWithoutRoundingCents: number | undefined;
  priceRoundedUp: boolean;
  margin: CalcMargin | undefined;
  marginTenthsIfSwitched: number | undefined;
}

export interface CalcReceiptReply {
  lines: CalcReceiptLineReply[];
  summary: CalcReceiptSummary;
  chargesIncomplete: boolean;
  involvesCash: boolean;
  blockers: Blocker[];
}

export interface CalcReceiptRequest {
  supplierKey: string | undefined;
  referenceNo: string;
  date: string;
  lines: CalcLine[];
  charges: CalcCharge[];
  chargesPayment: CalcChargesPayment;
  payment: CalcPayment;
}

export interface CalcReceiptSummary {
  goodsCents: number;
  extraBilledCents: number;
  totalCents: number;
  paidToOthersCents: number;
  payingNowCents: number;
  leftOwedCents: number;
  cashOutTodayCents: number;
}

export interface CalcRepairItem {
  laborCents: number | undefined;
  laborCostCents: number | undefined;
  partCents: number | undefined;
  partCostCents: number | undefined;
  discount: ItemDiscount | undefined;
}

export interface CalcRepairRequest {
  items: CalcRepairItem[];
}

export interface CalcSharesReply {
  totalCents: number;
  parts: ShareLine[];
}

export interface CalcSharesRequest {
  parts: SharePart[];
}

export interface CalcSourceBreakdown {
  retailCents: number;
  repairsCents: number;
  printCents: number;
  chargesCents: number;
}

export interface CalcWarrantyRequest {
  startsOn: string;
  coverage: WarrantyCoverage;
}

export interface CartLine {
  unit_price_cents: number;
  quantity: number;
  discount: LineDiscount;
  source: LineSource;
}

export interface CartTotals {
  lines: LineTotals[];
  subtotal_cents: number;
  order_discount_cents: number;
  total_cents: number;
  unit_count: number;
  retail_cents: number;
  repairs_cents: number;
  print_cents: number;
  charges_cents: number;
}

export interface CashCountLine {
  id: string;
  valueCents: number;
  count: number;
  subtotalCents: number;
}

export interface ChargeFigure {
  kind: ChargeKind;
  amount_cents: number;
  billed_by: BilledBy;
}

export interface ChargeTotals {
  supplier_billed_cents: number;
  paid_to_others_cents: number;
}

export interface LineMargin {
  profit_each_cents: number;
  lot_profit_cents: number;
  margin_tenths: number;
  below_cost: boolean;
}

export interface LineTotals {
  gross_cents: number;
  discount_cents: number;
  total_cents: number;
}

export interface PaymentState {
  effective_tendered_cents: number;
  change_due_cents: number;
  short_by_cents: number;
  is_cash_short: boolean;
  is_card_short: boolean;
  is_fully_paid: boolean;
  split_allocated_cents: number;
  split_remaining_cents: number;
  is_split_valid: boolean;
  new_customer_balance_cents: number | undefined;
  credit_paid_now_cents: number;
  credit_remainder_cents: number;
  amount_received_cents: number;
}

export interface PrintBlocker {
  itemIndex: number;
  code: PrintBlockerCode;
}

export interface PrintJobPreview {
  totals: PrintJobTotals;
  lines: CalcPrintLine[];
  blockers: PrintBlocker[];
  costKnown: boolean;
}

export interface PrintJobTotals {
  servicesCents: number;
  partsCents: number;
  discountCents: number;
  priceCents: number;
  costCents: number;
}

export interface QuotationBlocker {
  code: QuotationBlockerCode;
  line: number | undefined;
}

export interface RepairBlocker {
  itemIndex: number;
  code: RepairBlockerCode;
}

export interface RepairPreview {
  totals: RepairTotals;
  itemDiscountsCents: number[];
  itemProfitsCents: number[];
  blockers: RepairBlocker[];
}

export interface RepairTotals {
  laborCents: number;
  partsCents: number;
  discountCents: number;
  priceCents: number;
  costCents: number;
}

export interface ShareLine {
  key: string;
  basisPoints: number;
  percent: number;
}

export interface SharePart {
  key: string;
  cents: number;
  wholeCents: number | undefined;
}

export type Allocation = 'value' | 'quantity';

export type BilledBy = 'supplier' | 'third_party';

export type BlockerCode =
  | 'supplier_missing'
  | 'date_invalid'
  | 'reference_too_long'
  | 'no_lines'
  | 'product_missing'
  | 'product_duplicate'
  | 'quantity_missing'
  | 'cost_lot_missing'
  | 'cost_unit_missing'
  | 'margin_missing'
  | 'step_missing'
  | 'margin_unreachable'
  | 'price_missing'
  | 'serials_missing'
  | 'serials_duplicate'
  | 'charge_kind_missing'
  | 'charge_amount_missing'
  | 'charge_billed_by_missing'
  | 'charge_discount_not_on_supplier_bill'
  | 'charge_description_too_long'
  | 'charge_allocation_missing'
  | 'charges_source_missing'
  | 'charges_day_invalid'
  | 'discounts_exceed_line'
  | 'discounts_exceed_bill'
  | 'payment_source_missing'
  | 'payment_category_missing'
  | 'part_amount_missing'
  | 'part_is_whole_bill'
  | 'payment_day_invalid';

export type CalcDiscountType = 'percentage' | 'fixed';

export type CalcPaymentMethod = 'cash' | 'card' | 'online' | 'split';

export type CalcPrintCost = { basis: 'per_unit'; cents: number } | { basis: 'line'; cents: number };

export type CalcSource = 'retail' | 'repair' | 'print' | 'charge';

export type CalcWarrantyReply =
  { kind: 'not_covered' } | { kind: 'lifetime' } | { kind: 'until'; endsOn: string };

export type ChargeKind = 'shipping' | 'customs' | 'handling' | 'insurance' | 'other' | 'discount';

export type CostMode = 'unit' | 'lot';

export type ItemDiscount =
  { type: 'percentage'; basisPoints: number } | { type: 'fixed'; cents: number };

export type LineDiscount =
  { type: 'none' } | { type: 'fixed'; value: number } | { type: 'percentage'; value: number };

export type LineSource = 'retail' | 'repair' | 'print' | 'charge';

export type PaymentMode = 'credit' | 'full' | 'part';

export type PaymentSource = 'drawer' | 'bank' | 'card' | 'online' | 'owner_pocket';

export type PricingMode = 'price' | 'margin';

export type PrintBlockerCode = 'discount_more_than_line';

export type PrintLineKind = 'service' | 'part';

export type QuotationBlockerCode =
  | 'customer_missing'
  | 'no_lines'
  | 'name_missing'
  | 'price_missing'
  | 'quantity_invalid'
  | 'order_discount_negative'
  | 'order_discount_over100'
  | 'valid_until_invalid'
  | 'valid_until_in_past';

export type QuotationDiscountScope = 'per_unit' | 'total';

export type QuotationDiscountType = 'percentage' | 'fixed';

export type RepairBlockerCode = 'discount_more_than_item' | 'discount_on_mixed_item';

export type SplitKind = 'percentage' | 'fixed';

export type TenderMethod = 'cash' | 'card' | 'online' | 'split';

export type WarrantyClock = 'active' | 'expiring_soon' | 'expired';

export type WarrantyCoverage =
  { kind: 'none' } | { kind: 'limited'; value: number; unit: WarrantyUnit } | { kind: 'lifetime' };

export type WarrantyUnit = 'days' | 'weeks' | 'months' | 'years';

/**
 * Works out what an advance leaves held and left to pay.
 */
export function calc_advance(request: CalcAdvanceRequest): CalcAdvanceReply;

/**
 * Totals a cash count by denomination.
 */
export function calc_cash_count(request: CalcCashCountRequest): CalcCashCountReply;

/**
 * Works out a cart and its payment.
 */
export function calc_checkout(request: CalcCheckoutRequest): CalcCheckoutReply;

/**
 * Works out what a repair job earns and the commission on it.
 */
export function calc_earnings(request: CalcEarningsRequest): CalcEarningsReply;

/**
 * Works out what a print job charges and costs from its lines, each line's discount, and what
 * stops it being saved.
 */
export function calc_print_job(request: CalcPrintJobRequest): PrintJobPreview;

/**
 * Works out a quotation; its validity date is checked against today in the browser.
 */
export function calc_quotation(request: CalcQuotationRequest): CalcQuotationReply;

/**
 * Works out a stock receipt.
 */
export function calc_receipt(request: CalcReceiptRequest): CalcReceiptReply;

/**
 * Works out what a repair job charges and costs from its items, each item's discount, and
 * what stops it being saved.
 */
export function calc_repair(request: CalcRepairRequest): RepairPreview;

/**
 * Works out each part's share of its whole.
 */
export function calc_shares(request: CalcSharesRequest): CalcSharesReply;

/**
 * Works out the last day a warranty starting on a given day covers.
 */
export function calc_warranty(request: CalcWarrantyRequest): CalcWarrantyReply;

/**
 * A phone number spaced for reading, never with a digit added or removed.
 */
export function format_phone(text: string): string;

/**
 * The digits a phone search compares, or nothing when the text cannot be a phone number.
 */
export function phone_search_digits(text: string): string | undefined;

/**
 * A phone number without spaces, dashes, dots or brackets, for copying.
 */
export function plain_phone(text: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly calc_advance: (a: any) => [number, number, number];
  readonly calc_cash_count: (a: any) => [number, number, number];
  readonly calc_checkout: (a: any) => [number, number, number];
  readonly calc_earnings: (a: any) => [number, number, number];
  readonly calc_print_job: (a: any) => [number, number, number];
  readonly calc_quotation: (a: any) => [number, number, number];
  readonly calc_receipt: (a: any) => [number, number, number];
  readonly calc_repair: (a: any) => [number, number, number];
  readonly calc_shares: (a: any) => [number, number, number];
  readonly calc_warranty: (a: any) => [number, number, number];
  readonly format_phone: (a: number, b: number) => [number, number];
  readonly phone_search_digits: (a: number, b: number) => [number, number];
  readonly plain_phone: (a: number, b: number) => [number, number];
  readonly __wbindgen_malloc: (a: number, b: number) => number;
  readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
  readonly __wbindgen_exn_store: (a: number) => void;
  readonly __externref_table_alloc: () => number;
  readonly __wbindgen_externrefs: WebAssembly.Table;
  readonly __externref_table_dealloc: (a: number) => void;
  readonly __wbindgen_free: (a: number, b: number, c: number) => void;
  readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init(
  module_or_path?:
    { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>
): Promise<InitOutput>;
