import { api } from "../lib/axios";
import type {
  PartnerBatchDetail,
  PartnerBatchFilters,
  PartnerBatchSummary,
  PartnerBatchType,
  PartnerFilterCategoryOption,
} from "../types/partnerBatch";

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

function filenameFromHeaders(headers: Record<string, unknown>, fallback: string): string {
  const raw = headers["content-disposition"];
  if (typeof raw === "string") {
    const match = raw.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) return match[1];
  }
  return fallback;
}

function filterParams(filters: PartnerBatchFilters) {
  return {
    type: filters.type && filters.type !== "ALL" ? filters.type : undefined,
    fromDate: filters.fromDate || undefined,
    toDate: filters.toDate || undefined,
    invoice: filters.invoice || undefined,
    categoryId: filters.categoryId || undefined,
    manufacturer: filters.manufacturer || undefined,
    model: filters.model || undefined,
  };
}

export const partnerBatchService = {
  getMyBatches: async (filters: PartnerBatchFilters = {}): Promise<PartnerBatchSummary[]> => {
    const { data } = await api.get<PartnerBatchSummary[]>("/partner/batches", {
      params: filterParams(filters),
    });
    return data;
  },

  getFilterOptions: async (): Promise<PartnerFilterCategoryOption[]> => {
    const { data } = await api.get<PartnerFilterCategoryOption[]>("/partner/batches/filter-options");
    return data;
  },

  getBatchDetail: async (batchType: PartnerBatchType, batchId: string): Promise<PartnerBatchDetail> => {
    const { data } = await api.get<PartnerBatchDetail>(
      `/partner/batches/${batchType.toLowerCase()}/${batchId}`
    );
    return data;
  },

  exportBatch: async (batchType: PartnerBatchType, batchId: string): Promise<void> => {
    const response = await api.get(`/partner/batches/${batchType.toLowerCase()}/${batchId}/export`, {
      responseType: "blob",
    });
    triggerDownload(response.data, filenameFromHeaders(response.headers, `${batchId}.xlsx`));
  },

  exportFiltered: async (filters: PartnerBatchFilters): Promise<void> => {
    const response = await api.get("/partner/batches/export", {
      params: filterParams(filters),
      responseType: "blob",
    });
    triggerDownload(response.data, filenameFromHeaders(response.headers, "filtered-partner-batches.xlsx"));
  },
};