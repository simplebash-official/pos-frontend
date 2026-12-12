import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { fetchRepairs } from '@/features/repairs/api/repairsApi';
import { billBlocker } from '@/features/repairs';
import { fetchPrintJobs } from '@/features/print-jobs/api/printJobsApi';
import type { CartItem } from '@/store/slices/cartSlice';
import { printCartLine, printJobTitle } from '../lib/printCartLine';
import { repairCartLine } from '../lib/repairCartLine';

export interface CombinedServiceJob {
  id: string;
  ticketNumber: string;
  type: 'repair' | 'print';
  title: string;
  description: string;
  customerName: string;
  customerPhone: string;
  costCents: number;
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  /** The bill line this job becomes. */
  line: CartItem;
}

export interface BillableJobs {
  jobs: CombinedServiceJob[];
  repairCount: number;
  printCount: number;
  isLoading: boolean;
}

/**
 * Repairs and print jobs that can go on a bill now (ready for pickup and not billed yet), merged
 * into one list. Fetched only while `enabled`.
 */
export function useBillableJobs(enabled: boolean): BillableJobs {
  const { data: repairs = [], isLoading: loadingRepairs } = useQuery({
    queryKey: queryKeys.repairs.all,
    queryFn: () => fetchRepairs(),
    enabled,
  });

  const { data: printJobs = [], isLoading: loadingPrintJobs } = useQuery({
    queryKey: queryKeys.printJobs.all,
    queryFn: () => fetchPrintJobs(),
    enabled,
  });

  const merged = useMemo(() => {
    const list: CombinedServiceJob[] = [];
    let repairCount = 0;
    let printCount = 0;

    for (const r of repairs) {
      if (billBlocker(r) !== null) continue;
      list.push({
        id: r.id,
        ticketNumber: r.ticketNumber,
        type: 'repair',
        title: `${r.deviceModel} repair`,
        description: r.issueDescription,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        costCents: r.priceCents,
        assignedEmployeeId: r.assignedEmployeeId,
        assignedEmployeeName: r.assignedEmployeeName,
        line: repairCartLine(r),
      });
      repairCount += 1;
    }

    for (const p of printJobs) {
      if (billBlocker(p) !== null) continue;
      list.push({
        id: p.id,
        ticketNumber: p.ticketNumber,
        type: 'print',
        title: printJobTitle(p),
        description: '',
        customerName: p.customerName,
        customerPhone: p.customerPhone,
        costCents: p.priceCents,
        assignedEmployeeId: p.assignedEmployeeId,
        assignedEmployeeName: p.assignedEmployeeName,
        line: printCartLine(p),
      });
      printCount += 1;
    }

    return { jobs: list, repairCount, printCount };
  }, [repairs, printJobs]);

  return { ...merged, isLoading: loadingRepairs || loadingPrintJobs };
}
