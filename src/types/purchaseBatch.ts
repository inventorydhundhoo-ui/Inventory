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
  hasErrorFile: boolean;
  uploadedAt: string;
  productKey: string | null;
  returnEvents?: import("./returns").PurchaseReturnEvent[];
  warrantyUpdatedCount?: number;
  warrantyTotalCount?: number;
  warrantyStatus?: "PENDING" | "PARTIAL" | "COMPLETED" | "NOT_APPLICABLE";
  warrantyDurationConfiguredCount?: number;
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
  hasSourceFile: boolean;
  hasErrorFile: boolean;
  invoiceReferenceAtUpload: string | null;
  currentBatchNumber: string | null;
  currentInvoiceNumber: string | null;
}
