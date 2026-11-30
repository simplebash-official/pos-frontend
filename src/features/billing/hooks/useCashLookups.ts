import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { feedbackMeta } from '@/api/mutationFeedback';
import { queryKeys } from '@/api/queryKeys';
import { t } from '@/shared/i18n/t';
import {
  createCashCategory,
  createPayee,
  findSimilarCashCategories,
  getCashSettings,
  mergeCashCategory,
  updateCashCategory,
  updateCashSettings,
  updatePayee,
  getPeriodStatus,
  listCashCategories,
  listCashCategoryKinds,
  listPayees,
  type CashCategoryListQuery,
  type PayeeListQuery,
} from '../api/cashLookupsApi';
import type {
  CashCategory,
  CashMovementType,
  CreateCashCategoryInput,
  CreatePayeeInput,
  Payee,
  UpdateCashCategoryInput,
  UpdateCashSettingsInput,
  UpdatePayeeInput,
} from '../types';

/** Categories for one kind of payment, best first. Waits until a kind is chosen. */
export const useCashCategories = (query: CashCategoryListQuery, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.billing.cash.categories(query as Record<string, unknown>),
    queryFn: () => listCashCategories(query),
    enabled,
  });

/** The kinds of payment this person may add a category for. */
export const useCashCategoryKinds = () =>
  useQuery({
    queryKey: queryKeys.billing.cash.categoryKinds(),
    queryFn: listCashCategoryKinds,
  });

/** "Did you mean…?" matches for a name being typed, once a kind and something to match exist. */
export const useSimilarCashCategories = (movementType: CashMovementType | null, name: string) =>
  useQuery({
    queryKey: queryKeys.billing.cash.similarCategories(movementType, name),
    queryFn: () => findSimilarCashCategories(movementType as CashMovementType, name),
    enabled: movementType !== null && name.trim().length >= 2,
  });

export const useCreateCashCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCashCategoryInput) => createCashCategory(input),
    meta: feedbackMeta<CashCategory>({
      successTitle: t('Category added'),
      successMessage: (category) => category.name,
      failureTitle: t('Could not add the category'),
    }),
    // Waited for, so the new category is already listed when the form selects it.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all }),
  });
};

export const usePayees = (query: PayeeListQuery, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.billing.cash.payees(query as Record<string, unknown>),
    queryFn: () => listPayees(query),
    enabled,
  });

export const useCreatePayee = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePayeeInput) => createPayee(input),
    meta: feedbackMeta<Payee>({
      successTitle: t('Landlord or company added'),
      successMessage: (payee) => payee.name,
      failureTitle: t('Could not add the landlord or company'),
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
    },
  });
};

export const useUpdatePayee = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: UpdatePayeeInput }) =>
      updatePayee(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
    },
  });
};

/** What is already recorded for a category and payee in a month; asked once the category and month are known. */
export const usePeriodStatus = (
  categoryKey: string | null,
  payeeKey: string | null,
  period: string | null
) =>
  useQuery({
    queryKey: queryKeys.billing.cash.periodStatus(categoryKey, payeeKey, period),
    queryFn: () => getPeriodStatus(categoryKey as string, payeeKey ?? undefined, period as string),
    enabled: categoryKey !== null && period !== null,
  });

export const useUpdateCashCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: UpdateCashCategoryInput }) =>
      updateCashCategory(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
    },
  });
};

export const useMergeCashCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, targetKey }: { key: string; targetKey: string }) =>
      mergeCashCategory(key, targetKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
      // Movements and expenses now show the target's name.
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.income.all });
    },
  });
};

/** The shop's drawer rules; the cash form and the settings screen both read them. */
export const useCashSettings = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.billing.cash.settings(),
    queryFn: getCashSettings,
    enabled,
  });

export const useUpdateCashSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCashSettingsInput) => updateCashSettings(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
    },
  });
};
