import { api } from "../lib/axios";

function triggerDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ---- Inventory Report types (Reports → Inventory) — kept here per project
// convention of avoiding new type files unless there's a strong reason. ----

export type InventoryPartnerMode = "SUPPLIERS" | "CUSTOMERS" | "TRADING_PARTNERS";

export interface InventoryReportFilters {
  fromDate?: string;
  toDate?: string;
  statuses?: string[];
  productCategoryIds?: string[];
  manufacturers?: string[];
  modelVersions?: string[];
  partnerIds?: string[];
  partnerMode?: InventoryPartnerMode;
  purchaseInvoice?: string;
  productType?: string;
  search?: string;
}

export interface InventoryReportPartnerOption {
  id: string;
  name: string;
}

export interface InventoryReportSummary {
  totalProducts: number;
  availableStock: number;
  soldStock: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface InventoryReportGroupRow {
  productKey: string;
  productCategoryId: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  productType: "SERIALIZED" | "QUANTITY";
  availableQuantity: number;
  soldQuantity: number;
  returnedQuantity: number;
  damagedQuantity: number;
  lowStockThreshold: number;
  status: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
}

export interface InventoryReportQuantityMovement {
  purchasedQuantity: number;
  purchaseReturnedQuantity: number;
  soldQuantity: number;
  salesReturnedQuantity: number;
  damagedQuantity: number;
  availableQuantity: number;
}

export interface InventoryReportDetail {
  productKey: string;
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  productType: "SERIALIZED" | "QUANTITY";
  summary: InventoryReportGroupRow;
  quantityMovement: InventoryReportQuantityMovement | null;
  deviceCount: number | null;
}

export interface InventoryReportDeviceRow {
  id: string;
  imeiOrSerialNumber: string;
  status: string;
  purchaseInvoiceNumber: string | null;
  purchaseDate: string | null;
  supplierName: string | null;
  saleInvoiceNumber: string | null;
  saleDate: string | null;
  customerName: string | null;
  returnReference: string | null;
  currentBatchNumber: string | null;
}

export interface ReportPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type InventoryExportDetailLevel = "SUMMARY" | "PRODUCT_DETAILS" | "IMEI_DETAILS";

// ---- Generic report row types (Reports → Purchase/Sales/Trading Partners/Invoices) ----

export interface PurchaseReportRow {
  currentBatchNumber: string;
  uploadDate: string;
  tradingPartnerName: string | null;
  importedRecords: number;
  totalRecords: number;
  failedRecords: number;
  invoiceStatus: string;
}

export interface SalesReportRow {
  currentBatchNumber: string;
  saleDate: string;
  tradingPartnerName: string | null;
  currentInvoiceNumber: string | null;
  importedRecords: number;
  totalRecords: number;
  failedRecords: number;
}

export interface TradingPartnerReportRow {
  name: string;
  organizationName: string | null;
  purchaseCount: number;
  salesCount: number;
  lastPurchaseDate: string | null;
  lastSaleDate: string | null;
}

export interface InvoiceReportRow {
  currentBatchNumber: string;
  tradingPartnerName: string | null;
  currentInvoiceNumber: string | null;
  previousReferences?: string[];
  invoiceStatus: string;
  uploadDate: string;
}

function inventoryParams(filters: InventoryReportFilters) {
  return {
    fromDate: filters.fromDate || undefined,
    toDate: filters.toDate || undefined,
    statuses: filters.statuses,
    productCategoryIds: filters.productCategoryIds,
    manufacturers: filters.manufacturers,
    modelVersions: filters.modelVersions,
    partnerIds: filters.partnerIds,
    partnerMode: filters.partnerMode,
    purchaseInvoice: filters.purchaseInvoice || undefined,
    productType: filters.productType || undefined,
    search: filters.search || undefined,
  };
}

const repeatedArrayParams = { indexes: null as null };

export const reportService = {
  getPurchaseReport: async (): Promise<PurchaseReportRow[]> => (await api.get("/reports/purchase")).data,
  getSalesReport: async (): Promise<SalesReportRow[]> => (await api.get("/reports/sales")).data,
  getTradingPartnerReport: async (): Promise<TradingPartnerReportRow[]> => (await api.get("/reports/trading-partners")).data,
  getInvoiceReport: async (): Promise<InvoiceReportRow[]> => (await api.get("/reports/invoices")).data,

  getReportPage: async (type: "purchase" | "sales" | "trading-partners" | "invoices", page: number, signal: AbortSignal) => {
    const { data } = await api.get<ReportPage<PurchaseReportRow | SalesReportRow | TradingPartnerReportRow | InvoiceReportRow>>(
      `/reports/${type}/page`, { params: { page, size: 20 }, signal },
    );
    return data;
  },

  exportReport: async (type: string) => {
    const { data } = await api.get(`/reports/${type}/export`, { responseType: "blob" });
    triggerDownload(data, `${type}-report.xlsx`);
  },

  // ---- Inventory Report (Reports → Inventory) ----
  // Replaces the old flat getInventoryReport()/`/reports/inventory` GET — that
  // endpoint was already removed on the backend (see ReportController.java),
  // superseded by the grouped/filtered/paginated endpoints below.

  getInventoryPartnerOptions: async (
    partnerMode: InventoryPartnerMode
  ): Promise<InventoryReportPartnerOption[]> => {
    const { data } = await api.get<InventoryReportPartnerOption[]>(
      "/reports/inventory/filter-options",
      { params: { partnerMode } }
    );
    return data;
  },

  getInventorySummary: async (filters: InventoryReportFilters): Promise<InventoryReportSummary> => {
    const { data } = await api.get<InventoryReportSummary>("/reports/inventory/summary", {
      params: inventoryParams(filters),
      paramsSerializer: repeatedArrayParams,
    });
    return data;
  },

  getInventoryGroups: async (
    filters: InventoryReportFilters,
    page: number,
    size: number,
    sortBy: string,
    sortDir: "asc" | "desc"
  ): Promise<ReportPage<InventoryReportGroupRow>> => {
    const { data } = await api.get<ReportPage<InventoryReportGroupRow>>("/reports/inventory", {
      params: { ...inventoryParams(filters), page, size, sortBy, sortDir },
      paramsSerializer: repeatedArrayParams,
    });
    return data;
  },

  getInventoryOverview: async (
    filters: InventoryReportFilters, page: number, size: number, sortBy: string, sortDir: "asc" | "desc",
    signal?: AbortSignal, snapshot = ""
  ) => {
    const { data } = await api.get<{ summary: InventoryReportSummary; groups: ReportPage<InventoryReportGroupRow>; snapshot?: string | null }>(
      "/reports/inventory/overview", {
        params: { ...inventoryParams(filters), page, size, sortBy, sortDir, snapshot },
        paramsSerializer: repeatedArrayParams,
        signal,
      },
    );
    return data;
  },

  getInventoryProductDetail: async (productKey: string): Promise<InventoryReportDetail> => {
    const { data } = await api.get<InventoryReportDetail>(
      `/reports/inventory/products/${encodeURIComponent(productKey)}`
    );
    return data;
  },

  getInventoryProductDevices: async (
    productKey: string,
    page: number,
    size: number,
    status?: string,
    signal?: AbortSignal
  ): Promise<ReportPage<InventoryReportDeviceRow>> => {
    const { data } = await api.get<ReportPage<InventoryReportDeviceRow>>(
      `/reports/inventory/products/${encodeURIComponent(productKey)}/devices`,
      { params: { page, size, status: status || undefined }, signal }
    );
    return data;
  },

  exportInventoryReport: async (filters: InventoryReportFilters, detailLevel: InventoryExportDetailLevel) => {
    const { data } = await api.get("/reports/inventory/export", {
      params: { ...inventoryParams(filters), detailLevel },
      paramsSerializer: repeatedArrayParams,
      responseType: "blob",
    });
    const filename =
      detailLevel === "PRODUCT_DETAILS"
        ? "inventory-product-details.xlsx"
        : detailLevel === "IMEI_DETAILS"
        ? "inventory-imei-details.xlsx"
        : "inventory-summary.xlsx";
    triggerDownload(data, filename);
  },
};
