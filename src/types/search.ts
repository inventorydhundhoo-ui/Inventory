export type SearchResultType =
  | "DEVICE"
  | "QUANTITY_PRODUCT"
  | "TRADING_PARTNER"
  | "PURCHASE_BATCH"
  | "SALES_BATCH"
  | "PURCHASE_INVOICE"
  | "SALES_INVOICE"
  | "ADJUSTMENT";

export interface SearchResultItem {
  id: string;
  type: SearchResultType;
  title: string | null;
  navigationPath: string;
  productCategoryName: string | null;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  status: string | null;
  availableQuantity: number | null;
  soldQuantity: number | null;
  lowStockThreshold: number | null;
  stockDifference: number | null;
  warranty: string | null;
  supplierWarrantyStatus: "ACTIVE" | "EXPIRING_SOON" | "EXPIRED" | "NOT_ASSIGNED" | null;
  supplierWarrantyEndDate: string | null;
  customerWarrantyStatus: "ACTIVE" | "EXPIRING_SOON" | "EXPIRED" | "STARTS_ON_SALE" | "NONE" | null;
  customerWarrantyEndDate: string | null;
  purchaseInvoiceNumber: string | null;
  purchaseBatchId: string | null;
  currentPurchaseBatchNumber: string | null;
  currentPurchaseInvoiceNumber: string | null;
  purchasePreviousReferences: string[];
  supplierName: string | null;
  purchaseDate: string | null;
  purchasePrice: number | null;
  salesInvoiceNumber: string | null;
  salesBatchId: string | null;
  currentSalesBatchNumber: string | null;
  currentSalesInvoiceNumber: string | null;
  salesPreviousReferences: string[];
  currentBatchNumber: string | null;
  currentInvoiceNumber: string | null;
  previousReferences: string[];
  customerName: string | null;
  saleDate: string | null;
  salePrice: number | null;
  tradingPartnerName: string | null;
  organizationName: string | null;
  mobileNumber: string | null;
  batchId: string | null;
  sourceFileName: string | null;
  uploadedAt: string | null;
  totalRecords: number | null;
  importedRecords: number | null;
  failedRecords: number | null;
  adjustmentReference: string | null;
  adjustmentAction: string | null;
  adjustmentReason: string | null;
  adjustmentSource: string | null;
  totalProducts: number | null;
  totalQuantity: number | null;
  createdBy: string | null;
}

export interface GlobalSearchResult {
  devices: SearchResultItem[];
  quantityProducts: SearchResultItem[];
  tradingPartners: SearchResultItem[];
  purchaseBatches: SearchResultItem[];
  salesBatches: SearchResultItem[];
  purchaseInvoices: SearchResultItem[];
  salesInvoices: SearchResultItem[];
  adjustments: SearchResultItem[];
}
