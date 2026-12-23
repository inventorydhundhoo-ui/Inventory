export interface GroupedInventoryItem {
  productCategoryId: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiRequired: boolean;
  availableCount: number;
  soldCount: number;
  pendingStockReconciliation: boolean;
  lowStockThreshold: number;
  stockDifference: number;
  salesInvoiceNumber: string | null;
  salesBatchId: string | null;
  customerName: string | null;
  saleDate: string | null;
  status: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
}

export interface InventoryItemDetail {
  id: string;
  productCategoryId: string;
  productCategoryName: string;
  imeiRequired: boolean;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  warranty: string | null;
  remarks: string | null;
  availableQuantity: number | null;
  soldQuantity: number | null;
  purchaseBatchId: string | null;
  currentPurchaseBatchNumber: string | null;
  currentPurchaseInvoiceNumber: string | null;
  purchaseInvoiceStatus: string | null;
  purchasePreviousReferences: string[];
  purchaseInvoiceDate: string | null;
  purchaseImportFile: string | null;
  purchaseDate: string | null;
  purchaseTradingPartnerId: string | null;
  purchaseTradingPartnerName: string | null;
  purchaseInvoiceNumber: string | null;
  purchasePrice: number | null;
  salesBatchId: string | null;
  currentSalesBatchNumber: string | null;
  currentSalesInvoiceNumber: string | null;
  salesInvoiceStatus: string | null;
  salesPreviousReferences: string[];
  salesInvoiceDate: string | null;
  saleDate: string | null;
  saleTradingPartnerId: string | null;
  saleTradingPartnerName: string | null;
  saleInvoiceNumber: string | null;
  salePrice: number | null;
  status: string | null;
  pendingStockReconciliation: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryFilters {
  status?: string;
  productCategoryId?: string;
  manufacturer?: string;
  purchaseBatchId?: string;
  salesBatchId?: string;
  search?: string;
}

/** Inventory Overview (View 1) — left panel. One row per active category. */
export interface InventoryCategorySummary {
  categoryId: string;
  categoryName: string;
  availableQuantity: number;
}
