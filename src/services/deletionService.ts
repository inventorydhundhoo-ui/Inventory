import { api } from "../lib/axios";
import type { DeletionPreview, DeletionResult } from "../types/deletion";
import type { ExcelPreview } from "../types/excelPreview";

type BatchType = "PURCHASE" | "SALES";

const prefix = (batchType: BatchType) => (batchType === "PURCHASE" ? "purchase-batches" : "sales-batches");

export const deletionService = {
  previewImportDeletion: async (batchType: BatchType, reportId: string): Promise<DeletionPreview> => {
    const { data } = await api.get(`/${prefix(batchType)}/import-reports/${reportId}/delete-preview`);
    return data;
  },

  deleteImport: async (batchType: BatchType, reportId: string, confirmationText: string): Promise<DeletionResult> => {
    const { data } = await api.delete(`/${prefix(batchType)}/import-reports/${reportId}`, {
      data: { confirmationText },
    });
    return data;
  },

  previewProductsDeletion: async (batchType: BatchType, batchId: string, inventoryItemIds: string[]): Promise<DeletionPreview> => {
    const { data } = await api.post(`/${prefix(batchType)}/${batchId}/products/delete-preview`, { inventoryItemIds });
    return data;
  },

  deleteProducts: async (batchType: BatchType, batchId: string, inventoryItemIds: string[], confirmationText: string): Promise<DeletionResult> => {
    const { data } = await api.post(`/${prefix(batchType)}/${batchId}/products/delete`, { inventoryItemIds, confirmationText });
    return data;
  },

  deleteEmptyInvoice: async (batchType: BatchType, batchId: string, confirmationText: string): Promise<void> => {
    await api.delete(`/${prefix(batchType)}/${batchId}/empty-invoice`, { data: { confirmationText } });
  },

  fileUrl: (reportId: string): string => {
    return `${api.defaults.baseURL}/import-reports/${reportId}/file`;
  },

  // Online Excel View — fetches JSON only, never triggers a download. See fileUrl above,
  // which remains the Download link.
  previewFile: async (reportId: string, page: number, signal: AbortSignal): Promise<ExcelPreview> => {
    const { data } = await api.get<ExcelPreview>(`/import-reports/${reportId}/preview`, { params: { page }, signal });
    return data;
  },

  deleteQuantity: async (batchId: string, productKey: string, quantity: number, confirmationText: string) => {
    const { data } = await api.post(`/purchase-batches/${batchId}/quantity-products/delete`, {
      productKey, quantity, confirmationText,
    });
    return data;
  },
};
