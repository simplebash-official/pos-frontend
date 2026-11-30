import { apiClient } from '@/api/client';
import { HEADER_IF_MATCH } from '@/offline/constants';
import type { ApiResponse } from '@/shared/types/common';
import type { PrintService, SavePrintServiceInput } from '../types';

/** The shop's ready-made print services by name; hidden ones only for the settings screen. */
export const fetchPrintServices = async (includeHidden: boolean): Promise<PrintService[]> => {
  const response = await apiClient.get<ApiResponse<PrintService[]>>('/print-services', {
    params: includeHidden ? { includeHidden: true } : undefined,
  });
  return response.data;
};

export const createPrintService = async (input: SavePrintServiceInput): Promise<PrintService> => {
  const response = await apiClient.post<ApiResponse<PrintService>>('/print-services', input);
  return response.data;
};

/** Saves over the copy numbered `version`; the server refuses it when a newer one exists. */
export const updatePrintService = async (
  key: string,
  version: number,
  input: SavePrintServiceInput
): Promise<PrintService> => {
  const response = await apiClient.put<ApiResponse<PrintService>>(`/print-services/${key}`, input, {
    headers: { [HEADER_IF_MATCH]: String(version) },
  });
  return response.data;
};
