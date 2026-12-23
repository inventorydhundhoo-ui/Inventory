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
  hasErrorFile: boolean;
  failedRows: number;
  createdBy: string;
  createdAt: string;
  status: ReturnLifecycleStatus | null;
  revertDeadline: string | null;
  confirmedAt: string | null;
  confirmedBy: string | null;
  confirmationMode: ReturnConfirmationMode | null;
  revertedAt: string | null;
  revertedBy: string | null;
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
  customerDebitNoteNumber: string | null;
  reason: string | null;
  remark: string | null;
  lines: SalesReturnLine[];
  totalLines: number;
  totalQuantity: number;
  sourceFileName: string | null;
  hasErrorFile: boolean;
  failedRows: number;
  createdBy: string;
  createdAt: string;
  status: ReturnLifecycleStatus | null;
  revertDeadline: string | null;
  confirmedAt: string | null;
  confirmedBy: string | null;
  confirmationMode: ReturnConfirmationMode | null;
  revertedAt: string | null;
  revertedBy: string | null;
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
  customerDebitNoteNumber?: string;
  reason?: string;
  remark?: string;
  lines: SalesManualReturnLineRequest[];
}

export type ReturnLifecycleStatus = "PENDING_CONFIRMATION" | "CONFIRMED" | "REVERTED";
export type ReturnConfirmationMode = "MANUAL" | "AUTOMATIC" | "DEPENDENCY" | "AUTO_IMMEDIATE";

export interface EligibleReturnPartner { tradingPartnerId: string; name: string }
export interface EligibleReturnInvoice {
  batchId: string; batchNumber: string; invoiceNumber: string; invoiceDate: string;
  eligibleSerializedCount: number; eligibleQuantityUnits: number;
}
export interface EligibleReturnBatch extends EligibleReturnInvoice {
  tradingPartnerId: string; tradingPartnerName: string;
}
export interface ReturnPreview {
  batchId: string; currentBatchNumber: string; currentInvoiceNumber: string;
  tradingPartnerId: string; tradingPartnerName: string;
  totalSerializedProducts: number; totalQuantityUnits: number;
  unavailableSerializedCount: number; unavailableQuantityUnits: number;
  alreadyReturnedSerializedCount: number; alreadyReturnedQuantityUnits: number;
  eligibleSerializedCount: number; eligibleQuantityUnits: number;
  expiredWarrantyCount?: number; missingOrPendingWarrantyWarningCount?: number;
  warrantyAcknowledgementRequired?: boolean; canProceed: boolean; messages: string[];
}
export interface EligibleReturnItem {
  inventoryItemId: string; productCategoryId: string; productCategoryName: string;
  manufacturer: string | null; modelVersion: string | null; imeiOrSerialNumber: string | null;
  productKey: string | null; eligibleQuantity: number;
  warranty?: { eligible: boolean; blocked: boolean; warningRequired: boolean; warningCode: string | null };
}
export interface ReturnEventSummary {
  batchId: string; batchNumber: string; invoiceNumber: string; invoiceDate: string;
  partnerId: string; partnerName: string; eventId: string; method: "MANUAL" | "EXCEL" | "BATCH";
  createdAt: string; createdBy: string; status: ReturnLifecycleStatus; revertDeadline: string | null;
  confirmedAt: string | null; confirmedBy: string | null; confirmationMode: ReturnConfirmationMode | null;
  revertedAt: string | null; revertedBy: string | null; reason: string | null; remark: string | null;
  totalLines: number; totalQuantity: number; debitNoteNumber: string | null;
  supplierCreditNoteNumber: string | null; creditNoteNumber: string | null;
  customerDebitNoteNumber: string | null; confirmAllowed: boolean; revertAllowed: boolean; deadlineExpired: boolean;
}
export interface ReturnEventPage {
  content: ReturnEventSummary[]; page: number; size: number; totalElements: number; totalPages: number;
}
