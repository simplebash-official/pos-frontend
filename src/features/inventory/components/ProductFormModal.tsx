import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import {
  Modal,
  TextInput,
  NumberInput,
  Select,
  Button,
  Group,
  Stack,
  Text,
  Badge,
  Paper,
  Box,
  Switch,
  ThemeIcon,
  ActionIcon,
  Grid,
  Tooltip,
} from '@mantine/core';
import {
  IconBarcode,
  IconTag,
  IconBox,
  IconAlertTriangle,
  IconBuildingStore,
  IconPlus,
  IconTrash,
  IconReceipt,
  IconTrendingUp,
  IconCalculator,
} from '@tabler/icons-react';
import { notify } from '@/shared/notify';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import { useAllSuppliers } from '@/features/suppliers/hooks/useSuppliers';
import { Product, CreateProductInput, UpdateProductInput, ProductSupplierIntake } from '../types';
import { isValidManualBarcode } from '../lib/barcode';
import { useCategories, useValidCategories } from '../hooks/useCategories';
import { ProductWarrantyFields, profileProblem, toProfileInput } from '@/features/warranties';
import type { ProductWarranty } from '@/features/warranties';
import { freePriceHint } from '@/shared/lib/billAmount';
import { toCents, formatMoney } from '@/shared/lib/money';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useGlobalCalculator } from '@/shared/components/calculator';
import { ApiError } from '@/shared/types/common';
import { CURRENCY } from '@/constants';

export interface SupplierIntakeRow {
  id: string;
  supplierKey: string;
  quantity: number | string;
  costPrice: number | string;
  /** What this supplier's units sell for — each delivery keeps its own price. */
  sellingPrice: number | string;
  referenceNo: string;
  notes: string;
}

export interface ProductFormModalProps {
  opened: boolean;
  onClose: () => void;
  onSubmit: (values: CreateProductInput | UpdateProductInput) => Promise<void>;
  productToEdit?: Product | null;
  loading?: boolean;
}

interface FormContentProps {
  productToEdit?: Product | null;
  onClose: () => void;
  onSubmit: (values: CreateProductInput | UpdateProductInput) => Promise<void>;
  loading?: boolean;
}

const ProductFormContent = ({
  productToEdit,
  onClose,
  onSubmit,
  loading = false,
}: FormContentProps) => {
  const isEditing = Boolean(productToEdit);
  const isMobile = useIsMobile();

  const { data: validCategories } = useValidCategories();
  const isAdmin = useIsAdmin();
  const { data: suppliers } = useAllSuppliers({ enabled: !isEditing && isAdmin });

  // Multi-supplier intake rows (Create Mode Only)
  const [supplierIntakes, setSupplierIntakes] = useState<SupplierIntakeRow[]>([]);

  const handleAddSupplierIntake = () => {
    setSupplierIntakes((prev) => [
      ...prev,
      {
        id: `intake-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        supplierKey: '',
        quantity: '',
        costPrice: '',
        sellingPrice: '',
        referenceNo: '',
        notes: '',
      },
    ]);
  };

  const handleRemoveSupplierIntake = (id: string) => {
    setSupplierIntakes((prev) => prev.filter((row) => row.id !== id));
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated[`supplier_${id}_key`];
      delete updated[`supplier_${id}_qty`];
      delete updated[`supplier_${id}_cost`];
      delete updated[`supplier_${id}_price`];
      return updated;
    });
  };

  const handleUpdateSupplierIntake = (
    id: string,
    field: keyof SupplierIntakeRow,
    value: unknown
  ) => {
    setSupplierIntakes((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        return { ...row, [field]: value };
      })
    );
    if (field === 'supplierKey') {
      setErrors((prev) => ({ ...prev, [`supplier_${id}_key`]: '' }));
    } else if (field === 'quantity') {
      setErrors((prev) => ({ ...prev, [`supplier_${id}_qty`]: '' }));
    } else if (field === 'costPrice') {
      setErrors((prev) => ({ ...prev, [`supplier_${id}_cost`]: '' }));
    } else if (field === 'sellingPrice') {
      setErrors((prev) => ({ ...prev, [`supplier_${id}_price`]: '' }));
    }
  };

  const { totalIntakeQuantity, totalIntakeCostCents } = useMemo(() => {
    let quantity = 0;
    let costCents = 0;

    for (const row of supplierIntakes) {
      const qty = Number(row.quantity) > 0 ? Number(row.quantity) : 0;
      const unitCents = toCents(Number(row.costPrice) > 0 ? Number(row.costPrice) : 0);
      quantity += qty;
      costCents += qty * unitCents;
    }

    return { totalIntakeQuantity: quantity, totalIntakeCostCents: costCents };
  }, [supplierIntakes]);

  const getAvailableSupplierOptions = (currentRowId: string, currentSelectedKey: string) => {
    const chosenKeysInOtherRows = new Set(
      supplierIntakes
        .filter((row) => row.id !== currentRowId && row.supplierKey)
        .map((row) => row.supplierKey)
    );

    return suppliers
      .filter((s) => !chosenKeysInOtherRows.has(s.key) || s.key === currentSelectedKey)
      .map((s) => ({
        value: s.key,
        label: `${s.name}${s.contactPerson ? ` (${s.contactPerson})` : ''}`,
      }));
  };

  // Barcode states
  const [autoGenerateBarcode, setAutoGenerateBarcode] = useState(true);
  const [manualBarcode, setManualBarcode] = useState(productToEdit?.barcode ?? '');

  // Core Product info
  const [name, setName] = useState(productToEdit?.name ?? '');
  const [categoryKey, setCategoryKey] = useState<string | null>(productToEdit?.categoryKey ?? null);
  const [subcategoryKey, setSubcategoryKey] = useState<string | null>(
    productToEdit?.subcategoryKey ?? null
  );
  // Prices belong to the stock a product is created with (its opening
  // delivery); after that each delivery is priced on its own.
  const [costPrice, setCostPrice] = useState<number | string>('');
  const [sellingPrice, setSellingPrice] = useState<number | string>(
    typeof productToEdit?.servicePriceCents === 'number'
      ? productToEdit.servicePriceCents / 100
      : ''
  );
  // A service (a photocopy, lamination) has one price and no stock. Fixed once created.
  const [isService, setIsService] = useState(productToEdit?.isService ?? false);
  // '' means no low-stock alert.
  const [minStockThreshold, setMinStockThreshold] = useState<number | string>(
    productToEdit && productToEdit.minStockThreshold !== null ? productToEdit.minStockThreshold : ''
  );
  const [stockQuantity, setStockQuantity] = useState<number | string>('');

  // Serial number & warranty tracking
  const [isSerialized, setIsSerialized] = useState(productToEdit?.isSerialized ?? false);
  // Only a new item that counts plain units can be saved with stock: a service has none, and the
  // units of an item with serial numbers are received with their numbers.
  const takesStartingStock = !isEditing && !isService && !isSerialized;
  // The units already in stock have no serial numbers (or would lose them).
  const hasStockNow = Boolean(productToEdit) && productToEdit?.stockQuantity !== 0;
  // Supplier deliveries are receipts, which only an Admin records.
  const takesSupplierIntakes = takesStartingStock && isAdmin;
  const hasSupplierIntakes = takesSupplierIntakes && supplierIntakes.length > 0;
  const [warranty, setWarranty] = useState<ProductWarranty>(
    productToEdit === undefined || productToEdit === null
      ? { coverage: { kind: 'none' } }
      : {
          ...productToEdit.warranty,
          warrantyType:
            productToEdit.warranty.coverage.kind === 'none'
              ? undefined
              : (productToEdit.warranty.warrantyType ?? 'shop'),
        }
  );
  // A new product takes its category's warranty until the person changes it themselves.
  const [warrantyTouched, setWarrantyTouched] = useState(isEditing);
  const { data: categoryList } = useCategories();
  const categoryTemplate = useMemo(() => {
    const category = categoryList.find((c) => c.key === categoryKey);
    return category?.warrantyTemplate === undefined
      ? undefined
      : { categoryName: category.name, warranty: category.warrantyTemplate };
  }, [categoryList, categoryKey]);

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Computed Profit & Margin Analytics for the opening stock
  const effectiveUnitCost = Number(costPrice || 0);

  const effectiveSellingPrice = Number(sellingPrice || 0);
  const unitProfit = effectiveSellingPrice - effectiveUnitCost;
  const profitMarginPct =
    effectiveSellingPrice > 0 ? (unitProfit / effectiveSellingPrice) * 100 : 0;
  const markupPct = effectiveUnitCost > 0 ? (unitProfit / effectiveUnitCost) * 100 : 0;
  const showProfitMargin = effectiveSellingPrice > 0 && effectiveUnitCost > 0;
  const { openCalculator } = useGlobalCalculator();

  const renderCalcButton = (
    currentVal: number | string,
    onApply: (num: number) => void,
    fieldTitle: string
  ) => (
    <Tooltip label={t('Calculator (Alt+C)')} withArrow position="top">
      <ActionIcon
        size="sm"
        variant="subtle"
        color="idle"
        tabIndex={-1}
        onClick={() =>
          openCalculator({
            title: fieldTitle,
            initialValue: currentVal !== '' ? String(currentVal) : undefined,
            onSelectResult: (val) => {
              const parsed = parseFloat(val);
              if (!isNaN(parsed) && parsed >= 0) {
                onApply(parsed);
              }
            },
          })
        }
        aria-label={t('Open Calculator')}
      >
        <IconCalculator size={15} />
      </ActionIcon>
    </Tooltip>
  );

  const categoryOptions = useMemo(
    () => validCategories.map((c) => ({ value: c.key, label: c.name })),
    [validCategories]
  );

  const subcategoryOptions = useMemo(() => {
    const selected = validCategories.find((c) => c.key === categoryKey);
    return (selected?.subcategories ?? []).map((s) => ({ value: s.key, label: s.name }));
  }, [validCategories, categoryKey]);

  const handleCategoryChange = (value: string | null) => {
    setCategoryKey(value);
    setSubcategoryKey(null);
    if (!warrantyTouched) {
      const template = categoryList.find((c) => c.key === value)?.warrantyTemplate;
      setWarranty(
        template === undefined
          ? { coverage: { kind: 'none' } }
          : {
              ...template,
              warrantyType:
                template.coverage.kind === 'none' ? undefined : (template.warrantyType ?? 'shop'),
            }
      );
    }
    if (errors.categoryKey) setErrors((prev) => ({ ...prev, categoryKey: '' }));
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = 'Product name is required';
    if (!categoryKey) newErrors.categoryKey = 'Select a category';
    if (!subcategoryKey) newErrors.subcategoryKey = 'Select a subcategory';
    const warrantyToValidate: ProductWarranty =
      warranty.coverage.kind === 'none'
        ? warranty
        : { ...warranty, warrantyType: warranty.warrantyType ?? 'shop' };
    const warrantyError = isService ? null : profileProblem(warrantyToValidate);
    if (warrantyError !== null) newErrors.warranty = warrantyError;

    // Barcode validation: on create when manual entry is chosen, and on edit
    // whenever the barcode field has been changed from what the product had.
    const barcodeChanged = isEditing && manualBarcode.trim() !== (productToEdit?.barcode ?? '');
    if ((!isEditing && !autoGenerateBarcode) || barcodeChanged) {
      const trimmed = manualBarcode.trim();
      if (trimmed && !isValidManualBarcode(trimmed)) {
        newErrors.barcode = 'A barcode should be 8 to 14 numbers, with no letters or spaces';
      }
    }

    if (isService) {
      if (sellingPrice === '' || !(Number(sellingPrice) >= 0)) {
        newErrors.sellingPrice = t('Enter the price, or 0 to give it free');
      }
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    }

    const hasOpeningStock = takesStartingStock && !hasSupplierIntakes && Number(stockQuantity) > 0;
    if (hasOpeningStock) {
      if (costPrice === '' || Number(costPrice) < 0 || isNaN(Number(costPrice))) {
        newErrors.costPrice = 'Enter a valid cost price';
      }
      if (sellingPrice === '' || Number(sellingPrice) < 0 || isNaN(Number(sellingPrice))) {
        newErrors.sellingPrice = t('Enter the price, or 0 to give it free');
      }
    } else if (
      takesStartingStock &&
      !hasSupplierIntakes &&
      (costPrice !== '' || sellingPrice !== '')
    ) {
      // A price is saved with the stock it belongs to; with no stock it would be lost.
      newErrors.sellingPrice =
        'Add the starting stock to keep this price, or clear the prices and set them when stock arrives';
    }

    // Empty means no alert; anything typed must be a whole number of at least 0.
    if (minStockThreshold !== '' && !(Number(minStockThreshold) >= 0)) {
      newErrors.minStockThreshold = 'Enter a valid threshold';
    }

    if (
      takesStartingStock &&
      !hasSupplierIntakes &&
      (stockQuantity === '' || Number(stockQuantity) < 0 || isNaN(Number(stockQuantity)))
    ) {
      newErrors.stockQuantity = 'Enter a valid starting stock quantity';
    }

    // Validate supplier intake rows
    if (hasSupplierIntakes) {
      const seenSupplierKeys = new Set<string>();
      supplierIntakes.forEach((row) => {
        if (!row.supplierKey) {
          newErrors[`supplier_${row.id}_key`] = 'Pick a supplier';
        } else if (seenSupplierKeys.has(row.supplierKey)) {
          newErrors[`supplier_${row.id}_key`] = 'This supplier is already added above';
        } else {
          seenSupplierKeys.add(row.supplierKey);
        }

        if (row.quantity === '' || Number(row.quantity) < 1 || isNaN(Number(row.quantity))) {
          newErrors[`supplier_${row.id}_qty`] = 'Quantity must be at least 1';
        }

        if (row.costPrice === '' || !(Number(row.costPrice) > 0)) {
          newErrors[`supplier_${row.id}_cost`] = 'Enter a valid unit cost';
        }

        if (
          row.sellingPrice === '' ||
          Number(row.sellingPrice) < 0 ||
          isNaN(Number(row.sellingPrice))
        ) {
          newErrors[`supplier_${row.id}_price`] = 'Enter the price these units sell for';
        }
      });
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !categoryKey || !subcategoryKey) return;
    const alertLevel = minStockThreshold === '' ? null : Number(minStockThreshold);

    if (isEditing) {
      const payload: UpdateProductInput = {
        name: name.trim(),
        categoryKey,
        subcategoryKey,
        ...(isService
          ? { servicePriceCents: toCents(Number(sellingPrice)) }
          : {
              minStockThreshold: alertLevel,
              isSerialized,
              warranty: toProfileInput(warranty),
            }),
      };

      // Only send `barcode` when it actually changed — an unchanged value would
      // pointlessly flip its source to "manual".
      const trimmedBarcode = manualBarcode.trim();
      if (trimmedBarcode && trimmedBarcode !== (productToEdit?.barcode ?? '')) {
        payload.barcode = trimmedBarcode;
      }

      try {
        await onSubmit(payload);
        onClose();
      } catch (err: unknown) {
        handleApiError(err);
      }
    } else {
      const suppliersPayload: ProductSupplierIntake[] = hasSupplierIntakes
        ? supplierIntakes.map((row) => ({
            supplierKey: row.supplierKey,
            quantity: Number(row.quantity),
            costPriceCents: toCents(Number(row.costPrice)),
            sellingPriceCents: toCents(Number(row.sellingPrice)),
            referenceNo: row.referenceNo.trim() || undefined,
            notes: row.notes.trim() || undefined,
          }))
        : [];

      // Whatever was typed into the stock fields before a switch hid them is not sent.
      const openingQuantity =
        takesStartingStock && !hasSupplierIntakes ? Number(stockQuantity || 0) : 0;

      const payload: CreateProductInput = {
        name: name.trim(),
        categoryKey,
        subcategoryKey,
        openingStock:
          openingQuantity > 0
            ? {
                quantity: openingQuantity,
                unitCostCents: toCents(Number(costPrice)),
                sellingPriceCents: toCents(Number(sellingPrice)),
              }
            : undefined,
        minStockThreshold: alertLevel,
        suppliers: suppliersPayload.length > 0 ? suppliersPayload : undefined,
        isSerialized,
        warranty: toProfileInput(warranty),
      };
      if (isService) {
        Object.assign(payload, {
          isService: true,
          servicePriceCents: toCents(Number(sellingPrice)),
          minStockThreshold: null,
          isSerialized: false,
          warranty: { coverage: { kind: 'none' } },
        });
      }

      if (autoGenerateBarcode) {
        payload.autoGenerateBarcode = true;
      } else {
        payload.autoGenerateBarcode = false;
        if (manualBarcode.trim()) {
          payload.barcode = manualBarcode.trim();
        }
      }

      try {
        await onSubmit(payload);
        onClose();
      } catch (err: unknown) {
        handleApiError(err);
      }
    }
  };

  const handleApiError = (err: unknown) => {
    const apiError = err as ApiError | undefined;
    const message =
      apiError?.message ?? (err instanceof Error ? err.message : 'Failed to save product');
    const code = apiError?.code;
    const statusCode = apiError?.statusCode;

    if (
      code === 'BARCODE_ALREADY_EXISTS' ||
      statusCode === 409 ||
      message.toLowerCase().includes('barcode')
    ) {
      setErrors((prev) => ({
        ...prev,
        barcode: message.includes('already exists')
          ? message
          : `A product with barcode "${manualBarcode.trim()}" already exists`,
      }));
    } else if (
      message.toLowerCase().includes('category') ||
      message.toLowerCase().includes('subcategory')
    ) {
      setErrors((prev) => ({ ...prev, categoryKey: message }));
    } else if (message.toLowerCase().includes('supplier')) {
      notify.error({
        title: 'Please check the supplier details',
        message,
      });
    } else {
      notify.error({
        title: 'Error Saving Product',
        message,
      });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        {/* Category Selection */}
        <Group grow align="flex-start">
          <Select
            label={t('Category')}
            placeholder={t('Select a category')}
            data={categoryOptions}
            value={categoryKey}
            onChange={handleCategoryChange}
            error={errors.categoryKey}
            disabled={isEditing}
            required
            searchable
          />
          <Select
            label={t('Subcategory')}
            placeholder={categoryKey ? 'Select subcategory' : 'Choose category first'}
            data={subcategoryOptions}
            value={subcategoryKey}
            onChange={(val) => {
              setSubcategoryKey(val);
              if (errors.subcategoryKey) setErrors((prev) => ({ ...prev, subcategoryKey: '' }));
            }}
            error={errors.subcategoryKey}
            disabled={!categoryKey || isEditing}
            required
            searchable
          />
        </Group>

        {/* Product Name */}
        <TextInput
          label={t('Product Name')}
          placeholder={t('e.g. iPhone 15 Pro Max Tempered Glass')}
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
          }}
          error={errors.name}
          required
          leftSection={<IconTag size={16} />}
        />

        <Box
          p="sm"
          style={{
            borderRadius: 'var(--mantine-radius-default)',
            border: '1px solid var(--border)',
            backgroundColor: 'var(--bg-app)',
          }}
        >
          <Group justify="space-between" align="center" wrap="nowrap">
            <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
              <Text size="sm" fw={700} c="var(--text-primary)" lh={1.3}>
                {t('Service (no stock count)')}
              </Text>
              <Text size="xs" c="dimmed" lh={1.3}>
                {t(
                  'For work like photocopies or lamination. It has one price and never runs out. This cannot be changed later.'
                )}
              </Text>
            </Stack>
            <Switch
              checked={isService}
              onChange={(e) => {
                setIsService(e.currentTarget.checked);
                setErrors({});
              }}
              disabled={isEditing}
              color="brand"
              size="md"
              aria-label={t('Service (no stock count)')}
            />
          </Group>
        </Box>

        {isService && (
          <NumberInput
            label={t('Selling Price (Rs.)')}
            placeholder={t('Enter the price')}
            description={freePriceHint(sellingPrice)}
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            decimalScale={2}
            min={0}
            allowNegative={false}
            value={sellingPrice}
            onChange={(val) => {
              setSellingPrice(val);
              if (errors.sellingPrice) setErrors((prev) => ({ ...prev, sellingPrice: '' }));
            }}
            error={errors.sellingPrice}
            leftSection={
              <Text size="xs" fw={700} c="dimmed">
                {CURRENCY.symbol}
              </Text>
            }
            rightSection={renderCalcButton(
              sellingPrice,
              (n) => {
                setSellingPrice(n);
                if (errors.sellingPrice) setErrors((prev) => ({ ...prev, sellingPrice: '' }));
              },
              t('Calculate Selling Price')
            )}
            required
          />
        )}

        {/* Multi-Supplier Intake Section (Create Mode Only) */}
        {takesSupplierIntakes && (
          <Stack gap={8}>
            <Group justify="space-between" align="center">
              <Group gap="xs" align="center">
                <Text
                  size="xs"
                  fw={700}
                  c="dimmed"
                  tt="uppercase"
                  style={{ letterSpacing: '0.05em' }}
                >
                  {t('Suppliers & Stock Received')}
                </Text>
                {hasSupplierIntakes && (
                  <Badge size="xs" variant="light" color="brand">
                    {supplierIntakes.length}{' '}
                    {supplierIntakes.length === 1 ? 'Supplier' : 'Suppliers'} ·{' '}
                    {totalIntakeQuantity} {t('Units')}
                  </Badge>
                )}
              </Group>

              {hasSupplierIntakes && (
                <Button
                  size="xs"
                  variant="subtle"
                  color="brand"
                  leftSection={<IconPlus size={14} />}
                  onClick={handleAddSupplierIntake}
                >
                  {t('Add Another Supplier')}
                </Button>
              )}
            </Group>

            {hasSupplierIntakes && (
              <Text size="xs" c="dimmed">
                {t(
                  'Bought this item from more than one place? Add each supplier separately with\n                                              &quot;Add Another Supplier&quot;.'
                )}
              </Text>
            )}

            {supplierIntakes.length === 0 ? (
              <Box
                onClick={handleAddSupplierIntake}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleAddSupplierIntake();
                  }
                }}
                p="sm"
                style={{
                  borderRadius: 'var(--mantine-radius-default)',
                  border: '1.5px dashed var(--border-strong)',
                  backgroundColor: 'var(--bg-hover)',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                <Group justify="space-between" align="center" wrap="nowrap">
                  <Group gap="sm" align="center" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                    <ThemeIcon
                      size={36}
                      radius="var(--mantine-radius-default)"
                      variant="light"
                      color="brand"
                      style={{ flexShrink: 0 }}
                    >
                      <IconBuildingStore size={18} stroke={1.6} />
                    </ThemeIcon>
                    <div style={{ minWidth: 0 }}>
                      <Text size="sm" fw={600} c="var(--text-primary)" lineClamp={2}>
                        {t('Who did you buy this from?')}
                      </Text>
                      <Text size="xs" c="dimmed" lineClamp={2}>
                        {t(
                          'Add one supplier, or add several if you bought this item from more than one\n                                                                      place. You can skip this.'
                        )}
                      </Text>
                    </div>
                  </Group>
                  <Button
                    size="xs"
                    variant="light"
                    color="brand"
                    leftSection={<IconPlus size={14} />}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddSupplierIntake();
                    }}
                    style={{ flexShrink: 0 }}
                  >
                    {t('Add Supplier')}
                  </Button>
                </Group>
              </Box>
            ) : (
              <Stack gap="xs">
                {supplierIntakes.map((row, index) => {
                  const availableOptions = getAvailableSupplierOptions(row.id, row.supplierKey);

                  return (
                    <Paper
                      key={row.id}
                      withBorder
                      p="sm"
                      radius="var(--mantine-radius-default)"
                      bg="var(--bg-inset)"
                      style={{
                        borderColor: 'var(--border)',
                      }}
                    >
                      <Stack gap="xs">
                        {/* Card Header */}
                        <Group justify="space-between" align="center">
                          <Group gap="xs" align="center">
                            <Badge size="sm" variant="light" color="brand">
                              {t('Supplier')} {index + 1}
                            </Badge>
                          </Group>
                          <Tooltip label={t('Remove this supplier')} position="top">
                            <ActionIcon
                              size="sm"
                              color="error"
                              variant="subtle"
                              onClick={() => handleRemoveSupplierIntake(row.id)}
                              aria-label={`Remove supplier ${index + 1}`}
                            >
                              <IconTrash size={15} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>

                        {/* Vendor Select */}
                        <Select
                          label={t('Supplier')}
                          placeholder={t('Search or pick a supplier')}
                          data={availableOptions}
                          value={row.supplierKey || null}
                          onChange={(val) =>
                            handleUpdateSupplierIntake(row.id, 'supplierKey', val || '')
                          }
                          error={errors[`supplier_${row.id}_key`]}
                          leftSection={<IconBuildingStore size={16} />}
                          searchable
                          clearable
                          required
                        />

                        <Grid gap="xs" align="flex-start">
                          <Grid.Col span={{ base: 12, sm: 4 }}>
                            <NumberInput
                              label={t('Units Bought')}
                              placeholder="0"
                              min={1}
                              allowDecimal={false}
                              value={row.quantity}
                              onChange={(val) =>
                                handleUpdateSupplierIntake(row.id, 'quantity', val)
                              }
                              error={errors[`supplier_${row.id}_qty`]}
                              leftSection={<IconBox size={16} />}
                              required
                            />
                          </Grid.Col>
                          <Grid.Col span={{ base: 12, sm: 4 }}>
                            <NumberInput
                              label={t('Unit Cost Price')}
                              placeholder="0.00"
                              min={0}
                              allowNegative={false}
                              decimalScale={2}
                              value={row.costPrice}
                              onChange={(val) =>
                                handleUpdateSupplierIntake(row.id, 'costPrice', val)
                              }
                              error={errors[`supplier_${row.id}_cost`]}
                              leftSection={
                                <Text size="xs" fw={700} c="dimmed">
                                  {CURRENCY.symbol}
                                </Text>
                              }
                              required
                            />
                          </Grid.Col>
                          <Grid.Col span={{ base: 12, sm: 4 }}>
                            <NumberInput
                              label={t('Selling Price each')}
                              placeholder={t('Enter the price')}
                              description={freePriceHint(row.sellingPrice)}
                              inputWrapperOrder={['label', 'input', 'description', 'error']}
                              min={0}
                              allowNegative={false}
                              decimalScale={2}
                              value={row.sellingPrice}
                              onChange={(val) =>
                                handleUpdateSupplierIntake(row.id, 'sellingPrice', val)
                              }
                              error={errors[`supplier_${row.id}_price`]}
                              leftSection={
                                <Text size="xs" fw={700} c="dimmed">
                                  {CURRENCY.symbol}
                                </Text>
                              }
                              required
                            />
                          </Grid.Col>
                          <Grid.Col span={{ base: 12, sm: 12 }}>
                            <TextInput
                              label={t('Invoice / Ref No')}
                              placeholder={t('e.g. INV-1049')}
                              value={row.referenceNo}
                              onChange={(e) =>
                                handleUpdateSupplierIntake(
                                  row.id,
                                  'referenceNo',
                                  e.currentTarget.value
                                )
                              }
                              leftSection={<IconReceipt size={16} />}
                            />
                          </Grid.Col>
                        </Grid>
                      </Stack>
                    </Paper>
                  );
                })}

                {/* Live Intake Summary Stat Strip */}
                <Paper
                  withBorder
                  px="md"
                  py="xs"
                  radius="var(--mantine-radius-default)"
                  bg="var(--mantine-color-brand-light)"
                  style={{
                    borderColor: 'var(--mantine-color-brand-border)',
                  }}
                >
                  <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                    <Group gap="xs" align="center">
                      <ThemeIcon size={24} radius="xl" variant="light" color="brand">
                        <IconBox size={13} />
                      </ThemeIcon>
                      <Text size="xs" c="var(--text-secondary)">
                        {t('Total Units Received:')}{' '}
                        <Text span fw={700} c="var(--text-primary)">
                          {totalIntakeQuantity} {t('Units')}
                        </Text>
                      </Text>
                    </Group>
                    <Group gap="xs" align="center">
                      <ThemeIcon size={24} radius="xl" variant="light" color="ok">
                        <IconReceipt size={13} />
                      </ThemeIcon>
                      <Text size="xs" c="var(--text-secondary)">
                        {t('Total Amount Paid:')}{' '}
                        <Text span fw={700} c="var(--text-primary)">
                          {formatMoney(totalIntakeCostCents)}
                        </Text>
                      </Text>
                    </Group>
                  </Group>
                </Paper>
              </Stack>
            )}
          </Stack>
        )}

        {/* Barcode Configuration (Create Mode Only) */}
        {!isEditing && (
          <Stack gap={6}>
            <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
              {t('Barcode')}
            </Text>

            <Box
              p="sm"
              style={{
                borderRadius: 'var(--mantine-radius-default)',
                border: '1.5px dashed var(--mantine-color-warn-mark)',
                backgroundColor: 'var(--mantine-color-warn-light)',
              }}
            >
              <Group justify="space-between" align="center" wrap="nowrap">
                <Group gap="sm" align="center" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                  <ThemeIcon
                    size={38}
                    radius="var(--mantine-radius-default)"
                    variant="light"
                    color="warn"
                    style={{ flexShrink: 0 }}
                  >
                    <IconTag size={18} stroke={1.6} />
                  </ThemeIcon>

                  <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm" fw={700} c="var(--text-primary)" lh={1.3}>
                      {t('Create a barcode for me')}
                    </Text>
                    <Text size="xs" c="dimmed" lh={1.3}>
                      {t(
                        'A scannable shop barcode is made when you save. Turn this off to scan or type\n                                                                the barcode already on the product.'
                      )}
                    </Text>
                  </Stack>
                </Group>

                <Switch
                  checked={autoGenerateBarcode}
                  onChange={(e) => {
                    const checked = e.currentTarget.checked;
                    setAutoGenerateBarcode(checked);
                    if (checked) {
                      setManualBarcode('');
                      if (errors.barcode) setErrors((prev) => ({ ...prev, barcode: '' }));
                    }
                  }}
                  color="warn"
                  size="md"
                  aria-label={t('Create a barcode for me')}
                />
              </Group>
            </Box>

            {!autoGenerateBarcode && (
              <TextInput
                mt={4}
                placeholder={t('Scan the product, or type the barcode numbers')}
                leftSection={<IconBarcode size={16} />}
                value={manualBarcode}
                onChange={(e) => {
                  setManualBarcode(e.currentTarget.value);
                  if (errors.barcode) setErrors((prev) => ({ ...prev, barcode: '' }));
                }}
                error={errors.barcode}
                autoFocus={!isMobile}
                description={t(
                  'Point the scanner at the product, or type the numbers printed under the barcode (8–14 digits)'
                )}
              />
            )}
          </Stack>
        )}

        {/* SKU (read-only) + editable Barcode (Edit Mode) */}
        {isEditing && (
          <Stack gap={6}>
            <Group gap={6} align="center">
              <Text
                size="xs"
                fw={700}
                c="dimmed"
                tt="uppercase"
                style={{ letterSpacing: '0.05em' }}
              >
                {t('Barcode')}
              </Text>
              {productToEdit?.barcode && productToEdit.barcodeSource && (
                <Badge
                  size="xs"
                  variant="light"
                  color={productToEdit.barcodeSource === 'generated' ? 'brand' : 'idle'}
                >
                  {productToEdit.barcodeSource === 'generated'
                    ? t('Shop-made')
                    : t('From the product')}
                </Badge>
              )}
            </Group>

            <Paper
              withBorder
              p="xs"
              radius="var(--mantine-radius-default)"
              bg="var(--mantine-color-default-hover)"
            >
              <Text size="xs" c="dimmed">
                {t('SKU (cannot be changed)')}
              </Text>
              <Text size="sm" fw={700}>
                {productToEdit?.sku}
              </Text>
            </Paper>

            <TextInput
              placeholder={t('Scan the product, or type the barcode numbers')}
              leftSection={<IconBarcode size={16} />}
              value={manualBarcode}
              onChange={(e) => {
                setManualBarcode(e.currentTarget.value);
                if (errors.barcode) setErrors((prev) => ({ ...prev, barcode: '' }));
              }}
              error={errors.barcode}
              description={t(
                'Scan the barcode on the product, or type the numbers printed under it (8–14 digits). Leaving this as-is keeps the current barcode.'
              )}
            />
          </Stack>
        )}

        {!isService && (
          <>
            {/* Serial Numbers & Warranty */}
            <Stack gap={6}>
              <Text
                size="xs"
                fw={700}
                c="dimmed"
                tt="uppercase"
                style={{ letterSpacing: '0.05em' }}
              >
                {t('Serial numbers')}
              </Text>

              <Box
                p="sm"
                style={{
                  borderRadius: 'var(--mantine-radius-default)',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-app)',
                }}
              >
                <Group justify="space-between" align="center" wrap="nowrap">
                  <Group gap="sm" align="center" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                    <ThemeIcon
                      size={38}
                      radius="var(--mantine-radius-default)"
                      variant="light"
                      color="brand"
                      style={{ flexShrink: 0 }}
                    >
                      <IconTag size={18} stroke={1.6} />
                    </ThemeIcon>

                    <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                      <Text size="sm" fw={700} c="var(--text-primary)" lh={1.3}>
                        {t('Track serial numbers for this item')}
                      </Text>
                      <Text size="xs" c="dimmed" lh={1.3}>
                        {t(
                          'Turn this on for electronics or appliances where each unit needs its own serial number, like a phone or a fridge. Each unit sold then gets its own warranty.'
                        )}
                      </Text>
                      {hasStockNow && (
                        <Text size="xs" c="dimmed" lh={1.3}>
                          {t('This can be changed only when none of this item is in stock.')}
                        </Text>
                      )}
                      {!isEditing && isSerialized && (
                        <Text size="xs" fw={600} c="var(--text-primary)" lh={1.3}>
                          {t(
                            'Save this item first, then receive its units with their serial numbers.'
                          )}
                        </Text>
                      )}
                    </Stack>
                  </Group>

                  <Switch
                    checked={isSerialized}
                    onChange={(e) => setIsSerialized(e.currentTarget.checked)}
                    disabled={hasStockNow}
                    color="brand"
                    size="md"
                    aria-label={t('Track serial numbers for this item')}
                  />
                </Group>
              </Box>
            </Stack>

            {/* Warranty: how long each unit is covered, who gives it, what it covers */}
            <Stack gap={6}>
              <Text
                size="xs"
                fw={700}
                c="dimmed"
                tt="uppercase"
                style={{ letterSpacing: '0.05em' }}
              >
                {t('Warranty')}
              </Text>
              <ProductWarrantyFields
                value={warranty}
                onChange={(next) => {
                  setWarranty(next);
                  setWarrantyTouched(true);
                  if (errors.warranty) setErrors((prev) => ({ ...prev, warranty: '' }));
                }}
                categoryTemplate={categoryTemplate}
                error={errors.warranty ? errors.warranty : null}
              />
            </Stack>
          </>
        )}

        {/* Pricing of the stock on hand now (its opening delivery) */}
        {takesStartingStock && !hasSupplierIntakes && (
          <Stack gap={6}>
            <Text size="xs" c="dimmed">
              {t(
                'These prices are for the starting stock below. Stock you receive later keeps its own price.'
              )}
            </Text>
            <Group grow align="flex-start">
              {
                <NumberInput
                  label={t('Cost Price (Rs.)')}
                  placeholder="0.00"
                  decimalScale={2}
                  min={0}
                  allowNegative={false}
                  value={costPrice}
                  onChange={(val) => {
                    setCostPrice(val);
                    if (errors.costPrice) setErrors((prev) => ({ ...prev, costPrice: '' }));
                  }}
                  error={errors.costPrice}
                  leftSection={
                    <Text size="xs" fw={700} c="dimmed">
                      {CURRENCY.symbol}
                    </Text>
                  }
                  rightSection={renderCalcButton(
                    costPrice,
                    (n) => {
                      setCostPrice(n);
                      if (errors.costPrice) setErrors((prev) => ({ ...prev, costPrice: '' }));
                    },
                    t('Calculate Cost Price')
                  )}
                  required
                />
              }
              <NumberInput
                label={t('Selling Price (Rs.)')}
                placeholder={t('Enter the price')}
                description={freePriceHint(sellingPrice)}
                inputWrapperOrder={['label', 'input', 'description', 'error']}
                decimalScale={2}
                min={0}
                allowNegative={false}
                value={sellingPrice}
                onChange={(val) => {
                  setSellingPrice(val);
                  if (errors.sellingPrice) setErrors((prev) => ({ ...prev, sellingPrice: '' }));
                }}
                error={errors.sellingPrice}
                leftSection={
                  <Text size="xs" fw={700} c="dimmed">
                    {CURRENCY.symbol}
                  </Text>
                }
                rightSection={renderCalcButton(
                  sellingPrice,
                  (n) => {
                    setSellingPrice(n);
                    if (errors.sellingPrice) setErrors((prev) => ({ ...prev, sellingPrice: '' }));
                  },
                  t('Calculate Selling Price')
                )}
                required
              />
            </Group>

            {showProfitMargin && (
              <Paper
                withBorder
                px="sm"
                py={7}
                radius="var(--mantine-radius-default)"
                bg={
                  unitProfit > 0
                    ? 'var(--mantine-color-ok-light)'
                    : unitProfit < 0
                      ? 'var(--mantine-color-error-light)'
                      : 'var(--bg-subtle)'
                }
                style={{
                  borderColor:
                    unitProfit > 0
                      ? 'var(--mantine-color-ok-border)'
                      : unitProfit < 0
                        ? 'var(--mantine-color-error-border)'
                        : 'var(--border)',
                }}
              >
                <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                  <Group gap="xs" align="center">
                    <ThemeIcon
                      size={22}
                      radius="xl"
                      variant="light"
                      color={unitProfit > 0 ? 'ok' : unitProfit < 0 ? 'error' : 'idle'}
                    >
                      <IconTrendingUp size={13} />
                    </ThemeIcon>
                    <Text
                      size="xs"
                      fw={600}
                      c={unitProfit > 0 ? 'ok' : unitProfit < 0 ? 'error' : 'var(--text-secondary)'}
                    >
                      {t('Unit Profit:')}{' '}
                      <Text span fw={700}>
                        {unitProfit >= 0 ? '+' : ''}
                        {formatMoney(toCents(unitProfit))}
                      </Text>
                    </Text>
                  </Group>

                  <Group gap="xs" align="center">
                    <Badge
                      size="sm"
                      variant="light"
                      color={profitMarginPct > 0 ? 'ok' : profitMarginPct < 0 ? 'error' : 'idle'}
                    >
                      {t('Margin:')} {profitMarginPct.toFixed(1)}%
                    </Badge>
                    {markupPct !== 0 && (
                      <Text size="xs" c="dimmed">
                        {t('Markup:')} {markupPct.toFixed(1)}%
                      </Text>
                    )}
                  </Group>
                </Group>
              </Paper>
            )}
          </Stack>
        )}

        {!isService && (
          <>
            {/* Stock Metrics */}
            {hasSupplierIntakes ? (
              <NumberInput
                label={t('Low-Stock Alert Threshold (optional)')}
                placeholder={t('No alert')}
                min={0}
                allowDecimal={false}
                value={minStockThreshold}
                onChange={(val) => {
                  setMinStockThreshold(val);
                  if (errors.minStockThreshold)
                    setErrors((prev) => ({ ...prev, minStockThreshold: '' }));
                }}
                error={errors.minStockThreshold}
                leftSection={<IconAlertTriangle size={16} />}
                inputWrapperOrder={['label', 'input', 'description', 'error']}
                description={t(
                  'Leave empty for no alert. Otherwise you are told when available stock falls to or below this amount.'
                )}
              />
            ) : (
              <Group grow align="flex-start">
                {takesStartingStock && (
                  <NumberInput
                    label={t('Starting Stock Units')}
                    placeholder="0"
                    min={0}
                    allowDecimal={false}
                    value={stockQuantity}
                    onChange={(val) => {
                      setStockQuantity(val);
                      if (errors.stockQuantity)
                        setErrors((prev) => ({ ...prev, stockQuantity: '' }));
                    }}
                    error={errors.stockQuantity}
                    leftSection={<IconBox size={16} />}
                    required
                  />
                )}
                <NumberInput
                  label={t('Low-Stock Alert Threshold (optional)')}
                  placeholder={t('No alert')}
                  min={0}
                  allowDecimal={false}
                  value={minStockThreshold}
                  onChange={(val) => {
                    setMinStockThreshold(val);
                    if (errors.minStockThreshold)
                      setErrors((prev) => ({ ...prev, minStockThreshold: '' }));
                  }}
                  error={errors.minStockThreshold}
                  leftSection={<IconAlertTriangle size={16} />}
                  inputWrapperOrder={['label', 'input', 'description', 'error']}
                  description={t(
                    'Leave empty for no alert. Otherwise you are told when available stock falls to or below this amount.'
                  )}
                />
              </Group>
            )}

            {isEditing && (
              <Text size="xs" c="dimmed">
                {t(
                  "Prices and stock are kept per delivery. Change them in this item's Batches section, or receive new stock from a supplier."
                )}
              </Text>
            )}
          </>
        )}

        <Group justify="flex-end" mt="md" gap="sm">
          <Button variant="default" onClick={onClose} disabled={loading}>
            {t('Cancel')}
          </Button>
          <Button type="submit" color="brand" loading={loading}>
            {isEditing ? 'Save Changes' : 'Create Product'}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};

export const ProductFormModal = ({
  opened,
  onClose,
  onSubmit,
  productToEdit,
  loading = false,
}: ProductFormModalProps) => {
  const isEditing = Boolean(productToEdit);
  const isMobile = useIsMobile();

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {isEditing ? `Edit: ${productToEdit?.name}` : 'Add New Inventory Product'}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      {opened && (
        <ProductFormContent
          key={productToEdit ? productToEdit.id : 'new-product'}
          productToEdit={productToEdit}
          onClose={onClose}
          onSubmit={onSubmit}
          loading={loading}
        />
      )}
    </Modal>
  );
};
