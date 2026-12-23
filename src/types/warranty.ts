export type WarrantyType = "SUPPLIER" | "CUSTOMER";
export type WarrantyDateStatus =
  | "DURATION_PENDING"
  | "START_DATE_PENDING"
  | "ACTIVE"
  | "EXPIRING_SOON"
  | "EXPIRED";
export type WarrantyExposure =
  | "SUPPLIER_COVERED"
  | "DHUNDHOO_LIABILITY"
  | "SUPPLIER_WARRANTY_NOT_CONFIGURED"
  | "CUSTOMER_OBLIGATION_ENDED"
  | "OUT_OF_WARRANTY"
  | "INSUFFICIENT_DATA";

export interface WarrantySummary {
  recordId: string;
  warrantyType: WarrantyType;
  durationMonths: number;
  // Phase 2: startDate/endDate are null while the warranty's start date is pending.
  startDate: string | null;
  endDate: string | null;
  dateStatus: WarrantyDateStatus;
  remainingDays?: number | null;
  lastValidMoment?: string | null; // lastCoveredDate 23:59:58
  expiryMoment?: string | null;    // lastCoveredDate 23:59:59
  partnerId: string | null;
  partnerName: string | null;
  batchReference: string | null;
  importReportId: string | null;
}

export interface WarrantyBatchSummary {
  purchaseBatchId: string;
  currentInvoiceNumber: string | null;
  currentBatchNumber: string | null;
  supplierId: string;
  supplierName: string;
  invoiceDate: string | null;
  purchaseDateFrom: string | null;
  purchaseDateTo: string | null;
  totalSerializedDevices: number;
  supplierWarrantyAssignedCount: number;
  customerTermConfiguredCount: number;
}

export interface WarrantyDeviceRow {
  inventoryItemId: string;
  imeiOrSerialNumber: string;
  productCategoryId: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  purchaseDate: string | null;
  status: string;
  supplierWarranty: WarrantySummary | null;
  configuredCustomerWarrantyMonths: number | null;
  currentCustomerWarranty: WarrantySummary | null;
  eligible: boolean;
  ineligibilityReason: string | null;
}

export interface WarrantyBatchDetail {
  batch: WarrantyBatchSummary;
  devices: WarrantyDeviceRow[];
}

/** GET /warranty/device/{inventoryItemId}/history — used by Device Details. */
export interface WarrantyDeviceHistory {
  inventoryItemId: string;
  imeiOrSerialNumber: string;
  supplierWarranty: WarrantySummary | null;
  currentCustomerWarranty: WarrantySummary | null;
  customerWarrantyHistory: WarrantySummary[];
}

export interface WarrantyMonitorRow {
  inventoryItemId: string;
  imeiOrSerialNumber: string;
  warrantyRecordId: string | null;
  warrantyType: WarrantyType;
  dateStatus: WarrantyDateStatus | null;
  remainingDays?: number | null;
  lastValidMoment?: string | null;
  expiryMoment?: string | null;
  exposure: WarrantyExposure | null;
  gapReason: "SUPPLIER_MISSING" | "CUSTOMER_WARRANTY_MISSING" | null;
  startDate: string | null;
  endDate: string | null;
  partnerName: string | null;
  productCategoryId: string | null;
  productCategoryName: string | null;
  manufacturer: string | null;
  modelVersion: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  durationMonths: number | null;
  completionStatus: "PENDING" | "PARTIAL" | "COMPLETED" | "NOT_APPLICABLE";
  // Stable batch id — use this (never invoiceNumber) for any "Set Start Date" action.
  purchaseBatchId: string | null;
  salesBatchId: string | null;
}

export interface WarrantyBatchStartDateUpdateResponse {
  batchId: string;
  invoiceNumber: string | null;
  warrantyType: WarrantyType;
  startDate: string;
  affectedCount: number;
}

export interface WarrantyMonitorFilters {
  warrantyType?: WarrantyType;
  status?: WarrantyDateStatus;
  supplierMissing?: boolean;
  customerTermNotConfigured?: boolean;
  dhundhooLiabilityOnly?: boolean;
  completion?: "PENDING" | "PARTIAL" | "COMPLETED";
  search?: string;
  minDuration?: number;
  maxDuration?: number;
  fromDate?: string;
  toDate?: string;
}

export interface WarrantyBatchListFilters {
  supplierId?: string;
  search?: string;
}

/** Phase 2: Device Details submits only a Warranty Start Date, never a duration.
 *  `remark` is required only when correcting an already-assigned start date. */
export interface UpdateWarrantyStartDateRequest {
  startDate: string; // yyyy-MM-dd
  remark?: string;
}