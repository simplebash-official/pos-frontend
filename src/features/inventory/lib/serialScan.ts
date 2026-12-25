import type { ApiError } from '@/shared/types/common';
import { isRefusedByServer } from './lookupError';
import type { SerialLookup } from '../types';

export type SerialScanResult =
  | { kind: 'found'; lookup: SerialLookup }
  /** The number belongs to a unit that is not in stock any more. */
  | { kind: 'sold' }
  | { kind: 'unknown' };

/**
 * Resolves a scanned/typed serial number (from a serial label) to its in-stock
 * unit, product and price. A 409 means the unit exists but is not in stock; any
 * other refusal is "not a serial number". A failure to reach the server is thrown:
 * it says nothing about the number.
 */
export const resolveSerialScan = async (
  term: string,
  fetchSerial: (serialNumber: string) => Promise<SerialLookup>
): Promise<SerialScanResult> => {
  const serialNumber = term.trim();
  if (serialNumber === '') return { kind: 'unknown' };
  try {
    return { kind: 'found', lookup: await fetchSerial(serialNumber) };
  } catch (error) {
    if ((error as Partial<ApiError>).statusCode === 409) return { kind: 'sold' };
    if (isRefusedByServer(error)) return { kind: 'unknown' };
    throw error;
  }
};
