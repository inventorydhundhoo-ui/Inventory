import type { ReportPage } from "./reportService";
import axios from "axios";
import { api } from "../lib/axios";
import type { SalesImportResult } from "../types/salesBatch";
import type { SalesBatch } from "../types/salesBatch";
import { downloadBlob } from "../lib/download";

function filenameFromHeaders(headers: Record<string, unknown>, fallback: string): string {
  const raw = headers["content-disposition"];
  if (typeof raw === "string") {
    const match = raw.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) return match[1];
  }
  return fallback;
}

export const salesService = {
  getPage: async (page: number, size: number) => {
    const { data } = await api.get<ReportPage<SalesBatch>>("/sales-batches/page", { params: { page, size } });
    return data;
  },

  getAll: async (): Promise<SalesBatch[]> => {
    const { data } = await api.get<SalesBatch[]>("/sales-batches");
    return data;
  },

  upload: async (
    file: File,
    tradingPartnerId: string,
    invoiceNumber: string,
    invoiceDate: string,
    allowOversellRows: number[] = [],
    allowMissingWarranty = false,
    progressId?: string
  ): Promise<SalesImportResult> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("tradingPartnerId", tradingPartnerId);
    if (invoiceNumber) formData.append("invoiceNumber", invoiceNumber);
    formData.append("invoiceDate", invoiceDate);
    if (allowOversellRows.length > 0) {
      formData.append("allowOversellRows", allowOversellRows.join(","));
    }
    formData.append("allowMissingWarranty", String(allowMissingWarranty));
    const { data } = await api.post<SalesImportResult>("/sales-batches/upload", formData, {
      ...(progressId ? { params: { progressId } } : {}),
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  createManualSale: async (payload: import("../types/manualSale").ManualSalePayload): Promise<SalesBatch> => {
    const { data } = await api.post<SalesBatch>("/sales-batches/manual", payload);
    return data;
  },

  // Export-only — never completes a sale. See ManualSale.tsx "Export Sale Excel".
  exportManualSale: async (payload: import("../types/manualSale").ManualSalePayload): Promise<void> => {
    try {
      const response = await api.post<Blob>("/sales-batches/manual/export", payload, {
        responseType: "blob",
      });
      const filename = filenameFromHeaders(response.headers, "sale-draft.xlsx");
      downloadBlob(response.data, filename);
    } catch (err) {
      // responseType "blob" means a JSON validation-error body from the backend also
      // arrives as a Blob — unwrap it back into response.data.error so apiErrorMessage(...)
      // can read it normally.
      if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          err.response.data = JSON.parse(text);
        } catch {
          // Leave the original Blob in place; apiErrorMessage falls back to the default message.
        }
      }
      throw err;
    }
  },

  lookup: async (invoiceNumber: string): Promise<{exists:boolean; batchNumber?:string; pendingInvoice?:boolean; uploadedReports?:number; totalUnits?:number; tradingPartnerId?:string}> => {
    const { data } = await api.get("/sales-batches/lookup", { params: { invoiceNumber } });
    return data;
  },

  updateInvoice: async (batchId: string, actualInvoiceNumber: string, invoiceDate?: string, remark?: string): Promise<SalesBatch> => {
    const payload: { actualInvoiceNumber: string; invoiceDate?: string; remark?: string } = { actualInvoiceNumber };
    if (invoiceDate) payload.invoiceDate = invoiceDate;
    if (remark !== undefined) payload.remark = remark;
    const { data } = await api.put<SalesBatch>(`/sales-batches/${batchId}/invoice`, payload);
    return data;
  },

  getImportReports: async (batchId: string): Promise<import("../types/purchaseBatch").ImportReport[]> => {
    const { data } = await api.get(`/sales-batches/${batchId}/import-reports`);
    return data;
  },

  getByPartner: async (tradingPartnerId: string): Promise<import("../types/returns").InvoiceOption[]> => {
    const { data } = await api.get(`/sales-batches/by-partner/${tradingPartnerId}`);
    return data;
  },

  reupload: async (
    batchId: string,
    file: File,
    progressId?: string
  ): Promise<{
    batchId: string;
    totalMatched: number;
    resolved: number;
    stillFailed: number;
    hasNewErrorFile: boolean;
  }> => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await api.post(`/sales-batches/${batchId}/reupload`, formData, {
      ...(progressId ? { params: { progressId } } : {}),
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getBatchDetail: async (batchId: string): Promise<import("../types/batchDetail").BatchDetail> => {
    const { data } = await api.get(`/sales-batches/${batchId}/details/summary`);
    return data;
  },

  getBatchDevices: async (batchId: string, after: string | null, signal: AbortSignal) => {
    const { data } = await api.get<import("../types/batchDetail").BatchDevicePage>(
      `/sales-batches/${batchId}/details/device-page`, { params: { after }, signal });
    return data;
  },

  getBatchWarranty: async (batchId: string, signal: AbortSignal) => {
    const { data } = await api.get<import("../types/batchDetail").WarrantyCompletionStatus>(
      `/sales-batches/${batchId}/details/warranty`, { signal });
    return data;
  },

  exportBatchDetail: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/sales-batches/${batchId}/details/export`, {
      responseType: "blob",
    });
    downloadBlob(data, `batch-${batchId}-details.xlsx`);
  },

  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/sales-batches/template", { responseType: "blob" });
    downloadBlob(data, "sales-template.xlsx");
  },

  downloadErrorFile: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/sales-batches/${batchId}/error-file`, {
      responseType: "blob",
    });
    downloadBlob(data, `${batchId}-errors.xlsx`);
  },

  downloadWarrantyExcel: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/sales-batches/${batchId}/warranty/download`, { responseType: "blob" });
    downloadBlob(data, `sales-warranty-${batchId}.xlsx`);
  },

  uploadWarrantyExcel: async (batchId: string, file: File): Promise<import("../types/batchDetail").WarrantyUploadResult> => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await api.post(`/sales-batches/${batchId}/warranty/reupload`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getWarrantyEditor: async (batchId: string): Promise<import("../types/batchDetail").SalesWarrantyEditor> => {
    const { data } = await api.get(`/sales-batches/${batchId}/warranty/editor`);
    return data;
  },

  applyWarrantyEditor: async (
    batchId: string,
    updates: { inventoryItemId: string; durationMonths: number }[]
  ): Promise<import("../types/batchDetail").SalesWarrantyEditorApplyResult> => {
    const { data } = await api.put(`/sales-batches/${batchId}/warranty/editor`, { updates });
    return data;
  },
};
