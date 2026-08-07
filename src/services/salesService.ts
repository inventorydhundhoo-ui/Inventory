import { api } from "../lib/axios";
import type { SalesImportResult } from "../types/salesBatch";
import type { SalesBatch } from "../types/salesBatch";

export const salesService = {
  getAll: async (): Promise<SalesBatch[]> => {
    const { data } = await api.get<SalesBatch[]>("/sales-batches");
    return data;
  },

  upload: async (
    file: File,
    tradingPartnerId: string,
    invoiceNumber: string,
    invoiceDate: string,
    allowOversellRows: number[] = []
  ): Promise<SalesImportResult> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("tradingPartnerId", tradingPartnerId);
    if (invoiceNumber) formData.append("invoiceNumber", invoiceNumber);
    if (invoiceDate) formData.append("invoiceDate", invoiceDate);
    if (allowOversellRows.length > 0) {
      formData.append("allowOversellRows", allowOversellRows.join(","));
    }
    const { data } = await api.post<SalesImportResult>("/sales-batches/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  createManualSale: async (payload: import("../types/manualSale").ManualSalePayload): Promise<SalesBatch> => {
    const { data } = await api.post<SalesBatch>("/sales-batches/manual", payload);
    return data;
  },

  lookup: async (invoiceNumber: string): Promise<{exists:boolean; batchNumber?:string; pendingInvoice?:boolean; uploadedReports?:number; totalUnits?:number; tradingPartnerId?:string}> => {
    const { data } = await api.get("/sales-batches/lookup", { params: { invoiceNumber } });
    return data;
  },

  updateInvoice: async (batchId: string, actualInvoiceNumber: string, invoiceDate?: string, remark?: string): Promise<SalesBatch> => {
    const { data } = await api.put<SalesBatch>(`/sales-batches/${batchId}/invoice`, {
      actualInvoiceNumber, invoiceDate: invoiceDate || null, remark: remark || null,
    });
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
    file: File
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
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getBatchDetail: async (batchId: string): Promise<import("../types/batchDetail").BatchDetail> => {
    const { data } = await api.get(`/sales-batches/${batchId}/details`);
    return data;
  },

  exportBatchDetail: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/sales-batches/${batchId}/details/export`, {
      responseType: "blob",
    });
    triggerDownload(data, `batch-${batchId}-details.xlsx`);
  },

  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/sales-batches/template", { responseType: "blob" });
    triggerDownload(data, "sales-template.xlsx");
  },

  downloadErrorFile: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/sales-batches/${batchId}/error-file`, {
      responseType: "blob",
    });
    triggerDownload(data, `${batchId}-errors.xlsx`);
  },
};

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
