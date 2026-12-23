import { api } from "../lib/axios";
import type { SalesBatch } from "../types/salesBatch";
import type { EligibleReturnBatch, EligibleReturnInvoice, EligibleReturnItem, EligibleReturnPartner,
  SalesManualReturnRequest, ReturnEventPage, ReturnEventSummary, ReturnPreview } from "../types/returns";

export const salesReturnService = {
  eligiblePartners: async (): Promise<EligibleReturnPartner[]> => (await api.get("/sales-returns/eligible-partners")).data,
  eligibleInvoices: async (partnerId: string): Promise<EligibleReturnInvoice[]> =>
    (await api.get("/sales-returns/eligible-invoices", { params: { tradingPartnerId: partnerId } })).data,
  eligibleBatches: async (): Promise<EligibleReturnBatch[]> => (await api.get("/sales-returns/eligible-batches")).data,
  eligibleItems: async (batchId: string): Promise<EligibleReturnItem[]> =>
    (await api.get("/sales-returns/eligible-items", { params: { batchId } })).data,
  preview: async (batchId: string): Promise<ReturnPreview> =>
    (await api.get("/sales-returns/batch/preview", { params: { batchId } })).data,
  events: async (page: number, size: number, status: string, search: string): Promise<ReturnEventPage> =>
    (await api.get("/sales-returns/events", { params: { page, size, status: status || undefined, search: search || undefined } })).data,
  event: async (batchId: string, eventId: string): Promise<ReturnEventSummary> =>
    (await api.get(`/sales-returns/${batchId}/events/${eventId}`)).data,
  confirm: async (batchId: string, eventId: string) => (await api.post(`/sales-returns/${batchId}/events/${eventId}/confirm`)).data,
  // Revert is a 204 No Content contract: on success the event and its ledger entries no longer
  // exist server-side, so there is no response body to read. Do not read/return response.data.
  revert: async (batchId: string, eventId: string): Promise<void> => {
    await api.post(`/sales-returns/${batchId}/events/${eventId}/revert`);
  },
  updateNotes: async (batchId: string, eventId: string, notes: { creditNoteNumber?: string; customerDebitNoteNumber?: string }) =>
    (await api.patch(`/sales-returns/${batchId}/events/${eventId}/notes`, notes)).data,
  createManual: async (payload: SalesManualReturnRequest): Promise<SalesBatch> => {
    const { data } = await api.post<SalesBatch>("/sales-returns/manual", payload);
    return data;
  },
  createBatch: async (payload: Omit<SalesManualReturnRequest, "lines"> & { resellable: boolean; acceptMissingWarranty?: boolean }): Promise<SalesBatch> => {
    const { data } = await api.post<SalesBatch>("/sales-returns/batch", payload);
    return data;
  },
  importExcel: async (
    batchId: string,
    file: File,
    creditNoteNumber?: string,
    customerDebitNoteNumber?: string,
    reason?: string,
    remark?: string,
    acceptMissingWarranty = false
  ): Promise<SalesBatch> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("batchId", batchId);
    if (creditNoteNumber) formData.append("creditNoteNumber", creditNoteNumber);
    if (customerDebitNoteNumber) formData.append("customerDebitNoteNumber", customerDebitNoteNumber);
    if (reason) formData.append("reason", reason);
    if (remark) formData.append("remark", remark);
    formData.append("acceptMissingWarranty", String(acceptMissingWarranty));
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
