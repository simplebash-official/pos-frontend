/** One product of a bundle. A bundle holds no price: the till reads the live price when it loads. */
export interface BundleItem {
  productKey: string;
  quantity: number;
}

/** A saved list of products and quantities, as the server returns it. */
export interface Bundle {
  id: string;
  key: string;
  name: string;
  items: BundleItem[];
  /** Sent back as `If-Match` when the bundle is changed or deleted. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** What is typed in the bundle form and sent to create or replace one. */
export interface BundleInput {
  name: string;
  items: BundleItem[];
}

export interface BundleListParams {
  page: number;
  limit: number;
  search?: string;
}

/** One page of `GET /bundles`. */
export interface BundleListResult {
  bundles: Bundle[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
