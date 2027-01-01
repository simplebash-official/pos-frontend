import type { Advance, CreatedJob } from '@/features/advances/types';
import type { JobOneLine } from '@/shared/components/ticket-items/jobOneLine';
import { apiClient } from '@/api/client';
import { HEADER_IF_MATCH } from '@/offline/constants';
import { postOnce } from '@/api/confirmedWrite';
import { ApiResponse } from '@/shared/types/common';
import { calc_earnings } from '@/wasm';
import {
  NewPrintJobInput,
  PrintJob,
  PrintJobFrame,
  PrintJobInput,
  PrintJobItem,
  PrintJobKind,
  PrintJobType,
} from '../types';
import type { BillJobRow } from '@/shared/types/billJobRow';
import type { DeleteJobInput, JobDeletion } from '@/shared/types/jobDeletion';

// Client-side computed employee earnings via `calc_earnings` from WASM.
export interface BackendPrintJob {
  id: string;
  key: string;
  ticketNumber: string;
  customerKey: string;
  customerName: string;
  customerPhone: string;
  jobType: PrintJobType;
  quantity: number;
  promisedReadyAt?: string;
  isOverdue?: boolean;
  status: PrintJob['status'];
  note?: string;
  kind: PrintJobKind;
  items: PrintJobItem[];
  oneLine?: JobOneLine;
  billItems?: BillJobRow[];
  frames: PrintJobFrame[];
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

interface PrintJobListResponseData {
  printJobs: BackendPrintJob[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// `id` set to the backend's prefixed `key` — see `repairsApi.ts::toRepairJob`.
export const toPrintJob = (job: BackendPrintJob): PrintJob => ({
  id: job.key,
  ticketNumber: job.ticketNumber,
  customerKey: job.customerKey,
  customerName: job.customerName,
  customerPhone: job.customerPhone,
  jobType: job.jobType,
  quantity: job.quantity,
  promisedReadyAt: job.promisedReadyAt,
  isOverdue: job.isOverdue,
  status: job.status,
  note: job.note,
  kind: job.kind,
  items: job.items,
  oneLine: job.oneLine,
  billItems: job.billItems,
  frames: job.frames,
  priceCents: job.priceCents,
  costCents: job.costCents,
  assignedEmployeeId: job.assignedEmployeeId,
  assignedEmployeeName: job.assignedEmployeeName,
  splitType: job.splitType,
  splitValue: job.splitValue,
  billedInvoiceKey: job.billedInvoiceKey,
  billedInvoiceNumber: job.billedInvoiceNumber,
  deletion: job.deletion,
  employeeEarningsCents: calc_earnings({
    // A job with no items has no price yet, so no commission either.
    priceCents: job.items.length === 0 ? undefined : job.priceCents,
    materialCostCents: job.costCents,
    splitType: job.splitType,
    splitValue: job.splitValue ?? 0,
  }).commissionCents,
  version: job.version,
  createdAt: job.createdAt,
});

export interface FetchPrintJobsParams {
  /** Free-text match against ticket number / customer name / phone / job type. */
  search?: string;
  /** Exact status match: received | in_repair (in production) | ready | delivered | cancelled. */
  status?: string;
  /** Only `"today"` is meaningful; omit for all time. */
  datePreset?: 'today';
}

// One page (backend's 200 max), used for a filtered/searched request —
// called by the Jobs list and billing with `search`/
// `status`/`datePreset`, where the top-200 matches are what's wanted, not
// every job.
export const fetchPrintJobs = async (params?: FetchPrintJobsParams): Promise<PrintJob[]> => {
  const response = await apiClient.get<ApiResponse<PrintJobListResponseData>>('/print-jobs', {
    params: {
      limit: 200,
      search: params?.search,
      status: params?.status,
      datePreset: params?.datePreset,
    },
  });
  return response.data.printJobs.map(toPrintJob);
};

/** Every matching job, looping past the backend's 200-per-page cap. */
const fetchEveryPage = async (filter: { customerKey?: string }): Promise<PrintJob[]> => {
  const fetchPage = async (page: number) => {
    const response = await apiClient.get<ApiResponse<PrintJobListResponseData>>('/print-jobs', {
      params: { page, limit: 200, ...filter },
    });
    return response.data;
  };

  const firstPage = await fetchPage(1);
  const printJobs = [...firstPage.printJobs];
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const next = await fetchPage(page);
    printJobs.push(...next.printJobs);
  }
  return printJobs.map(toPrintJob);
};

/** Every print job of one customer. */
export const fetchCustomerPrintJobs = (customerKey: string): Promise<PrintJob[]> =>
  fetchEveryPage({ customerKey });

export const createPrintJobRaw = async (input: NewPrintJobInput): Promise<CreatedJob<PrintJob>> => {
  const response =
    input.advance === null
      ? await apiClient.post<ApiResponse<BackendPrintJob & { advance: Advance | null }>>(
          '/print-jobs',
          input
        )
      : await postOnce<ApiResponse<BackendPrintJob & { advance: Advance | null }>>(
          'job_advance',
          '/print-jobs',
          input
        );
  return { job: toPrintJob(response.data), advance: response.data.advance };
};

/** Saves a change made on `version` of the job; refused when someone saved it since. */
export const updatePrintJobRaw = async (
  id: string,
  version: number,
  input: Partial<PrintJobInput>
): Promise<PrintJob> => {
  const response = await apiClient.patch<ApiResponse<BackendPrintJob>>(`/print-jobs/${id}`, input, {
    headers: { [HEADER_IF_MATCH]: String(version) },
  });
  return toPrintJob(response.data);
};

/** One job by its key. */
export const fetchPrintJob = async (id: string): Promise<PrintJob> => {
  const response = await apiClient.get<ApiResponse<BackendPrintJob>>(`/print-jobs/${id}`);
  return toPrintJob(response.data);
};

/** Deletes `version` of the job, keeping why; answers the job with its `deletion`. */
export const deletePrintJobRaw = async (
  id: string,
  version: number,
  input: DeleteJobInput
): Promise<PrintJob> => {
  const response = await apiClient.delete<ApiResponse<BackendPrintJob>>(`/print-jobs/${id}`, {
    data: input,
    headers: { [HEADER_IF_MATCH]: String(version) },
  });
  return toPrintJob(response.data);
};
