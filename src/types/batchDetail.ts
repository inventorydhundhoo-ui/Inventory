export interface BatchDeviceRow {
  id: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  status: string | null;
  purchaseDate: string | null;
  purchaseInvoiceNumber: string | null;
  purchasePrice: number | null;
  purchaseBatchId: string | null;
  currentPurchaseBatchNumber: string | null;
  currentPurchaseInvoiceNumber: string | null;
  purchasePreviousReferences: string[];
  salesBatchId: string | null;
  currentSalesBatchNumber: string | null;
  currentSalesInvoiceNumber: string | null;
  salesPreviousReferences: string[];
  saleDate: string | null;
  saleTradingPartnerName: string | null;
  saleInvoiceNumber: string | null;
  salePrice: number | null;
}

export interface BatchQuantityRow {
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  availableQuantity: number | null;
  soldQuantity: number | null;
  productKey: string | null;
  purchaseInvoiceNumber: string | null;
}

export interface BatchDevicePage {
  devices: BatchDeviceRow[];
  nextCursor: string | null;
}

export interface BatchDetail {
  batchId: string;
  batchNumber: string;
  sourceFileName: string;
  uploadedAt: string;
  uploadedBy: string;
  tradingPartnerName: string;
  totalRecords: number;
  importedRecords: number;
  failedRecords: number;
  invoiceNumber: string | null;
  invoiceStatus: string;
  pendingInvoice: boolean;
  invoiceDate: string | null;
  remark: string | null;
  previousReferences: string[];
  uploadedReportsCount: number;
  lastUploadAt: string | null;
  devices: BatchDeviceRow[];
  deviceCount?: number | null;
  quantityProducts: BatchQuantityRow[];
  warrantyCompletion: WarrantyCompletionStatus | null;
}

export interface WarrantyCompletionStatus {
  warrantyType: "SUPPLIER" | "CUSTOMER";
  status: "PENDING" | "PARTIAL" | "COMPLETED" | "NOT_APPLICABLE";
  eligibleCount: number;
  completedCount: number;
  pendingCount: number;
  // Additive: how many eligible devices/cycles already have a warranty duration configured.
  // 0 means the Set/Edit Start Date action must stay disabled.
  durationConfiguredCount: number;
  // Non-null only when every assigned start date on this invoice agrees; never a guessed
  // fallback. See startDatesMixed for the "assigned but disagree" case.
  commonStartDate: string | null;
  startDatesMixed: boolean;
}

export interface WarrantyUploadResult {
  batchId: string;
  totalRows: number;
  updatedRows: number;
  unchangedRows: number;
  pendingRows: number;
  failedRows: number;
  errors: { rowNumber: number; imeiOrSerialNumber: string; message: string }[];
  warrantyStatus: WarrantyCompletionStatus;
}

export interface PurchaseWarrantyEditorRow {
  inventoryItemId: string;
  productCategoryId: string | null;
  imeiOrSerialNumber: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  currentDurationMonths: number | null;
  startDate: string | null;
  endDate: string | null;
}

export interface PurchaseWarrantyEditor {
  batchId: string;
  invoiceNumber: string | null;
  supplierName: string | null;
  invoiceDate: string | null;
  eligibleCount: number;
  rows: PurchaseWarrantyEditorRow[];
}

export interface PurchaseWarrantyEditorApplyResult {
  batchId: string;
  submittedRows: number;
  updatedRows: number;
  unchangedRows: number;
  pendingRows: number;
  warrantyStatus: WarrantyCompletionStatus;
}

export interface SalesWarrantyEditorRow {
  inventoryItemId: string;
  productCategoryId: string | null;
  imeiOrSerialNumber: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  currentDurationMonths: number | null;
  startDate: string | null;
  endDate: string | null;
}

export interface SalesWarrantyEditor {
  batchId: string;
  invoiceNumber: string | null;
  customerName: string | null;
  invoiceDate: string | null;
  eligibleCount: number;
  rows: SalesWarrantyEditorRow[];
}

export interface SalesWarrantyEditorApplyResult {
  batchId: string;
  submittedRows: number;
  updatedRows: number;
  unchangedRows: number;
  pendingRows: number;
  warrantyStatus: WarrantyCompletionStatus;
}
