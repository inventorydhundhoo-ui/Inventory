import type { ReportPage } from "./reportService";
import { api } from "../lib/axios";
import type { PurchaseBatch } from "../types/purchaseBatch";
import { downloadBlob } from "../lib/download";

export const purchaseService = {
  getPage: async (page: number, size: number) => {
    const { data } = await api.get<ReportPage<PurchaseBatch>>("/purchase-batches/page", { params: { page, size } });
    return data;
  },

  getAll: async (): Promise<PurchaseBatch[]> => {
    const { data } = await api.get<PurchaseBatch[]>("/purchase-batches");
    return data;
  },

  upload: async (
    file: File,
    tradingPartnerId: string,
    invoiceNumber: string,
    invoiceDate: string,
    progressId?: string
  ): Promise<PurchaseBatch> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("tradingPartnerId", tradingPartnerId);
    if (invoiceNumber) formData.append("invoiceNumber", invoiceNumber);
    formData.append("invoiceDate", invoiceDate);
    const { data } = await api.post<PurchaseBatch>("/purchase-batches/upload", formData, {
      ...(progressId ? { params: { progressId } } : {}),
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  lookup: async (invoiceNumber: string): Promise<{exists:boolean; batchNumber?:string; pendingInvoice?:boolean; uploadedReports?:number; totalUnits?:number; tradingPartnerId?:string}> => {
    const { data } = await api.get("/purchase-batches/lookup", { params: { invoiceNumber } });
    return data;
  },

  updateInvoice: async (batchId: string, actualInvoiceNumber: string, invoiceDate?: string, remark?: string): Promise<PurchaseBatch> => {
    const payload: { actualInvoiceNumber: string; invoiceDate?: string; remark?: string } = { actualInvoiceNumber };
    if (invoiceDate) payload.invoiceDate = invoiceDate;
    if (remark !== undefined) payload.remark = remark;
    const { data } = await api.put<PurchaseBatch>(`/purchase-batches/${batchId}/invoice`, payload);
    return data;
  },

  getImportReports: async (batchId: string): Promise<import("../types/purchaseBatch").ImportReport[]> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/import-reports`);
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
    const { data } = await api.post(`/purchase-batches/${batchId}/reupload`, formData, {
      ...(progressId ? { params: { progressId } } : {}),
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getBatchDetail: async (batchId: string): Promise<import("../types/batchDetail").BatchDetail> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/details/summary`);
    return data;
  },

  getBatchDevices: async (batchId: string, after: string | null, signal: AbortSignal) => {
    const { data } = await api.get<import("../types/batchDetail").BatchDevicePage>(
      `/purchase-batches/${batchId}/details/device-page`, { params: { after }, signal });
    return data;
  },

  getBatchWarranty: async (batchId: string, signal: AbortSignal) => {
    const { data } = await api.get<import("../types/batchDetail").WarrantyCompletionStatus>(
      `/purchase-batches/${batchId}/details/warranty`, { signal });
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
    downloadBlob(data, `batch-${batchId}-details.xlsx`);
  },

  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/purchase-batches/template", { responseType: "blob" });
    downloadBlob(data, "purchase-template.xlsx");
  },

  downloadErrorFile: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/error-file`, {
      responseType: "blob",
    });
    downloadBlob(data, `${batchId}-errors.xlsx`);
  },

  downloadWarrantyExcel: async (batchId: string): Promise<void> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/warranty/download`, { responseType: "blob" });
    downloadBlob(data, `purchase-warranty-${batchId}.xlsx`);
  },

  uploadWarrantyExcel: async (batchId: string, file: File): Promise<import("../types/batchDetail").WarrantyUploadResult> => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await api.post(`/purchase-batches/${batchId}/warranty/reupload`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getWarrantyEditor: async (batchId: string): Promise<import("../types/batchDetail").PurchaseWarrantyEditor> => {
    const { data } = await api.get(`/purchase-batches/${batchId}/warranty/editor`);
    return data;
  },

  applyWarrantyEditor: async (
    batchId: string,
    updates: { inventoryItemId: string; durationMonths: number }[]
  ): Promise<import("../types/batchDetail").PurchaseWarrantyEditorApplyResult> => {
    const { data } = await api.put(`/purchase-batches/${batchId}/warranty/editor`, { updates });
    return data;
  },

  createManualPurchase: async (
    payload: import("../types/manualPurchase").ManualPurchasePayload
  ): Promise<PurchaseBatch> => {
    const { data } = await api.post<PurchaseBatch>("/purchase-batches/manual", payload);
    return data;
  },
  
};
