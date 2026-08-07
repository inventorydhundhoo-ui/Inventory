export interface InvoiceOption {
  batchId: string;
  currentBatchNumber: string;
  currentInvoiceNumber: string;
  uploadedAt: string;
  totalRecords: number;
  invoiceStatus: string;
}

export interface PurchaseReturnLine {
  inventoryItemId: string;
  productCategoryId: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  productKey: string | null;
  quantity: number;
  purchasePriceAtReturn: number | null;
  rowNumber: number | null;
  status: string;
  lineRemark: string | null;
}

export interface PurchaseReturnEvent {
  eventId: string;
  method: "MANUAL" | "EXCEL" | "BATCH";
  debitNoteNumber: string | null;
  supplierCreditNoteNumber: string | null;
  reason: string | null;
  remark: string | null;
  lines: PurchaseReturnLine[];
  totalLines: number;
  totalQuantity: number;
  sourceFileName: string | null;
  errorFilePath: string | null;
  failedRows: number;
  createdBy: string;
  createdAt: string;
}

export interface PurchaseManualReturnLineRequest {
  inventoryItemId: string;
  quantity: number;
}

export interface PurchaseManualReturnRequest {
  batchId: string;
  debitNoteNumber?: string;
  supplierCreditNoteNumber?: string;
  reason?: string;
  remark?: string;
  lines: PurchaseManualReturnLineRequest[];
}

export interface SalesReturnLine {
  inventoryItemId: string;
  productCategoryId: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  productKey: string | null;
  quantity: number;
  resellable: boolean;
  conditionRemark: string | null;
  salePriceAtReturn: number | null;
  rowNumber: number | null;
  status: string;
  lineRemark: string | null;
}

export interface SalesReturnEvent {
  eventId: string;
  method: "MANUAL" | "EXCEL" | "BATCH";
  creditNoteNumber: string | null;
  reason: string | null;
  remark: string | null;
  lines: SalesReturnLine[];
  totalLines: number;
  totalQuantity: number;
  sourceFileName: string | null;
  errorFilePath: string | null;
  failedRows: number;
  createdBy: string;
  createdAt: string;
}

export interface SalesManualReturnLineRequest {
  inventoryItemId: string;
  quantity: number;
  resellable: boolean;
  conditionRemark?: string;
}

export interface SalesManualReturnRequest {
  batchId: string;
  creditNoteNumber?: string;
  reason?: string;
  remark?: string;
  lines: SalesManualReturnLineRequest[];
}