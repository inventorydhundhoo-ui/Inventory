import { api } from "../lib/axios";
import { toWarrantyDateOnly } from "../lib/warrantyDisplay";
import type {
  WarrantyDeviceHistory,
  WarrantyMonitorRow,
  WarrantyMonitorFilters,
  WarrantySummary,
  WarrantyBatchStartDateUpdateResponse,
} from "../types/warranty";

export const warrantyService = {
  // Used by Device Details — kept as its own error/loading boundary from the rest of the
  // page so a Warranty API failure never blanks Device Details itself.
  getDeviceHistory: async (inventoryItemId: string): Promise<WarrantyDeviceHistory> => {
    const { data } = await api.get<WarrantyDeviceHistory>(`/warranty/device/${inventoryItemId}/history`);
    return data;
  },

  // Phase 2 — sets or corrects the Warranty Start Date. Duration always comes from Excel;
  // this call never sends one. `remark` is required by the backend only when correcting an
  // already-assigned start date.
  setSupplierWarrantyStartDate: async (inventoryItemId: string, startDate: string, remark?: string): Promise<WarrantySummary> => {
    const { data } = await api.post<WarrantySummary>(`/warranty/device/${inventoryItemId}/supplier`, { startDate: toWarrantyDateOnly(startDate), remark });
    return data;
  },
  setCustomerWarrantyStartDate: async (inventoryItemId: string, startDate: string, remark?: string): Promise<WarrantySummary> => {
    const { data } = await api.post<WarrantySummary>(`/warranty/device/${inventoryItemId}/customer`, { startDate: toWarrantyDateOnly(startDate), remark });
    return data;
  },

  // Invoice-scoped — applies the start date to every device on the Purchase/Sales
  // Invoice at once. Use these (not the per-device calls above) for any "Set Start
  // Date" action anywhere in the app.
  setSupplierWarrantyStartDateForBatch: async (purchaseBatchId: string, startDate: string, remark?: string): Promise<WarrantyBatchStartDateUpdateResponse> => {
    const { data } = await api.post<WarrantyBatchStartDateUpdateResponse>(`/warranty/purchase-batch/${purchaseBatchId}/supplier-start-date`, { startDate: toWarrantyDateOnly(startDate), remark });
    return data;
  },
  setCustomerWarrantyStartDateForBatch: async (salesBatchId: string, startDate: string, remark?: string): Promise<WarrantyBatchStartDateUpdateResponse> => {
    const { data } = await api.post<WarrantyBatchStartDateUpdateResponse>(`/warranty/sales-batch/${salesBatchId}/customer-start-date`, { startDate: toWarrantyDateOnly(startDate), remark });
    return data;
  },

  // Backend only supports assigning ONE device at a time for an already-sold device
  // (see WarrantyController#assignCustomerWarrantyAfterSale) — callers must loop.
  getMonitor: async (filters: WarrantyMonitorFilters = {}): Promise<WarrantyMonitorRow[]> => {
    const { data } = await api.get<WarrantyMonitorRow[]>("/warranty/monitor", {
      params: {
        warrantyType: filters.warrantyType || undefined,
        status: filters.status || undefined,
        supplierMissing: filters.supplierMissing ?? false,
        customerTermNotConfigured: filters.customerTermNotConfigured ?? false,
        dhundhooLiabilityOnly: filters.dhundhooLiabilityOnly ?? false,
        completion: filters.completion || undefined,
        search: filters.search || undefined,
        minDuration: filters.minDuration,
        maxDuration: filters.maxDuration,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
      },
    });
    return data;
  },

  exportMonitor: async (filters: WarrantyMonitorFilters = {}): Promise<void> => {
    const { data } = await api.get("/warranty/monitor/export", {
      params: {
        warrantyType: filters.warrantyType || undefined,
        status: filters.status || undefined,
        supplierMissing: filters.supplierMissing ?? true,
        customerTermNotConfigured: filters.customerTermNotConfigured ?? true,
        dhundhooLiabilityOnly: filters.dhundhooLiabilityOnly ?? false,
        completion: filters.completion || undefined,
        search: filters.search || undefined,
        minDuration: filters.minDuration,
        maxDuration: filters.maxDuration,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
      },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "warranty-report.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
