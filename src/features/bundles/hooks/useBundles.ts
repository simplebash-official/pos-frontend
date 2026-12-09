import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { feedbackMeta } from '@/api/mutationFeedback';
import { queryKeys } from '@/api/queryKeys';
import { fetchAllPages } from '@/shared/lib/fetchAllPages';
import { t } from '@/shared/i18n/t';
import { createBundle, deleteBundle, fetchBundlesPage, replaceBundle } from '../api/bundlesApi';
import type { Bundle, BundleInput } from '../types';

/** The server's largest page. */
const PAGE_LIMIT = 200;

/** Every bundle, by name: a shop has tens, and the picker and the manage page search them here. */
export const useAllBundles = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: queryKeys.bundles.list({ all: true }),
    queryFn: () => fetchAllPages((page) => fetchBundlesPage(page, PAGE_LIMIT)),
    enabled: options?.enabled,
  });

const useInvalidateBundles = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.bundles.all });
};

export const useCreateBundle = () => {
  const invalidate = useInvalidateBundles();
  return useMutation({
    mutationFn: (input: BundleInput) => createBundle(input),
    meta: feedbackMeta<Bundle>({
      successTitle: t('Bundle saved'),
      successMessage: (bundle) => bundle.name,
      failureTitle: t('Could not save the bundle'),
    }),
    onSuccess: invalidate,
  });
};

export const useReplaceBundle = () => {
  const invalidate = useInvalidateBundles();
  return useMutation({
    mutationFn: ({ bundle, input }: { bundle: Bundle; input: BundleInput }) =>
      replaceBundle(bundle.key, bundle.version, input),
    meta: feedbackMeta<Bundle>({
      successTitle: t('Bundle saved'),
      successMessage: (bundle) => bundle.name,
      failureTitle: t('Could not save the bundle'),
    }),
    onSuccess: invalidate,
    // A 409 means someone else changed it: show their copy, not ours.
    onError: invalidate,
  });
};

export const useDeleteBundle = () => {
  const invalidate = useInvalidateBundles();
  return useMutation({
    mutationFn: (bundle: Bundle) => deleteBundle(bundle.key, bundle.version),
    meta: feedbackMeta<Bundle>({
      successTitle: t('Bundle deleted'),
      successMessage: (bundle) => bundle.name,
      failureTitle: t('Could not delete the bundle'),
    }),
    onSuccess: invalidate,
    onError: invalidate,
  });
};
