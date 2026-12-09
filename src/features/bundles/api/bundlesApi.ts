import { apiClient } from '@/api/client';
import { HEADER_IF_MATCH } from '@/offline/constants';
import type { ApiResponse, PaginatedResponse } from '@/shared/types/common';
import type { Bundle, BundleInput, BundleListParams, BundleListResult } from '../types';

const ifMatch = (version: number) => ({ headers: { [HEADER_IF_MATCH]: String(version) } });

export const fetchBundles = async (params: BundleListParams): Promise<BundleListResult> => {
  const response = await apiClient.get<ApiResponse<BundleListResult>>('/bundles', {
    params: { page: params.page, limit: params.limit, search: params.search },
  });
  return response.data;
};

/** One page in the shape `fetchAllPages` loops over. */
export const fetchBundlesPage = async (
  page: number,
  limit: number
): Promise<PaginatedResponse<Bundle>> => {
  const result = await fetchBundles({ page, limit });
  return {
    items: result.bundles,
    total: result.total,
    page: result.page,
    pageSize: result.limit,
    totalPages: result.totalPages,
  };
};

export const createBundle = async (input: BundleInput): Promise<Bundle> => {
  const response = await apiClient.post<ApiResponse<Bundle>>('/bundles', input);
  return response.data;
};

export const replaceBundle = async (
  key: string,
  version: number,
  input: BundleInput
): Promise<Bundle> => {
  const response = await apiClient.put<ApiResponse<Bundle>>(
    `/bundles/${encodeURIComponent(key)}`,
    input,
    ifMatch(version)
  );
  return response.data;
};

export const deleteBundle = async (key: string, version: number): Promise<Bundle> => {
  const response = await apiClient.delete<ApiResponse<Bundle>>(
    `/bundles/${encodeURIComponent(key)}`,
    ifMatch(version)
  );
  return response.data;
};
