import { api } from "../lib/axios";
import type { SalesBatch } from "../types/salesBatch";
import type { SalesManualReturnRequest } from "../types/returns";

export const salesReturnService = {
  createManual: async (payload: SalesManualReturnRequest): Promise<SalesBatch> => {
    const { data } = await api.post<SalesBatch>("/sales-returns/manual", payload);
    return data;
  },
  createBatch: async (payload: SalesManualReturnRequest): Promise<SalesBatch> => {
    const { data } = await api.post<SalesBatch>("/sales-returns/batch", payload);
    return data;
  },
  importExcel: async (
    batchId: string,
    file: File,
    creditNoteNumber?: string,
    reason?: string,
    remark?: string
  ): Promise<SalesBatch> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("batchId", batchId);
    if (creditNoteNumber) formData.append("creditNoteNumber", creditNoteNumber);
    if (reason) formData.append("reason", reason);
    if (remark) formData.append("remark", remark);
    const { data } = await api.post<SalesBatch>("/sales-returns/excel", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/sales-returns/excel/template", { responseType: "blob" });
    triggerDownload(data, "sales-return-template.xlsx");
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