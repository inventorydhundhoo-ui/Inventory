import { api } from "../lib/axios";
import type { PurchaseBatch } from "../types/purchaseBatch";
import type { EligibleReturnBatch, EligibleReturnInvoice, EligibleReturnItem, EligibleReturnPartner,
  PurchaseManualReturnRequest, ReturnEventPage, ReturnEventSummary, ReturnPreview } from "../types/returns";

export const purchaseReturnService = {
  eligiblePartners: async (): Promise<EligibleReturnPartner[]> => (await api.get("/purchase-returns/eligible-partners")).data,
  eligibleInvoices: async (partnerId: string): Promise<EligibleReturnInvoice[]> =>
    (await api.get("/purchase-returns/eligible-invoices", { params: { tradingPartnerId: partnerId } })).data,
  eligibleBatches: async (): Promise<EligibleReturnBatch[]> => (await api.get("/purchase-returns/eligible-batches")).data,
  eligibleItems: async (batchId: string): Promise<EligibleReturnItem[]> =>
    (await api.get("/purchase-returns/eligible-items", { params: { batchId } })).data,
  preview: async (batchId: string): Promise<ReturnPreview> =>
    (await api.get("/purchase-returns/batch/preview", { params: { batchId } })).data,
  events: async (page: number, size: number, status: string, search: string): Promise<ReturnEventPage> =>
    (await api.get("/purchase-returns/events", { params: { page, size, status: status || undefined, search: search || undefined } })).data,
  event: async (batchId: string, eventId: string): Promise<ReturnEventSummary> =>
    (await api.get(`/purchase-returns/${batchId}/events/${eventId}`)).data,
  confirm: async (batchId: string, eventId: string) => (await api.post(`/purchase-returns/${batchId}/events/${eventId}/confirm`)).data,
  // Revert is a 204 No Content contract: on success the event and its ledger entries no longer
  // exist server-side, so there is no response body to read. Do not read/return response.data.
  revert: async (batchId: string, eventId: string): Promise<void> => {
    await api.post(`/purchase-returns/${batchId}/events/${eventId}/revert`);
  },
  updateNotes: async (batchId: string, eventId: string, notes: { debitNoteNumber?: string; supplierCreditNoteNumber?: string }) =>
    (await api.patch(`/purchase-returns/${batchId}/events/${eventId}/notes`, notes)).data,
  createManual: async (payload: PurchaseManualReturnRequest): Promise<PurchaseBatch> => {
    const { data } = await api.post<PurchaseBatch>("/purchase-returns/manual", payload);
    return data;
  },
  createBatch: async (payload: Omit<PurchaseManualReturnRequest, "lines">): Promise<PurchaseBatch> => {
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
