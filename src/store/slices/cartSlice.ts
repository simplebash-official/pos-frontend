import {
  createSlice,
  createSelector,
  isAnyOf,
  nanoid,
  type PayloadAction,
  type UnknownAction,
} from '@reduxjs/toolkit';
import type { AppliedAdvance } from '@/features/advances/types';
import { PAYMENT_METHODS, type PaymentMethod } from '@/constants/payment';
import { STORAGE_KEYS } from '@/constants/storage';
import type {
  ChargeCost,
  Handover,
  Invoice,
  LineSourceType,
  SplitPaymentDetail,
} from '@/features/billing/types';
import type { CentsRange } from '@/features/inventory/lib/priceTiers';
import type { Product } from '@/features/inventory/types';
import type { Quotation } from '@/features/quotations/types';
import type { ProductWarranty } from '@/features/warranties/types';
import { logout } from './authSlice';

export interface CartItem {
  id: string;
  productId: string;
  /**
   * The backend's prefixed key for this line's underlying record — a
   * product's `prod_...` key for a retail line (`productId` there is the
   * Mongo ObjectId hex, kept for existing inventory-matching call sites;
   * `productKey` is what `billing::service::sale::complete_sale` needs to
   * resolve stock). Repair/print lines don't need this separately —
   * `productId` on those lines is already the ticket's key (see
   * `repairsApi.ts`/`printJobsApi.ts`'s `toRepairJob`/`toPrintJob`).
   */
  productKey?: string;
  name: string;
  sku?: string;
  category?: string;
  subcategory?: string;
  /**
   * Price of one unit. For a retail product line this is the price tier the
   * cashier picked (the selling price of the deliveries the units come from),
   * sent to the server as the line's `sellingPriceCents`; a product appears on
   * one line per price.
   */
  unitPriceCents: number;
  quantity: number;
  /**
   * The discount as typed: a percentage of this line or fixed cents; `null` for none. What it comes
   * to, and what the line comes to, are worked out by the server.
   */
  discount: LineDiscountInput | null;
  sourceType?: LineSourceType;
  sourceTicketNumber?: string;
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  originalUnitPriceCents?: number;
  /**
   * What the shop paid for one unit of a retail line, across the deliveries at
   * this price; the server sends it to an Admin only.
   */
  costRangeCents?: CentsRange;
  /**
   * A one-time charge's cost and how it was paid. Absent on a charge that has none yet (from a
   * quotation or an older held cart): the sale cannot be completed until it is added.
   */
  chargeCost?: ChargeCost;
  /** Units in stock at this line's price (the tier's quantity). */
  stockQuantity?: number;
  /** Only present for a serial-tracked product; one entry per unit, kept in sync with `quantity`. */
  serialNumbers?: string[];
  /** The product's warranty when the line was added; absent for repair, print and typed lines. */
  warranty?: ProductWarranty;
  /** A different warranty the cashier chose for this line (sent as `warrantyOverride`). */
  warrantyOverride?: ProductWarranty;
  /**
   * What the cashier chose to do with a repair or print job on this sale. Absent until they pick:
   * a paid sale then means `now`, a credit sale asks (see `features/billing/lib/handover.ts`).
   */
  handover?: Handover;
}

export interface CompletedSaleData {
  invoice: Invoice;
  changeDueCents: number;
}

export type DiscountType = 'percentage' | 'fixed';

export interface LineDiscountInput {
  type: DiscountType;
  value: number;
}

/**
 * The cashier's answer to "who is this bill for?" when a job on it belongs to someone else: the
 * customer being billed (`null` for a walk-in) and the job owners it was answered for.
 */
export interface BillToConfirmation {
  billCustomerKey: string | null;
  jobCustomerKeys: string[];
}

/** What makes up a bill before it is paid; what is typed to pay it is not kept. */
export interface BillSnapshot {
  items: CartItem[];
  customerId: string | null;
  customerName: string | null;
  customerPhone?: string | null;
  // Sales held before these were kept do not have them.
  customerAddress?: string | null;
  customerBalanceCents?: number;
  quotationKey?: string | null;
  dueDate?: string | null;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  billToConfirmation?: BillToConfirmation;
  discountType: DiscountType | null;
  discountValue: number;
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface HeldCart extends BillSnapshot {
  id: string;
  label?: string;
  heldAt: string;
  remindedAt?: string;
}

export interface CartState {
  items: CartItem[];
  lastRemovedItem: { item: CartItem; index: number } | null;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerAddress: string | null;
  customerBalanceCents: number;
  billToConfirmation?: BillToConfirmation;
  discountType: DiscountType | null;
  discountValue: number;
  paymentMethod: PaymentMethod;
  splitPayments: SplitPaymentDetail[];
  isCredit: boolean;
  tenderedAmountCents: number;
  /** For a credit sale: how much the customer pays up front (0 = pay later). */
  creditDepositCents: number;
  /** How that up-front payment was taken. */
  creditDepositMethod: 'cash' | 'card';
  /** Held customer advances chosen to pay part or all of this bill. */
  appliedAdvances: AppliedAdvance[];
  documentSelection: 'receipt' | 'invoice' | 'both' | 'none';
  dueDate: string | null;
  cardRef: string;
  onlineRef: string;
  onlineNote: string;
  notes: string;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  soundEnabled: boolean;
  heldCarts: HeldCart[];
  completedSale: CompletedSaleData | null;
  /** Quotation key if cart was loaded to fulfill a quotation. */
  activeQuotationKey: string | null;
  /** Changes with every new sale, so a screen can start its own typed fields afresh. */
  saleNumber: number;
  /** The sale has been sent and its answer is not here yet: the bill cannot change. */
  isSending: boolean;
  /** Scanned while the sale was being sent; the next sale starts with these. */
  nextSaleItems: CartItem[];
}

/**
 * Carts parked before line discounts were stored as typed hold `discountCents` (and a worked-out
 * `totalCents`) on each line. A parked cart outlives an upgrade, so those lines are read once as a
 * fixed discount of the same amount; the worked-out total is dropped (the server works it out).
 */
const toTypedLineDiscount = (line: Record<string, unknown>): CartItem => {
  const { discountCents, totalCents: _worked, ...rest } = line;
  if ('discount' in rest) return rest as unknown as CartItem;
  const cents = typeof discountCents === 'number' ? discountCents : 0;
  return {
    ...rest,
    discount: cents > 0 ? { type: 'fixed', value: cents } : null,
  } as unknown as CartItem;
};

const loadHeldCartsFromStorage = (): HeldCart[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HELD_CARTS);
    if (!raw) return [];
    const carts = JSON.parse(raw) as Array<HeldCart & { items: Record<string, unknown>[] }>;
    return carts.map((cart) => ({ ...cart, items: cart.items.map(toTypedLineDiscount) }));
  } catch {
    return [];
  }
};

const loadInitialPrintSelection = (): 'receipt' | 'invoice' | 'both' | 'none' => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.PRINT_SELECTION_PAY_NOW);
    if (stored === 'none' || stored === 'receipt' || stored === 'invoice') {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return 'none';
};

const initialState: CartState = {
  items: [],
  lastRemovedItem: null,
  customerId: null,
  customerName: null,
  customerPhone: null,
  customerAddress: null,
  customerBalanceCents: 0,
  discountType: null,
  discountValue: 0,
  paymentMethod: PAYMENT_METHODS.CASH,
  splitPayments: [],
  isCredit: false,
  tenderedAmountCents: 0,
  creditDepositCents: 0,
  creditDepositMethod: 'cash',
  appliedAdvances: [],
  documentSelection: loadInitialPrintSelection(),
  dueDate: null,
  cardRef: '',
  onlineRef: '',
  onlineNote: '',
  notes: '',
  assignedStaffId: null,
  assignedStaffName: null,
  soundEnabled: true,
  heldCarts: loadHeldCartsFromStorage(),
  completedSale: null,
  activeQuotationKey: null,
  saleNumber: 1,
  isSending: false,
  nextSaleItems: [],
};

const resetCartState = (state: CartState) => {
  state.saleNumber += 1;
  state.items = [];
  state.lastRemovedItem = null;
  state.customerId = null;
  state.customerName = null;
  state.customerPhone = null;
  state.customerAddress = null;
  state.customerBalanceCents = 0;
  state.billToConfirmation = undefined;
  state.discountType = null;
  state.discountValue = 0;
  state.paymentMethod = PAYMENT_METHODS.CASH;
  state.isCredit = false;
  state.tenderedAmountCents = 0;
  state.creditDepositCents = 0;
  state.creditDepositMethod = 'cash';
  state.appliedAdvances = [];
  state.dueDate = null;
  state.cardRef = '';
  state.onlineRef = '';
  state.onlineNote = '';
  state.notes = '';
  state.assignedStaffId = null;
  state.assignedStaffName = null;
  state.splitPayments = [];
  state.completedSale = null;
  state.activeQuotationKey = null;
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.PRINT_SELECTION_PAY_NOW);
    if (stored === 'none' || stored === 'receipt' || stored === 'invoice') {
      state.documentSelection = stored;
    } else {
      state.documentSelection = 'none';
    }
  } catch {
    state.documentSelection = 'none';
  }
};

/** Puts an item on the bill, on the line it already has when there is one. */
const addLine = (state: CartState, item: CartItem) => {
  const sourceType = item.sourceType || 'retail';

  // Check existing line item
  let existingIndex = -1;
  if (sourceType === 'charge') {
    // Each charge is its own line: two fees with the same name are still two fees.
    existingIndex = -1;
  } else if (sourceType === 'repair' || sourceType === 'print') {
    if (item.sourceTicketNumber) {
      existingIndex = state.items.findIndex(
        (i) => i.sourceTicketNumber === item.sourceTicketNumber
      );
    }
  } else {
    // One line per product *and price*: the same product picked at two
    // prices is two lines, each drawn from its own deliveries.
    existingIndex = state.items.findIndex(
      (i) =>
        i.productId === item.productId &&
        i.unitPriceCents === item.unitPriceCents &&
        (!i.sourceType || i.sourceType === 'retail')
    );
  }

  if (existingIndex >= 0) {
    const existing = state.items[existingIndex];
    // Service tickets are locked at quantity 1
    const isService = sourceType === 'repair' || sourceType === 'print';
    const newQty = existing.quantity + (isService ? 0 : item.quantity);
    existing.quantity = newQty;
    if (isService) {
      // The ticket may have been re-priced or reassigned since it was first added.
      existing.name = item.name;
      existing.unitPriceCents = item.unitPriceCents;
      existing.assignedEmployeeId = item.assignedEmployeeId;
      existing.assignedEmployeeName = item.assignedEmployeeName;
    }
    if (item.serialNumbers && item.serialNumbers.length > 0) {
      existing.serialNumbers = [...(existing.serialNumbers ?? []), ...item.serialNumbers];
    }

    // Move updated item to the top
    const [moved] = state.items.splice(existingIndex, 1);
    state.items.unshift(moved);
    return;
  }

  // Newest line is inserted at the TOP
  state.items.unshift({ ...item, sourceType });
};

/** Ends this sale and starts the next one with whatever was scanned for it meanwhile. */
const startNextSale = (state: CartState) => {
  const waiting = state.nextSaleItems;
  state.nextSaleItems = [];
  resetCartState(state);
  waiting.forEach((item) => addLine(state, item));
};

export const billSnapshot = (state: CartState): BillSnapshot => ({
  items: [...state.items],
  customerId: state.customerId,
  customerName: state.customerName,
  customerPhone: state.customerPhone,
  customerAddress: state.customerAddress,
  customerBalanceCents: state.customerBalanceCents,
  quotationKey: state.activeQuotationKey,
  dueDate: state.dueDate,
  assignedStaffId: state.assignedStaffId,
  assignedStaffName: state.assignedStaffName,
  billToConfirmation: state.billToConfirmation,
  discountType: state.discountType,
  discountValue: state.discountValue,
  paymentMethod: state.paymentMethod,
  notes: state.notes,
});

/** Starts a new sale with a bill that was saved before. */
const openBill = (state: CartState, bill: BillSnapshot) => {
  resetCartState(state);
  state.items = [...bill.items];
  state.customerId = bill.customerId;
  state.customerName = bill.customerName;
  state.customerPhone = bill.customerPhone ?? null;
  state.customerAddress = bill.customerAddress ?? null;
  state.customerBalanceCents = bill.customerBalanceCents ?? 0;
  state.activeQuotationKey = bill.quotationKey ?? null;
  state.dueDate = bill.dueDate ?? null;
  state.assignedStaffId = bill.assignedStaffId ?? null;
  state.assignedStaffName = bill.assignedStaffName ?? null;
  state.billToConfirmation = bill.billToConfirmation;
  state.discountType = bill.discountType;
  state.discountValue = bill.discountValue;
  state.paymentMethod = bill.paymentMethod;
  state.notes = bill.notes;
};

/** Is there a bill on the counter that still has to be paid? */
export const hasUnpaidBill = (state: CartState): boolean =>
  // A finished sale stays on screen until the next one starts; keeping it would sell it twice.
  state.items.length > 0 && state.completedSale === null;

/** Puts the bill among the held sales; an empty or already paid one has nothing to hold. */
const holdBill = (state: CartState, label?: string) => {
  if (!hasUnpaidBill(state)) return;
  state.heldCarts.push({
    ...billSnapshot(state),
    id: `held-${nanoid()}`,
    label: label?.trim() || state.customerName || state.items[0].name,
    heldAt: new Date().toISOString(),
  });
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem: (state, action: PayloadAction<CartItem>) => {
      if (state.isSending) {
        state.nextSaleItems.push(action.payload);
        return;
      }
      if (state.completedSale) {
        startNextSale(state);
      }
      addLine(state, action.payload);
    },

    removeItem: (state, action: PayloadAction<string>) => {
      const index = state.items.findIndex((item) => item.id === action.payload);
      if (index >= 0) {
        state.lastRemovedItem = { item: state.items[index], index };
        state.items.splice(index, 1);
      }
    },

    undoRemoveItem: (state) => {
      if (state.lastRemovedItem) {
        const { item, index } = state.lastRemovedItem;
        state.items.splice(Math.min(index, state.items.length), 0, item);
        state.lastRemovedItem = null;
      }
    },

    clearLastRemovedItem: (state) => {
      state.lastRemovedItem = null;
    },

    /** What is really left for the given lines (by line id); see `staleStock`. */
    refreshStock: (state, action: PayloadAction<Record<string, number>>) => {
      for (const item of state.items) {
        if (item.id in action.payload) item.stockQuantity = action.payload[item.id];
      }
    },

    updateQuantity: (state, action: PayloadAction<{ id: string; quantity: number }>) => {
      const { id, quantity } = action.payload;
      const index = state.items.findIndex((i) => i.id === id);
      if (index < 0) return;

      const item = state.items[index];

      // Lock quantity to 1 for repair/print jobs, and lock a serial-tracked
      // line's quantity to however many serials were picked when it was
      // added — changing it needs another serial pick, not a free-form
      // stepper edit, so re-adding the product (which does prompt for a
      // serial) is how a serialized line's quantity grows.
      if (
        item.sourceType === 'repair' ||
        item.sourceType === 'print' ||
        (item.serialNumbers && item.serialNumbers.length > 0)
      ) {
        return;
      }

      if (quantity <= 0) {
        state.lastRemovedItem = { item, index };
        state.items.splice(index, 1);
        return;
      }

      item.quantity = quantity;
    },

    /** Gives a line a different warranty than its product's; `null` goes back to the product's. */
    setLineWarrantyOverride: (
      state,
      action: PayloadAction<{ id: string; warranty: ProductWarranty | null }>
    ) => {
      const item = state.items.find((i) => i.id === action.payload.id);
      if (item) {
        item.warrantyOverride =
          action.payload.warranty === null ? undefined : action.payload.warranty;
      }
    },

    /** Chooses whether a repair or print job is handed over with this sale or kept in the shop. */
    setLineChargeCost: (state, action: PayloadAction<{ id: string; cost: ChargeCost }>) => {
      const line = state.items.find((item) => item.id === action.payload.id);
      if (line !== undefined) line.chargeCost = action.payload.cost;
    },
    setLineHandover: (state, action: PayloadAction<{ id: string; handover: Handover }>) => {
      const item = state.items.find((i) => i.id === action.payload.id);
      if (item) {
        item.handover = action.payload.handover;
      }
    },

    updateLineDiscount: (
      state,
      action: PayloadAction<{ id: string; discount: LineDiscountInput | null }>
    ) => {
      const { id, discount } = action.payload;
      const item = state.items.find((i) => i.id === id);
      if (item) {
        item.discount = discount !== null && discount.value > 0 ? discount : null;
      }
    },

    setCustomer: (
      state,
      action: PayloadAction<{
        id: string | null;
        name: string | null;
        phone?: string | null;
        address?: string | null;
        outstandingBalanceCents?: number;
      }>
    ) => {
      if (state.customerId !== action.payload.id) {
        // An advance belongs to one payer: a different customer cannot use it.
        state.appliedAdvances = [];
      }
      state.customerId = action.payload.id;
      state.customerName = action.payload.name;
      state.customerPhone = action.payload.phone ?? null;
      state.customerAddress = action.payload.address ?? null;
      state.customerBalanceCents = action.payload.outstandingBalanceCents ?? 0;
      if (!action.payload.id) {
        state.isCredit = false;
        state.creditDepositCents = 0;
        state.creditDepositMethod = 'cash';
      }
    },

    /** Sets how much of one held advance this bill takes; 0 takes it off the bill. */
    setAppliedAdvance: (state, action: PayloadAction<AppliedAdvance>) => {
      const others = state.appliedAdvances.filter(
        (a) => a.advanceKey !== action.payload.advanceKey
      );
      state.appliedAdvances = action.payload.amountCents > 0 ? [...others, action.payload] : others;
    },

    clearAppliedAdvances: (state) => {
      state.appliedAdvances = [];
    },

    /** Records that the customer now on the bill pays for these job owners' jobs. */
    confirmBillTo: (state, action: PayloadAction<string[]>) => {
      state.billToConfirmation = {
        billCustomerKey: state.customerId,
        jobCustomerKeys: action.payload,
      };
    },

    setTenderedAmountCents: (state, action: PayloadAction<number>) => {
      state.tenderedAmountCents = action.payload;
    },

    setCreditDepositCents: (state, action: PayloadAction<number>) => {
      state.creditDepositCents = Math.max(0, Math.round(action.payload));
    },

    setCreditDepositMethod: (state, action: PayloadAction<'cash' | 'card'>) => {
      state.creditDepositMethod = action.payload;
    },

    setDocumentSelection: (
      state,
      action: PayloadAction<'receipt' | 'invoice' | 'both' | 'none'>
    ) => {
      state.documentSelection = action.payload;
      try {
        if (state.isCredit) {
          localStorage.setItem(STORAGE_KEYS.PRINT_SELECTION_CREDIT, action.payload);
        } else {
          localStorage.setItem(STORAGE_KEYS.PRINT_SELECTION_PAY_NOW, action.payload);
        }
      } catch {
        // Ignore storage errors
      }
    },

    /** The shop's usual document for this kind of customer; the cashier's saved choice is kept. */
    suggestDocument: (state, action: PayloadAction<CartState['documentSelection']>) => {
      state.documentSelection = action.payload;
    },

    setDueDate: (state, action: PayloadAction<string | null>) => {
      state.dueDate = action.payload;
    },

    setDiscount: (state, action: PayloadAction<{ type: DiscountType | null; value: number }>) => {
      state.discountType = action.payload.type;
      state.discountValue = action.payload.value;
    },

    setPaymentMethod: (state, action: PayloadAction<PaymentMethod>) => {
      state.paymentMethod = action.payload;
    },

    setSplitPayments: (state, action: PayloadAction<SplitPaymentDetail[]>) => {
      state.splitPayments = action.payload;
    },

    setIsCredit: (state, action: PayloadAction<boolean>) => {
      if (action.payload && !state.customerId) {
        return;
      }
      state.isCredit = action.payload;
      if (!action.payload) {
        state.creditDepositCents = 0;
        state.creditDepositMethod = 'cash';
      }
      if (action.payload) {
        state.tenderedAmountCents = 0;
        try {
          const stored = localStorage.getItem(STORAGE_KEYS.PRINT_SELECTION_CREDIT);
          if (stored === 'none' || stored === 'invoice') {
            state.documentSelection = stored;
          } else {
            state.documentSelection = 'none';
          }
        } catch {
          state.documentSelection = 'none';
        }
      } else {
        try {
          const stored = localStorage.getItem(STORAGE_KEYS.PRINT_SELECTION_PAY_NOW);
          if (stored === 'none' || stored === 'receipt' || stored === 'invoice') {
            state.documentSelection = stored;
          } else {
            state.documentSelection = 'none';
          }
        } catch {
          state.documentSelection = 'none';
        }
      }
    },

    setCardRef: (state, action: PayloadAction<string>) => {
      state.cardRef = action.payload;
    },

    setOnlineRef: (state, action: PayloadAction<string>) => {
      state.onlineRef = action.payload;
    },

    setOnlineNote: (state, action: PayloadAction<string>) => {
      state.onlineNote = action.payload;
    },

    setNotes: (state, action: PayloadAction<string>) => {
      state.notes = action.payload;
    },

    setAssignedStaff: (
      state,
      action: PayloadAction<{ id: string | null; name: string | null }>
    ) => {
      state.assignedStaffId = action.payload.id;
      state.assignedStaffName = action.payload.name;
    },

    toggleSound: (state) => {
      state.soundEnabled = !state.soundEnabled;
    },

    parkCart: (state, action: PayloadAction<string | undefined>) => {
      if (!hasUnpaidBill(state)) return;
      holdBill(state, action.payload);
      startNextSale(state);
    },

    restoreCart: (state, action: PayloadAction<string>) => {
      const target = state.heldCarts.find((h) => h.id === action.payload);
      if (!target) return;
      holdBill(state);
      openBill(state, target);
      state.heldCarts = state.heldCarts.filter((h) => h.id !== action.payload);
    },

    /** Brings back the bill that was on the counter before a reload or a crash. */
    restoreActiveBill: (state, action: PayloadAction<BillSnapshot>) => {
      if (state.items.length === 0) openBill(state, action.payload);
    },

    /** Another tab changed the held sales. */
    reloadHeldCarts: (state) => {
      state.heldCarts = loadHeldCartsFromStorage();
    },

    deleteHeldCart: (state, action: PayloadAction<string>) => {
      state.heldCarts = state.heldCarts.filter((h) => h.id !== action.payload);
    },

    markHeldCartReminded: (state, action: PayloadAction<string>) => {
      const target = state.heldCarts.find((h) => h.id === action.payload);
      if (!target) return;
      target.remindedAt = new Date().toISOString();
    },

    saleSendingStarted: (state) => {
      state.isSending = true;
    },

    saleSendingEnded: (state) => {
      state.isSending = false;
    },

    completeSaleSuccess: (state, action: PayloadAction<CompletedSaleData>) => {
      // The person who made it signed out meanwhile: there is no bill left to show it on.
      if (state.items.length === 0) return;
      state.completedSale = action.payload;
    },

    setActiveQuotationKey: (state, action: PayloadAction<string | null>) => {
      state.activeQuotationKey = action.payload;
    },

    loadQuotationIntoCart: (
      state,
      action: PayloadAction<{
        quotation: Quotation;
        catalogProducts?: Product[];
      }>
    ) => {
      holdBill(state);
      resetCartState(state);
      const { quotation, catalogProducts = [] } = action.payload;
      state.activeQuotationKey = quotation.key;
      state.customerName = quotation.customerName;
      state.customerPhone = quotation.customerPhone ?? null;
      state.customerAddress = quotation.customerAddress ?? null;
      state.discountType = quotation.discountType;
      state.discountValue = quotation.discountValue;
      state.notes = quotation.notes ?? '';

      const productsByKey = new Map<string, Product>();
      catalogProducts.forEach((p) => productsByKey.set(p.key, p));

      state.items = quotation.items.map((item, index) => {
        const id = `quote_item_${index}_${Date.now()}`;
        if (item.productKey === undefined) {
          // A line with no product is a service or fee: a one-time charge, not an untracked stock item.
          return {
            id,
            productId: `charge-${id}`,
            name: item.name,
            unitPriceCents: item.unitPriceCents,
            originalUnitPriceCents: item.unitPriceCents,
            quantity: item.quantity,
            discount: item.discountCents > 0 ? { type: 'fixed', value: item.discountCents } : null,
            sourceType: 'charge' as LineSourceType,
          };
        }
        const prod = productsByKey.get(item.productKey);
        return {
          id,
          productId: prod ? prod.id : item.productKey,
          productKey: item.productKey,
          name: item.name,
          sku: item.sku ?? prod?.sku,
          category: prod?.category,
          subcategory: prod?.subcategory,
          unitPriceCents: item.unitPriceCents,
          originalUnitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          discount: item.discountCents > 0 ? { type: 'fixed', value: item.discountCents } : null,
          sourceType: 'retail' as LineSourceType,
          stockQuantity: prod?.isService ? undefined : (prod?.stockQuantity ?? 0),
          warranty: prod?.isService ? undefined : prod?.warranty,
        };
      });
    },

    startNewSale: (state) => {
      startNextSale(state);
    },

    clearCart: (state) => {
      startNextSale(state);
      state.documentSelection = 'receipt';
    },
  },
  extraReducers: (builder) => {
    // The bill belongs to the person who made it; the held sales belong to the shop.
    builder.addCase(logout, (state) => {
      state.nextSaleItems = [];
      state.isSending = false;
      resetCartState(state);
    });
  },
});

export const {
  addItem,
  removeItem,
  undoRemoveItem,
  clearLastRemovedItem,
  updateQuantity,
  updateLineDiscount,
  setLineWarrantyOverride,
  setLineHandover,
  setLineChargeCost,
  setCustomer,
  setAppliedAdvance,
  clearAppliedAdvances,
  confirmBillTo,
  setTenderedAmountCents,
  setCreditDepositCents,
  setCreditDepositMethod,
  setDocumentSelection,
  suggestDocument,
  refreshStock,
  setDueDate,
  setDiscount,
  setPaymentMethod,
  setSplitPayments,
  setIsCredit,
  setCardRef,
  setOnlineRef,
  setOnlineNote,
  setNotes,
  setAssignedStaff,
  toggleSound,
  parkCart,
  restoreCart,
  restoreActiveBill,
  reloadHeldCarts,
  deleteHeldCart,
  markHeldCartReminded,
  saleSendingStarted,
  saleSendingEnded,
  completeSaleSuccess,
  setActiveQuotationKey,
  loadQuotationIntoCart,
  startNewSale,
  clearCart,
} = cartSlice.actions;

/** What may still happen while a sale is being sent; every other change to the bill waits. */
const allowedWhileSending = isAnyOf(
  addItem,
  clearLastRemovedItem,
  toggleSound,
  reloadHeldCarts,
  deleteHeldCart,
  markHeldCartReminded,
  saleSendingStarted,
  saleSendingEnded,
  completeSaleSuccess
);

const cartReducer = (state: CartState | undefined, action: UnknownAction): CartState => {
  const changesBill = action.type.startsWith(`${cartSlice.name}/`) && !allowedWhileSending(action);
  return state?.isSending && changesBill ? state : cartSlice.reducer(state, action);
};

export const selectIsSending = (state: { cart: CartState }) => state.cart.isSending;
export const selectSaleNumber = (state: { cart: CartState }) => state.cart.saleNumber;

export const selectCartItems = (state: { cart: CartState }) => state.cart.items;
export const selectActiveQuotationKey = (state: { cart: CartState }) =>
  state.cart.activeQuotationKey;
export const selectCartDiscountType = (state: { cart: CartState }) => state.cart.discountType;
export const selectCartDiscountValue = (state: { cart: CartState }) => state.cart.discountValue;
export const selectHeldCarts = (state: { cart: CartState }) => state.cart.heldCarts;
export const selectLastRemovedItem = (state: { cart: CartState }) => state.cart.lastRemovedItem;
export const selectSoundEnabled = (state: { cart: CartState }) => state.cart.soundEnabled;
export const selectTenderedAmountCents = (state: { cart: CartState }) =>
  state.cart.tenderedAmountCents;
export const selectCreditDepositCents = (state: { cart: CartState }) =>
  state.cart.creditDepositCents;
export const selectCreditDepositMethod = (state: { cart: CartState }) =>
  state.cart.creditDepositMethod;
export const selectDocumentSelection = (state: { cart: CartState }) => state.cart.documentSelection;
export const selectDueDate = (state: { cart: CartState }) => state.cart.dueDate;
export const selectCompletedSale = (state: { cart: CartState }) => state.cart.completedSale;
export const selectPaymentMethod = (state: { cart: CartState }) => state.cart.paymentMethod;
export const selectAppliedAdvances = (state: { cart: CartState }) => state.cart.appliedAdvances;
export const selectAdvanceCents = createSelector([selectAppliedAdvances], (applied) =>
  applied.reduce((sum, a) => sum + a.amountCents, 0)
);
export const selectIsCredit = (state: { cart: CartState }) => state.cart.isCredit;
export const selectCardRef = (state: { cart: CartState }) => state.cart.cardRef;
export const selectOnlineRef = (state: { cart: CartState }) => state.cart.onlineRef;
export const selectOnlineNote = (state: { cart: CartState }) => state.cart.onlineNote;
export const selectNotes = (state: { cart: CartState }) => state.cart.notes;
export const selectAssignedStaffId = (state: { cart: CartState }) => state.cart.assignedStaffId;
export const selectAssignedStaffName = (state: { cart: CartState }) => state.cart.assignedStaffName;
export const selectCustomerInfo = createSelector(
  [
    (state: { cart: CartState }) => state.cart.customerId,
    (state: { cart: CartState }) => state.cart.customerName,
    (state: { cart: CartState }) => state.cart.customerPhone,
    (state: { cart: CartState }) => state.cart.customerAddress,
    (state: { cart: CartState }) => state.cart.customerBalanceCents,
  ],
  (id, name, phone, address, balanceCents) => ({
    id,
    name,
    phone,
    address,
    balanceCents,
  })
);

export const selectBillToConfirmation = (state: { cart: CartState }) =>
  state.cart.billToConfirmation;

/** Lines in the cart. A count for badges; what the cart comes to is worked out by the server. */
export const selectCartItemsCount = createSelector([selectCartItems], (items) => items.length);

/** Units across all lines, for badges. */
export const selectTotalUnitCount = createSelector([selectCartItems], (items) =>
  items.reduce((units, item) => units + item.quantity, 0)
);

// A completed sale's lines stay in `items` so the finished sale keeps rendering, but by then the
// backend has already decremented stock and the refetched product list carries that decrement.
// Anything that treats a cart line as "stock spoken for but not yet sold" must therefore stop at
// the moment the sale completes, or those units get subtracted twice.
const NO_ACTIVE_ITEMS: CartItem[] = [];

export const selectActiveCartItems = createSelector(
  [selectCartItems, selectCompletedSale],
  (items, completedSale) => (completedSale ? NO_ACTIVE_ITEMS : items)
);

/** Retail units held by the in-progress sale, per product id — what the catalog subtracts from stock. */
export const selectReservedQuantityByProductId = createSelector(
  [selectActiveCartItems],
  (items) => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (item.sourceType === 'retail') {
        map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
      }
    }
    return map;
  }
);

/**
 * Retail units held by the in-progress sale per product id, split by price —
 * what the price picker subtracts from each tier.
 */
export const selectReservedQuantityByProductPrice = createSelector(
  [selectActiveCartItems],
  (items) => {
    const map = new Map<string, Map<number, number>>();
    for (const item of items) {
      if (item.sourceType !== 'retail') continue;
      const byPrice = map.get(item.productId) ?? new Map<number, number>();
      byPrice.set(item.unitPriceCents, (byPrice.get(item.unitPriceCents) ?? 0) + item.quantity);
      map.set(item.productId, byPrice);
    }
    return map;
  }
);

export const selectSplitPayments = (state: { cart: CartState }) => state.cart.splitPayments;

export default cartReducer;
