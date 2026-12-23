export interface InventoryTransactionEntry {
  id: string;
  transactionType: "PURCHASE" | "SALE" | "PURCHASE_RETURN" | "SALES_RETURN" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";
  quantity: number;
  batchId: string;
  batchType: string;
  tradingPartnerName: string | null;
  invoiceNumber: string | null;
  currentBatchNumber: string | null;
  currentInvoiceNumber: string | null;
  invoiceStatus: string | null;
  previousReferences: string[];
  invoiceReferenceAtEvent: string | null;
  returnEventId?: string | null;
  documentType: "INVOICE" | "DEBIT_NOTE" | "CREDIT_NOTE" | null;
  documentNumber: string | null;
  price: number | null;
  reason: string | null;
  remark: string | null;
  performedBy: string;
  createdAt: string;
  /** Actual event/business date; falls back to createdAt server-side. */
  eventDate: string;
}

/** Purchase/Sales Activity entry for the quantity-product Inventory drawer. */
export interface ProductActivityTransaction {
  id: string;
  transactionType: "PURCHASE" | "SALE" | "PURCHASE_RETURN" | "SALES_RETURN";
  quantity: number;
  batchId: string;
  batchType: string;
  tradingPartnerName: string | null;
  invoiceNumber: string | null;
  currentBatchNumber: string | null;
  currentInvoiceNumber: string | null;
  invoiceStatus: string | null;
  previousReferences: string[];
  invoiceReferenceAtEvent: string | null;
  returnEventId: string | null;
  documentType: "INVOICE" | "DEBIT_NOTE" | "CREDIT_NOTE";
  documentNumber: string | null;
  price: number | null;
  reason: string | null;
  remark: string | null;
  performedBy: string;
  createdAt: string;
}

export interface ProductActivityHistory {
  purchaseActivity: ProductActivityTransaction[];
  salesActivity: ProductActivityTransaction[];
  adjustmentActivity: InventoryTransactionEntry[];
}

/** Inventory Overview (View 1) — right panel, "Recent Activity / Last 7 Days".
 *  One card per real-world event (already grouped server-side), not one per ledger line. */
export interface RecentActivityEntry {
  id: string;
  activityType: "PURCHASE" | "SALE" | "PURCHASE_RETURN" | "SALES_RETURN" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";
  quantity: number;
  date: string;
  batchId: string;
  currentBatchNumber: string | null;
  tradingPartnerName: string | null;
  documentType: "INVOICE" | "DEBIT_NOTE" | "CREDIT_NOTE" | null;
  documentNumber: string | null;
  productCategoryName: string | null;
  manufacturer: string | null;
  modelVersion: string | null;
  additionalProductCount: number;
  reason: string | null;
  remark: string | null;
  navigationPath: string;
}

export type ActivityFilterType = "ALL" | "PURCHASE" | "SALES" | "RETURNS" | "ADJUSTMENTS";

/** Standard server-side pagination envelope, matching ReportPageResponse<T> on the backend. */
export interface ActivityPage {
  content: RecentActivityEntry[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}
