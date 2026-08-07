import { api } from "../lib/axios";
import type { PurchaseBatch } from "../types/purchaseBatch";

export const purchaseService = {
  getAll: async (): Promise<PurchaseBatch[]> => {
    const { data } = await api.get<PurchaseBatch[]>("/purchase-batches");
    return data;
  },

  upload: async (
    file: File,
    tradingPartnerId: string,
    invoiceNumber: string,
    invoiceDate = ""
  ): Promise<PurchaseBatch> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("tradingPartnerId", tradingPartnerId);
    if (invoiceNumber) formData.append("invoiceNumber", invoiceNumber);
    if (invoiceDate) formData.append("invoiceDate", invoiceDate);
    const { data } = await api.post<PurchaseBatch>("/purchase-batches/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  updateInvoiceNumber: async (batchId: string, invoiceNumber: string): Promise<PurchaseBatch> => {
    const { data } = await api.put<PurchaseBatch>(
      `/purchase-batches/${batchId}/invoice-number`,
      { invoiceNumber }
    );
    return data;
  },

  lookup: async (invoiceNumber: string): Promise<{exists:boolean; batchNumber?:string; pendingInvoice?:boolean; uploadedReports?:number; totalUnits?:number; tradingPartnerId?:string}> => {
    const { data } = await api.get("/purchase-batches/lookup", { params: { invoiceNumber } });
    return data;
  },

  updateInvoice: async (batchId: string, actualInvoiceNumber: string, invoiceDate?: string, remark?: string): Promise<PurchaseBatch> => {
    const { data } = await api.put<PurchaseBatch>(`/purchase-batches/${batchId}/invoice`, {
      actualInvoiceNumber, invoiceDate: invoiceDate || null, remark: remark || null,
    });
    return data;
  },

  getImportReports: async (batchId: string): Promise<import("../types/purchaseBatch").ImportReport[]> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/import-reports`);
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
    const { data } = await api.post(`/purchase-batches/${batchId}/reupload`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getBatchDetail: async (batchId: string): Promise<import("../types/batchDetail").BatchDetail> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/details`);
    return data;
  },

  getByPartner: async (tradingPartnerId: string): Promise<import("../types/returns").InvoiceOption[]> => {
    const { data } = await api.get(`/purchase-batches/by-partner/${tradingPartnerId}`);
    return data;
  },

  exportBatchDetail: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/details/export`, {
      responseType: "blob",
    });
    triggerDownload(data, `batch-${batchId}-details.xlsx`);
  },

  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/purchase-batches/template", { responseType: "blob" });
    triggerDownload(data, "purchase-template.xlsx");
  },

  downloadErrorFile: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/error-file`, {
      responseType: "blob",
    });
    triggerDownload(data, `${batchId}-errors.xlsx`);
  },

  createManualPurchase: async (
    payload: import("../types/manualPurchase").ManualPurchasePayload
  ): Promise<PurchaseBatch> => {
    const { data } = await api.post<PurchaseBatch>("/purchase-batches/manual", payload);
    return data;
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
