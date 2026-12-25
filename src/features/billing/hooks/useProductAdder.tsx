import { t } from '@/shared/i18n/t';
import { useState, type ReactNode } from 'react';
import { notify } from '@/shared/notify';
import { fetchProductByBarcode, fetchSerialByNumber } from '@/features/inventory/api/productsApi';
import { resolveSerialScan, type SerialScanResult } from '@/features/inventory/lib/serialScan';
import { looksLikeBarcode, resolveProductByBarcode } from '@/features/inventory/lib/barcode';
import { fetchRepairs } from '@/features/repairs/api/repairsApi';
import { billBlocker, billBlockerNotice } from '@/features/repairs';
import { printBillBlockerNotice } from '@/features/print-jobs';
import { fetchPrintJobs } from '@/features/print-jobs/api/printJobsApi';
import { getErrorMessage } from '@/shared/lib/error';
import type { Product, PriceTier } from '@/features/inventory/types';
import type { CartItem } from '@/store/slices/cartSlice';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { PERMISSIONS } from '@/constants/permissions';
import { seedFromTerm, type QuickAddSeed } from '@/features/inventory/lib/quickAddItem';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { SerialNumberPickerModal } from '@/features/inventory/components/SerialNumberPickerModal';
import { PriceTierPickerModal } from '@/features/inventory/components/PriceTierPickerModal';
import { sellingPriceRange, availableTiers } from '@/features/inventory/lib/priceTiers';
import { useCartItems, useCartSound } from './useCart';
import { cartItemFromProduct } from '../lib/cartItemFromProduct';
import { printCartLine } from '../lib/printCartLine';
import { repairCartLine } from '../lib/repairCartLine';
import { playErrorSound, playScanSuccessSound, playScanWarningSound } from '../lib/audio';
import { focusBarcodeScanner } from '../lib/focusScanner';
import type { ChargeLine } from '../lib/quickAddCharge';
import { BundlePickerModal } from '@/features/bundles';
import { QuickAddItemModal } from '../components/QuickAddItemModal';

/** A full ticket number, as typed or read from a job slip's QR code. */
const TICKET_NUMBER = /^(rep|prn|prt)-[\d-]+$/;

type ScannedTicket = { line: CartItem } | { notice: { title: string; message: string } };

/**
 * The job a ticket number names, as its bill line or why it cannot be billed; `null` when there is
 * no such job. Asked of the server per scan: a scanner presses Enter before a lazy list arrives,
 * and the list stops at 200 jobs.
 */
const findTicket = async (ticket: string): Promise<ScannedTicket | null> => {
  const isNamed = (job: { ticketNumber: string }) => job.ticketNumber.toLowerCase() === ticket;
  if (ticket.startsWith('rep')) {
    const repair = (await fetchRepairs({ search: ticket })).find(isNamed);
    if (!repair) return null;
    const blocker = billBlocker(repair);
    return blocker === null
      ? { line: repairCartLine(repair) }
      : { notice: billBlockerNotice(blocker, repair) };
  }
  const printJob = (await fetchPrintJobs({ search: ticket })).find(isNamed);
  if (!printJob) return null;
  const blocker = billBlocker(printJob);
  return blocker === null
    ? { line: printCartLine(printJob) }
    : { notice: printBillBlockerNotice(blocker, printJob) };
};

/** The scan box the adder works with; each billing layout owns its own. */
export interface ScanBox {
  /** What the box holds now: seeds Alt+N quick add. */
  text: string;
  /** Whether Alt+N opens quick add right now. */
  quickAddKeyActive: boolean;
  /** Empties the box, so the next scan is not appended to this one. */
  clear: () => void;
  /** Nothing was added: puts the text back unless more was typed meanwhile. */
  restore: (text: string) => void;
  /** Something went into the cart, or quick add opened: the "nothing found" notice goes. */
  dismissMiss: () => void;
}

export interface ProductAdder {
  /** Adds a product the way a tap on it does: service, out of stock, serial, several prices. */
  addProduct: (product: Product) => void;
  /**
   * Adds what a scan or Enter names: a ticket, an exact SKU or barcode, the only search match, or
   * a serial number. `false` when nothing matched (the error sound has played; the caller shows
   * the miss).
   */
  submitScan: (
    text: string,
    products: readonly Product[],
    matches: readonly Product[]
  ) => Promise<boolean>;
  openQuickAdd: (term: string) => void;
  openBundles: () => void;
  /** Quick add is open to this person (as a stock item or a one-time charge). */
  canQuickAdd: boolean;
  /** Quick add can make a stock item (otherwise only a charge). */
  canQuickAddItem: boolean;
  canUseBundles: boolean;
  /** The pickers and windows the adder opens; render once, beside the scan box. */
  modals: ReactNode;
}

const refocusScanner = () => setTimeout(() => focusBarcodeScanner(true), 50);

/** Everything that decides what happens when a product, a scan or quick add goes into the cart. */
export function useProductAdder(scan: ScanBox): ProductAdder {
  const { add, activeItems, reservedQuantityByProductId, reservedQuantityByProductPrice } =
    useCartItems();
  const { soundEnabled } = useCartSound();

  // The quick-add window adds a stock item (inventory) or a one-time charge (billing); a cashier
  // with only one of the two sees just that one.
  const canUseBundles = useHasPermission(PERMISSIONS.BUNDLES_USE);
  const canQuickAddItem = useHasPermission(PERMISSIONS.INVENTORY_WRITE);
  const canQuickAddCharge = useHasPermission(PERMISSIONS.BILLING_WRITE);
  const canQuickAdd = canQuickAddItem || canQuickAddCharge;

  const [serialPickerProduct, setSerialPickerProduct] = useState<Product | null>(null);
  const [pricePickerProduct, setPricePickerProduct] = useState<Product | null>(null);
  // Set while the quick-add window is open: what the scan box held when it was opened.
  const [quickAddSeed, setQuickAddSeed] = useState<QuickAddSeed | null>(null);
  const [bundlesOpen, setBundlesOpen] = useState(false);

  /** Adds `quantity` units of `p` at the price tier `tier` (its own line per price). */
  const addProductToCart = (
    p: Product,
    tier: PriceTier,
    quantity: number,
    serialNumber?: string
  ) => {
    add(cartItemFromProduct(p, tier, quantity, serialNumber));
    playScanSuccessSound(soundEnabled);
    scan.dismissMiss();
    refocusScanner();
  };

  const addProduct = (p: Product) => {
    if (p.isService) {
      addProductToCart(p, p.priceTiers[0], 1);
      return;
    }
    const remainingStock = p.stockQuantity - (reservedQuantityByProductId.get(p.id) ?? 0);
    if (remainingStock <= 0) {
      // The cheapest price on the shelf (all of it already in the cart), or the last delivery's.
      const prices = sellingPriceRange(p);
      if (prices !== null) {
        const unitPriceCents = prices.min;
        add({
          id: `item-${Date.now()}-${Math.random()}`,
          productId: p.id,
          productKey: p.key,
          name: p.name,
          sku: p.sku,
          category: p.category,
          subcategory: p.subcategory,
          unitPriceCents,
          originalUnitPriceCents: unitPriceCents,
          quantity: 1,
          discount: null,
          sourceType: 'retail',
          stockQuantity: p.stockQuantity,
          warranty: p.warranty,
        });
        playScanWarningSound(soundEnabled);
        notify.info({
          title: t('Added (Out of Stock)'),
          message: `"${p.name}" ${t('was added. It can go on a quotation, but it cannot be sold until there is stock.')}`,
        });
        return;
      }
      playErrorSound(soundEnabled);
      notify.warning({
        title: t('Price Required'),
        message: `"${p.name}" ${t('has never been received, so it has no price. To offer it at your own price, make a quotation on the Quotations page.')}`,
      });
      return;
    }

    if (p.isSerialized) {
      // Every unit of a serial-tracked product needs an explicit pick, so this opens the picker;
      // the picker's onSelect adds the line (at that unit's own price).
      setSerialPickerProduct(p);
      return;
    }

    // A product in stock at one price goes straight in; at several, the cashier picks which price
    // this sale is at.
    const withRoom = availableTiers(
      p.priceTiers,
      reservedQuantityByProductPrice.get(p.id) ?? new Map()
    );
    if (withRoom.length === 1) {
      addProductToCart(p, withRoom[0], 1);
      return;
    }
    setPricePickerProduct(p);
  };

  const alreadyPickedSerialsForProduct = (productKey: string): string[] =>
    activeItems.filter((i) => i.productKey === productKey).flatMap((i) => i.serialNumbers ?? []);

  const openQuickAdd = (term: string) => {
    setQuickAddSeed(seedFromTerm(term));
    scan.dismissMiss();
  };

  const closeQuickAdd = () => {
    setQuickAddSeed(null);
    refocusScanner();
  };

  // A freshly saved item is in stock at exactly one price, so it goes straight into the cart.
  const handleQuickAdded = (product: Product) => {
    const newTier = product.priceTiers[0];
    if (newTier === undefined) {
      notify.warning({
        title: t('Item saved'),
        message: `"${product.name}" ${t('was saved but could not be added to the cart. Search for it to add it.')}`,
      });
      return;
    }
    addProductToCart(product, newTier, 1);
    scan.clear();
    notify.success({
      title: t('Item added'),
      message: `"${product.name}" ${t('was saved and added to the cart.')}`,
    });
  };

  // A charge is not tracked in stock, so it goes straight into the cart as its own line.
  const handleChargeAdded = (charge: ChargeLine) => {
    const id = `item-${Date.now()}-${Math.random()}`;
    add({
      id,
      productId: `charge-${id}`,
      name: charge.name,
      unitPriceCents: charge.unitPriceCents,
      originalUnitPriceCents: charge.unitPriceCents,
      quantity: charge.quantity,
      discount: null,
      sourceType: 'charge',
      chargeCost: charge.cost,
    });
    playScanSuccessSound(soundEnabled);
    scan.clear();
    notify.success({
      title: t('Charge added'),
      message: `"${charge.name}" ${t('was added to the cart.')}`,
    });
  };

  useAppShortcuts(
    [{ key: ['Alt+N'], ignoreInput: true, handler: () => openQuickAdd(scan.text) }],
    canQuickAdd && scan.quickAddKeyActive && quickAddSeed === null
  );

  const submitScan = async (
    text: string,
    products: readonly Product[],
    matches: readonly Product[]
  ): Promise<boolean> => {
    const scanned = text.trim();
    const term = scanned.toLowerCase();
    // Empty the box before anything is looked up, so the next scan isn't appended to this one.
    scan.clear();
    scan.dismissMiss();

    // 1. A ticket number (e.g. REP-000004). A SKU spelled the same way stays a product.
    if (TICKET_NUMBER.test(term) && !products.some((p) => p.sku.toLowerCase() === term)) {
      let found: ScannedTicket | null;
      try {
        found = await findTicket(term);
      } catch (error) {
        playErrorSound(soundEnabled);
        notify.error({
          title: term.startsWith('rep')
            ? t('Could not add the repair')
            : t('Could not add the print job'),
          message: `${scanned}: ${getErrorMessage(error)}`,
        });
        return true;
      }
      if (found !== null) {
        if ('line' in found) {
          add(found.line);
          playScanSuccessSound(soundEnabled);
        } else {
          playErrorSound(soundEnabled);
          notify.error(found.notice);
        }
        return true;
      }
      // No such job: treat it as any other scan.
    }

    // 2a. Exact SKU match (a SKU isn't purely digits, so compare it as typed).
    const skuMatch = products.find((p) => p.sku.toLowerCase() === term);
    if (skuMatch) {
      addProduct(skuMatch);
      return true;
    }

    let unit: SerialScanResult;
    try {
      // 2b. Exact barcode match — digit-normalized (so "890 123" finds "890123"), with a server
      // lookup for a product that isn't in the loaded catalog.
      if (looksLikeBarcode(term)) {
        const byBarcode = await resolveProductByBarcode(term, products, fetchProductByBarcode);
        if (byBarcode) {
          addProduct(byBarcode);
          return true;
        }
      }

      // 3. The search found exactly one product: Enter adds it.
      if (matches.length === 1) {
        addProduct(matches[0]);
        return true;
      }

      // 3b. A serial number from a serial label: adds that exact unit at its own price. The text
      // as typed: serial numbers match exactly, and `term` is lowercased.
      unit = await resolveSerialScan(scanned, fetchSerialByNumber);
    } catch (error) {
      playErrorSound(soundEnabled);
      notify.error({
        title: t('Could not look up this code'),
        message: `${scanned}: ${getErrorMessage(error)}`,
      });
      scan.restore(scanned);
      return true;
    }
    if (unit.kind === 'found') {
      const { product, serial, sellingPriceCents } = unit.lookup;
      if (alreadyPickedSerialsForProduct(product.key).includes(serial.serialNumber)) {
        playErrorSound(soundEnabled);
        notify.warning({
          title: t('Already in this sale'),
          message: `${serial.serialNumber} ${t('is already on the bill.')}`,
        });
        return true;
      }
      const tier = product.priceTiers.find(
        (candidate) => candidate.sellingPriceCents === sellingPriceCents
      );
      if (tier) {
        addProductToCart(product, tier, 1, serial.serialNumber);
        return true;
      }
    }
    if (unit.kind === 'sold') {
      playErrorSound(soundEnabled);
      notify.error({
        title: t('Already sold'),
        message: `${scanned} ${t('is not in stock any more.')}`,
      });
      return true;
    }

    // 4. Nothing matched.
    playErrorSound(soundEnabled);
    scan.restore(scanned);
    return false;
  };

  const modals = (
    <>
      <SerialNumberPickerModal
        opened={serialPickerProduct !== null}
        onClose={() => setSerialPickerProduct(null)}
        productName={serialPickerProduct?.name ?? ''}
        productKey={serialPickerProduct?.key ?? ''}
        warranty={serialPickerProduct === null ? null : serialPickerProduct.warranty}
        excludeSerialNumbers={
          serialPickerProduct ? alreadyPickedSerialsForProduct(serialPickerProduct.key) : []
        }
        onSelect={(serialNumber, sellingPriceCents) => {
          if (!serialPickerProduct) return;
          const tier = serialPickerProduct.priceTiers.find(
            (candidate) => candidate.sellingPriceCents === sellingPriceCents
          );
          if (tier) addProductToCart(serialPickerProduct, tier, 1, serialNumber);
        }}
      />

      {quickAddSeed !== null && (
        <QuickAddItemModal
          opened
          onClose={closeQuickAdd}
          seed={quickAddSeed}
          onCreated={handleQuickAdded}
          onChargeAdded={handleChargeAdded}
        />
      )}

      {canUseBundles && bundlesOpen && (
        <BundlePickerModal
          opened
          onClose={() => {
            setBundlesOpen(false);
            refocusScanner();
          }}
        />
      )}

      {pricePickerProduct !== null && (
        <PriceTierPickerModal
          key={pricePickerProduct.id}
          opened
          onClose={() => setPricePickerProduct(null)}
          product={pricePickerProduct}
          reservedByPrice={reservedQuantityByProductPrice.get(pricePickerProduct.id) ?? new Map()}
          onSelect={(tier, quantity) => addProductToCart(pricePickerProduct, tier, quantity)}
        />
      )}
    </>
  );

  return {
    addProduct,
    submitScan,
    openQuickAdd,
    openBundles: () => setBundlesOpen(true),
    canQuickAdd,
    canQuickAddItem,
    canUseBundles,
    modals,
  };
}
