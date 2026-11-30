import { apiClient } from '@/api/client';
import { HEADER_IF_MATCH } from '@/offline/constants';
import type { ApiResponse } from '@/shared/types/common';
import type { RepairService, SaveRepairServiceInput } from '../types';

/** The shop's ready-made repair services by name; hidden ones only for the settings screen. */
export const fetchRepairServices = async (includeHidden: boolean): Promise<RepairService[]> => {
  const response = await apiClient.get<ApiResponse<RepairService[]>>('/repair-services', {
    params: includeHidden ? { includeHidden: true } : undefined,
  });
  return response.data;
};

export const createRepairService = async (
  input: SaveRepairServiceInput
): Promise<RepairService> => {
  const response = await apiClient.post<ApiResponse<RepairService>>('/repair-services', input);
  return response.data;
};

/** Saves over the copy numbered `version`; the server refuses it when a newer one exists. */
export const updateRepairService = async (
  key: string,
  version: number,
  input: SaveRepairServiceInput
): Promise<RepairService> => {
  const response = await apiClient.put<ApiResponse<RepairService>>(
    `/repair-services/${key}`,
    input,
    { headers: { [HEADER_IF_MATCH]: String(version) } }
  );
  return response.data;
};
