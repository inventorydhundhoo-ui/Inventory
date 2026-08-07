export interface BatchDeviceRow {
  id: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  status: string | null;
  purchaseDate: string | null;
  purchaseInvoiceNumber: string | null;
  purchasePrice: number | null;
  purchaseBatchId: string | null;
  currentPurchaseBatchNumber: string | null;
  currentPurchaseInvoiceNumber: string | null;
  purchasePreviousReferences: string[];
  salesBatchId: string | null;
  currentSalesBatchNumber: string | null;
  currentSalesInvoiceNumber: string | null;
  salesPreviousReferences: string[];
  saleDate: string | null;
  saleTradingPartnerName: string | null;
  saleInvoiceNumber: string | null;
  salePrice: number | null;
}

export interface BatchQuantityRow {
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  availableQuantity: number | null;
  soldQuantity: number | null;
  productKey: string | null;
  purchaseInvoiceNumber: string | null;
}

export interface BatchDetail {
  batchId: string;
  batchNumber: string;
  sourceFileName: string;
  uploadedAt: string;
  uploadedBy: string;
  tradingPartnerName: string;
  totalRecords: number;
  importedRecords: number;
  failedRecords: number;
  invoiceNumber: string | null;
  invoiceStatus: string;
  pendingInvoice: boolean;
  invoiceDate: string | null;
  remark: string | null;
  previousReferences: string[];
  uploadedReportsCount: number;
  lastUploadAt: string | null;
  devices: BatchDeviceRow[];
  quantityProducts: BatchQuantityRow[];
}
