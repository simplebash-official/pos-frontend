import type { Advance, CreatedJob } from '@/features/advances/types';
import type { JobOneLine } from '@/shared/components/ticket-items/jobOneLine';
import { apiClient } from '@/api/client';
import { HEADER_IF_MATCH } from '@/offline/constants';
import { postOnce } from '@/api/confirmedWrite';
import { ApiResponse } from '@/shared/types/common';
import { calc_earnings } from '@/wasm';
import { NewRepairJobInput, RepairItem, RepairJob, RepairJobInput, RepairKind } from '../types';
import type { BillJobRow } from '@/shared/types/billJobRow';
import type { DeleteJobInput, JobDeletion } from '@/shared/types/jobDeletion';

// Shape returned by the backend's `Repair` domain type — no
// `employeeEarningsCents` (that's a client-side computed value via
// `calc_earnings` from WASM).
export interface BackendRepair {
  id: string;
  key: string;
  ticketNumber: string;
  customerKey: string;
  customerName: string;
  customerPhone: string;
  deviceModel: string;
  serialNumber?: string;
  issueDescription: string;
  promisedReadyAt?: string;
  isOverdue?: boolean;
  status: RepairJob['status'];
  kind: RepairKind;
  items: RepairItem[];
  oneLine?: JobOneLine;
  billItems?: BillJobRow[];
  priceCents: number;
  costCents: number;
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  splitType?: 'percentage' | 'fixed';
  splitValue?: number;
  billedInvoiceKey?: string;
  billedInvoiceNumber?: string;
  deletion?: JobDeletion;
  version: number;
  createdAt: string;
}

interface RepairListResponseData {
  repairs: BackendRepair[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// `id` is set to the backend's prefixed `key` (e.g. `rep_...`), not the
// Mongo ObjectId hex — the backend's GET/PATCH/DELETE routes accept either
// interchangeably, and every other module (billing's `sourceTicketKey`)
// needs the key, not the ObjectId, so standardizing on it here means every
// existing call site that already does `repair.id` keeps working.
export const toRepairJob = (repair: BackendRepair): RepairJob => ({
  id: repair.key,
  ticketNumber: repair.ticketNumber,
  customerKey: repair.customerKey,
  customerName: repair.customerName,
  customerPhone: repair.customerPhone,
  deviceModel: repair.deviceModel,
  serialNumber: repair.serialNumber,
  issueDescription: repair.issueDescription,
  promisedReadyAt: repair.promisedReadyAt,
  isOverdue: repair.isOverdue,
  status: repair.status,
  kind: repair.kind,
  items: repair.items,
  oneLine: repair.oneLine,
  billItems: repair.billItems,
  priceCents: repair.priceCents,
  costCents: repair.costCents,
  assignedEmployeeId: repair.assignedEmployeeId,
  assignedEmployeeName: repair.assignedEmployeeName,
  splitType: repair.splitType,
  splitValue: repair.splitValue,
  billedInvoiceKey: repair.billedInvoiceKey,
  billedInvoiceNumber: repair.billedInvoiceNumber,
  deletion: repair.deletion,
  employeeEarningsCents: calc_earnings({
    // A job with no work on it has no price yet, so no commission either.
    priceCents: repair.items.length === 0 ? undefined : repair.priceCents,
    materialCostCents: repair.costCents,
    splitType: repair.splitType,
    splitValue: repair.splitValue ?? 0,
  }).commissionCents,
  version: repair.version,
  createdAt: repair.createdAt,
});

export interface FetchRepairsParams {
  /** Free-text match against ticket number / customer name / phone / device model. */
  search?: string;
  /** Exact status match: received | diagnosing | in_repair | ready | delivered | cancelled. */
  status?: string;
  /** Only `"today"` is meaningful; omit for all time. */
  datePreset?: 'today';
}

// One page (backend's 200 max), used for a filtered/searched request —
// called by the Jobs list and billing with `search`/
// `status`/`datePreset`, where the top-200 matches are what's wanted, not
// every ticket.
export const fetchRepairs = async (params?: FetchRepairsParams): Promise<RepairJob[]> => {
  const response = await apiClient.get<ApiResponse<RepairListResponseData>>('/repairs', {
    params: {
      limit: 200,
      search: params?.search,
      status: params?.status,
      datePreset: params?.datePreset,
    },
  });
  return response.data.repairs.map(toRepairJob);
};

/** Every matching ticket, looping past the backend's 200-per-page cap. */
const fetchEveryPage = async (filter: { customerKey?: string }): Promise<RepairJob[]> => {
  const fetchPage = async (page: number) => {
    const response = await apiClient.get<ApiResponse<RepairListResponseData>>('/repairs', {
      params: { page, limit: 200, ...filter },
    });
    return response.data;
  };

  const firstPage = await fetchPage(1);
  const repairs = [...firstPage.repairs];
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const next = await fetchPage(page);
    repairs.push(...next.repairs);
  }
  return repairs.map(toRepairJob);
};

/** Every repair ticket of one customer. */
export const fetchCustomerRepairs = (customerKey: string): Promise<RepairJob[]> =>
  fetchEveryPage({ customerKey });

export const createRepairJobRaw = async (
  input: NewRepairJobInput
): Promise<CreatedJob<RepairJob>> => {
  const response =
    input.advance === null
      ? await apiClient.post<ApiResponse<BackendRepair & { advance: Advance | null }>>(
          '/repairs',
          input
        )
      : await postOnce<ApiResponse<BackendRepair & { advance: Advance | null }>>(
          'job_advance',
          '/repairs',
          input
        );
  return { job: toRepairJob(response.data), advance: response.data.advance };
};

/** Saves a change made on `version` of the job; refused when someone saved it since. */
export const updateRepairJobRaw = async (
  id: string,
  version: number,
  input: Partial<RepairJobInput>
): Promise<RepairJob> => {
  const response = await apiClient.patch<ApiResponse<BackendRepair>>(`/repairs/${id}`, input, {
    headers: { [HEADER_IF_MATCH]: String(version) },
  });
  return toRepairJob(response.data);
};

/** Deletes `version` of the job, keeping why; answers the job with its `deletion`. */
export const deleteRepairJobRaw = async (
  id: string,
  version: number,
  input: DeleteJobInput
): Promise<RepairJob> => {
  const response = await apiClient.delete<ApiResponse<BackendRepair>>(`/repairs/${id}`, {
    data: input,
    headers: { [HEADER_IF_MATCH]: String(version) },
  });
  return toRepairJob(response.data);
};

export const fetchRepairJob = async (id: string): Promise<RepairJob> => {
  const response = await apiClient.get<ApiResponse<BackendRepair>>(`/repairs/${id}`);
  return toRepairJob(response.data);
};
