import { api } from "../lib/axios";
import type {
  AdjustmentFilter,
  AdjustmentListRow,
  AdjustmentPreviewResponse,
  AdjustmentResponse,
  ExcelAdjustmentPreviewResponse,
  ManualAdjustmentRequest,
  ReportPageResponse,
} from "../types/adjustment";

export const adjustmentService = {
  previewManual: async (payload: ManualAdjustmentRequest): Promise<AdjustmentPreviewResponse> => {
    const { data } = await api.post<AdjustmentPreviewResponse>("/adjustments/manual/preview", payload);
    return data;
  },
  confirmManual: async (payload: ManualAdjustmentRequest): Promise<AdjustmentResponse> => {
    const { data } = await api.post<AdjustmentResponse>("/adjustments/manual/confirm", payload);
    return data;
  },
  previewExcel: async (file: File, action: string): Promise<ExcelAdjustmentPreviewResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("action", action);
    const { data } = await api.post<ExcelAdjustmentPreviewResponse>("/adjustments/excel/preview", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  confirmExcel: async (file: File, action: string): Promise<AdjustmentResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("action", action);
    const { data } = await api.post<AdjustmentResponse>("/adjustments/excel/confirm", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  list: async (filter: AdjustmentFilter, page: number, size: number): Promise<ReportPageResponse<AdjustmentListRow>> => {
    const { data } = await api.get<ReportPageResponse<AdjustmentListRow>>("/adjustments", {
      params: { ...filter, page, size },
    });
    return data;
  },
  getDetail: async (reference: string): Promise<AdjustmentResponse> => {
    const { data } = await api.get<AdjustmentResponse>(`/adjustments/${reference}`);
    return data;
  },
  downloadTemplate: async (): Promise<void> => {
    const { data } = await api.get("/adjustments/template", { responseType: "blob" });
    triggerDownload(data, "adjustment-template.xlsx");
  },
  downloadErrorFile: async (reference: string): Promise<void> => {
    const { data } = await api.get(`/adjustments/${reference}/error-file`, { responseType: "blob" });
    triggerDownload(data, `${reference}-errors.xlsx`);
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