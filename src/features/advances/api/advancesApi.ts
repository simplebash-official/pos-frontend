import { apiClient } from '@/api/client';
import { postOnce } from '@/api/confirmedWrite';
import type { ApiResponse } from '@/shared/types/common';
import type {
  Advance,
  AdvanceDetail,
  AdvanceSettlement,
  AdvanceListFilters,
  AdvanceListResponse,
  AdvanceReceiptPaper,
  ForfeitAdvanceInput,
  HeldAdvanceSummary,
  ReceiveAdvanceInput,
  RefundAdvanceInput,
  ReverseAdvanceInput,
} from '../types';

const path = (key: string) => `/advances/${encodeURIComponent(key)}`;

export const listAdvances = async (filters: AdvanceListFilters): Promise<AdvanceListResponse> => {
  const response = await apiClient.get<ApiResponse<AdvanceListResponse>>('/advances', {
    params: { ...filters },
  });
  return response.data;
};

export const getAdvance = async (key: string): Promise<AdvanceDetail> => {
  const response = await apiClient.get<ApiResponse<AdvanceDetail>>(path(key));
  return response.data;
};

export const getHeldSummary = async (): Promise<HeldAdvanceSummary> => {
  const response = await apiClient.get<ApiResponse<HeldAdvanceSummary>>('/advances/held-summary');
  return response.data;
};

export const receiveAdvance = async (input: ReceiveAdvanceInput): Promise<Advance> => {
  const response = await postOnce<ApiResponse<Advance>>('advance_received', '/advances', input);
  return response.data;
};

export const refundAdvance = async (
  key: string,
  input: RefundAdvanceInput
): Promise<AdvanceSettlement> => {
  const response = await postOnce<ApiResponse<AdvanceSettlement>>(
    'advance_change',
    `${path(key)}/refund`,
    input
  );
  return response.data;
};

export const forfeitAdvance = async (
  key: string,
  input: ForfeitAdvanceInput
): Promise<AdvanceSettlement> => {
  const response = await postOnce<ApiResponse<AdvanceSettlement>>(
    'advance_change',
    `${path(key)}/forfeit`,
    input
  );
  return response.data;
};

export const reverseAdvance = async (
  key: string,
  input: ReverseAdvanceInput
): Promise<AdvanceSettlement> => {
  const response = await postOnce<ApiResponse<AdvanceSettlement>>(
    'advance_change',
    `${path(key)}/reverse`,
    input
  );
  return response.data;
};

/** The advance receipt as a PDF, with the design in force now (or `templateName` for this print). */
export const getAdvanceReceipt = (
  key: string,
  paper: AdvanceReceiptPaper,
  templateName: string | undefined
): Promise<Blob> =>
  apiClient.get<Blob>(`${path(key)}/documents/advance-receipt`, {
    responseType: 'blob',
    params: { paper, template: templateName },
  });
