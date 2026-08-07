export interface InventoryTransactionEntry {
  id: string;
  transactionType: "PURCHASE" | "SALE" | "RETURN" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";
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
  price: number | null;
  reason: string | null;
  remark: string | null;
  performedBy: string;
  createdAt: string;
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
}