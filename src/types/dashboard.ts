export interface DashboardStats {
  availableStock: number;
  soldStock: number;
  pendingInvoices: number;
  totalPurchaseBatches: number;
  totalSalesBatches: number;
}

export interface DashboardSummary {
  availableStock: number;
  lowStockAlerts: number;
  pendingInvoices: number;
  excelImportAlerts: number;
  totalImports: number;
  successfulImports: number;
  partialImports: number;
  failedImports: number;
  lowStockItems: LowStockItem[];
  inventoryOverview: InventoryOverviewItem[];
  importStatusPreview: ImportStatusPreviewItem[];
  warrantySummary: WarrantySummaryStats;
}

export interface WarrantySummaryStats {
  customerActive: number;
  supplierActive: number;
  expiringSoon: number;
  dhundhooLiability: number;
  supplierNotConfigured: number;
}

export interface LowStockItem {
  productName: string;
  categoryName: string;
  availableQuantity: number;
  minimumStockThreshold: number;
  shortage: number;
  status: string;
}

export interface InventoryOverviewItem {
  categoryName: string;
  productName: string;
  available: number;
  sold: number;
  total: number;
  status: string;
}

export interface ImportStatusPreviewItem {
  importType: string;
  batchId: string;
  currentBatchNumber: string;
  fileName: string | null;
  uploadedAt: string | null;
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  status: string;
}

export interface BatchSummary {
  batchId: string;
  currentBatchNumber: string;
  currentInvoiceNumber: string;
  previousReferences: string[];
  tradingPartnerId: string | null;
  tradingPartnerName: string | null;
  uploadedAt: string;
  totalRecords: number;
  importedRecords: number;
  failedRecords: number;
  invoiceStatus: string | null;
}

export interface DashboardOverview extends DashboardSummary {
  recentPurchases: BatchSummary[];
  recentSales: BatchSummary[];

  // ---- Phase 1 additions (dashboard redesign) ----
  availableSerializedStock: number;
  availableQuantityStock: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  failedExcelImports: number;
  pendingWarrantyStartDates: number;
  actionNeededTotal: number;
}

// ---- Phase 3 additions: movement + task bar contracts ----

export type DashboardMovementPeriod = "MONTH" | "QUARTER" | "YEAR" | "OVERALL";

export interface DashboardMovementBucket {
  key: string;
  label: string;
  purchased: number;
  sold: number;
}

export interface DashboardMovementResponse {
  period: DashboardMovementPeriod;
  purchasedTotal: number;
  soldTotal: number;
  buckets: DashboardMovementBucket[];
}

export type DashboardTaskPriority = "HIGH" | "MEDIUM" | "LOW";
export type DashboardTaskStatus = "ALL" | "OPEN" | "COMPLETED";

export interface DashboardTask {
  id: string;
  title: string;
  priority: DashboardTaskPriority;
  /** ISO LocalDate string, e.g. "2026-08-28". Never parse this with `new Date(value)` for
   *  calendar-day comparisons — that reinterprets it as UTC midnight and can display the
   *  previous/next day depending on the browser's timezone. Use a local Y/M/D parse instead. */
  dueDate: string;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Body for both POST (create) and PUT (update). Update must never include completion state —
 *  that is exclusively PATCH /completion via DashboardTaskCompletionRequest. */
export interface DashboardTaskRequest {
  title: string;
  priority: DashboardTaskPriority;
  dueDate: string;
}

export interface DashboardTaskCompletionRequest {
  completed: boolean;
}

export interface DashboardTaskListParams {
  status: DashboardTaskStatus;
  page: number;
  size: number;
}

/** remainingCount/completedCount are always the global open/completed counts, independent of
 *  the requested status filter. totalElements/totalPages apply to the requested filter only. */
export interface DashboardTaskPage {
  tasks: DashboardTask[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  remainingCount: number;
  completedCount: number;
}