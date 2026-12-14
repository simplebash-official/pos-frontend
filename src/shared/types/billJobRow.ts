/** One service or item of an itemised job, as the bill lists it under the job's line. */
export interface BillJobRow {
  key: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}
