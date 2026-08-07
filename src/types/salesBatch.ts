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
  errorFilePath: string | null;
  returnEvents?: import("./returns").SalesReturnEvent[];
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
}
