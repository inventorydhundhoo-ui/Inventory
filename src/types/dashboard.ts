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
