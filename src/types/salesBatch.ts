export interface SalesBatch {
  id: string;
  batchId: string;
  batchNumber: string;
  tradingPartnerId: string;
  uploadedBy: string;
  sourceFileName: string;
  invoiceNumber: string | null;
  invoiceStatus: string;
  pendingInvoice: boolean;
  generatedInvoice: boolean;
  invoiceDate: string | null;
  remark: string | null;
  previousReferences: string[];
  importReportIds: string[];
  lastUploadAt: string;
  totalRecords: number;
  importedRecords: number;
  failedRecords: number;
  uploadedAt: string;
  hasErrorFile: boolean;
  returnEvents?: import("./returns").SalesReturnEvent[];
  warrantyUpdatedCount?: number;
  warrantyTotalCount?: number;
  warrantyDurationConfiguredCount?: number;
  warrantyStatus?: "PENDING" | "PARTIAL" | "COMPLETED" | "NOT_APPLICABLE";
}

export interface StockShortageRow {
  rowNumber: number;
  productCategoryName: string;
  manufacturer: string;
  model: string;
  requestedQuantity: number;
  availableQuantity: number;
  imei: string | null;
}

export interface SalesImportResult {
  batch: SalesBatch | null;
  stockShortages: StockShortageRow[];
  missingWarrantyCount: number;
  missingWarrantyImeis: string[];
  canContinue: boolean;
}
