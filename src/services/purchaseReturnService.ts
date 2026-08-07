import { api } from "../lib/axios";
import type { PurchaseBatch } from "../types/purchaseBatch";
import type { PurchaseManualReturnRequest } from "../types/returns";

export const purchaseReturnService = {
  createManual: async (payload: PurchaseManualReturnRequest): Promise<PurchaseBatch> => {
    const { data } = await api.post<PurchaseBatch>("/purchase-returns/manual", payload);
    return data;
  },
  createBatch: async (payload: PurchaseManualReturnRequest): Promise<PurchaseBatch> => {
    const { data } = await api.post<PurchaseBatch>("/purchase-returns/batch", payload);
    return data;
  },
  importExcel: async (
    batchId: string,
    file: File,
    debitNoteNumber?: string,
    supplierCreditNoteNumber?: string,
    reason?: string,
    remark?: string
  ): Promise<PurchaseBatch> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("batchId", batchId);
    if (debitNoteNumber) formData.append("debitNoteNumber", debitNoteNumber);
    if (supplierCreditNoteNumber) formData.append("supplierCreditNoteNumber", supplierCreditNoteNumber);
    if (reason) formData.append("reason", reason);
    if (remark) formData.append("remark", remark);
    const { data } = await api.post<PurchaseBatch>("/purchase-returns/excel", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/purchase-returns/excel/template", { responseType: "blob" });
    triggerDownload(data, "purchase-return-template.xlsx");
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