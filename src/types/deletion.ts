export interface DeletionPreview {
  batchType: "PURCHASE" | "SALES";
  batchId: string;
  reportId: string | null;
  fileName: string | null;
  invoiceNumber: string | null;
  batchNumber: string | null;
  productCount: number;
  soldDependentCount: number;
  returnedDependentCount: number;
  adjustedDependentCount: number;
  requiresDependencyConfirmation: boolean;
  wouldEmptyInvoice: boolean;
  availableCount: number;
  soldCount: number;
  blocked: boolean;
}

export interface DeletionResult {
  fileName: string | null;
  productsDeleted: number;
  invoiceNowEmpty: boolean;
  batchId: string;
  batchNumber: string | null;
}

export interface PurchaseItemBlocked {
  code: "PURCHASE_ITEM_HAS_ACTIVE_SALE";
  message: string;
  imei: string | null;
  purchaseInvoice: string | null;
  salesInvoice: string | null;
  salesBatchId: string | null;
  customerName: string | null;
}

export interface SoldItemSummary {
  inventoryItemId: string;
  imeiOrSerialNumber: string | null;
  purchaseInvoiceNumber: string | null;
  salesInvoiceNumber: string | null;
  salesBatchId: string | null;
  customerName: string | null;
}

export interface PurchaseExcelBlocked {
  code: "PURCHASE_EXCEL_HAS_SOLD_PRODUCTS";
  message: string;
  fileName: string | null;
  totalProducts: number;
  availableCount: number;
  soldCount: number;
  soldItems: SoldItemSummary[];
  availableInventoryItemIds: string[];
}

export interface PurchaseQuantityBlocked {
  code: "PURCHASE_QUANTITY_EXCEEDS_AVAILABLE";
  message: string;
  purchasedQuantity: number;
  currentlySold: number;
  availableForDeletion: number;
}