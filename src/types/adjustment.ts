export type AdjustmentAction = "STOCK_IN" | "STOCK_OUT";

export const STOCK_IN_REASONS = [
  "Found",
  "Recovered",
  "Physical Count Surplus",
  "Previous Adjustment Correction",
  "Other",
];

export const STOCK_OUT_REASONS = [
  "Lost",
  "Damaged",
  "Scrapped",
  "Physical Count Shortage",
  "Other",
];

export interface AdjustmentImeiLineRequest {
  imeiOrSerialNumber: string;
}

export interface AdjustmentQuantityLineRequest {
  productCategoryId: string;
  manufacturerId: string;
  modelId: string;
  quantity: number;
}

export interface ManualAdjustmentRequest {
  action: AdjustmentAction;
  reason: string;
  remark?: string;
  imeiLines: AdjustmentImeiLineRequest[];
  quantityLines: AdjustmentQuantityLineRequest[];
}

export interface AdjustmentLineValidationRow {
  rowNumber: number | null;
  type: "IMEI" | "QUANTITY";
  reason: string | null;
  imeiOrSerialNumber: string | null;
  productCategoryName: string | null;
  manufacturer: string | null;
  modelVersion: string | null;
  currentStatus: string | null;
  currentQuantity: number | null;
  adjustmentQuantity: number;
  projectedQuantity: number | null;
  valid: boolean;
  errorMessage: string | null;
}

export interface AdjustmentPreviewResponse {
  action: AdjustmentAction;
  reason: string;
  remark: string | null;
  lines: AdjustmentLineValidationRow[];
  totalProducts: number;
  totalQuantity: number;
  allValid: boolean;
}

export interface ExcelAdjustmentPreviewResponse {
  action: AdjustmentAction;
  totalRows: number;
  validRows: number;
  errorRows: number;
  lines: AdjustmentLineValidationRow[];
}

export interface AdjustmentResponse {
  adjustmentReference: string;
  action: AdjustmentAction;
  reason: string;
  remark: string | null;
  source: "MANUAL" | "EXCEL";
  totalRecords: number;
  importedRecords: number;
  failedRecords: number;
  hasErrorFile: boolean;
  totalProducts: number;
  totalQuantity: number;
  createdBy: string;
  createdAt: string;
  lines: AdjustmentLineValidationRow[];
}

export interface AdjustmentListRow {
  adjustmentReference: string;
  date: string;
  action: AdjustmentAction;
  reason: string;
  totalProducts: number;
  totalQuantity: number;
  createdBy: string;
}

export interface AdjustmentFilter {
  fromDate?: string;
  toDate?: string;
  action?: string;
  reason?: string;
  productCategoryId?: string;
  manufacturer?: string;
  modelVersion?: string;
  createdBy?: string;
  search?: string;
}

export interface ReportPageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}
