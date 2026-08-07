export interface PurchaseBatch {
  id: string;
  batchId: string;
  batchNumber: string;
  tradingPartnerId: string;
  uploadedBy: string;
  sourceFileName: string;
  totalRecords: number;
  importedRecords: number;
  failedRecords: number;
  invoiceStatus: string;
  invoiceNumber: string | null;
  pendingInvoice: boolean;
  generatedInvoice: boolean;
  invoiceDate: string | null;
  remark: string | null;
  previousReferences: string[];
  importReportIds: string[];
  lastUploadAt: string;
  errorFilePath: string | null;
  uploadedAt: string;
  productKey: string | null;
  returnEvents?: import("./returns").PurchaseReturnEvent[];
}

export interface ImportReport {
  id: string;
  batchId: string;
  originalFileName: string | null;
  importType: string;
  status: string;
  uploadedAt: string;
  uploadedBy: string;
  totalRows: number;
  successfulRows: number;
  errorRows: number;
  originalFilePath: string | null;
  errorFilePath: string | null;
  invoiceReferenceAtUpload: string | null;
  currentBatchNumber: string | null;
  currentInvoiceNumber: string | null;
}
