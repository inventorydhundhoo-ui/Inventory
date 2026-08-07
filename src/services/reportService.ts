import { api } from "../lib/axios";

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

export const reportService = {
  getPurchaseReport: async () => (await api.get("/reports/purchase")).data,
  getSalesReport: async () => (await api.get("/reports/sales")).data,
  getInventoryReport: async () => (await api.get("/reports/inventory")).data,
  getTradingPartnerReport: async () => (await api.get("/reports/trading-partners")).data,
  getInvoiceReport: async () => (await api.get("/reports/invoices")).data,

  exportReport: async (type: string) => {
    const { data } = await api.get(`/reports/${type}/export`, { responseType: "blob" });
    triggerDownload(data, `${type}-report.xlsx`);
  },
};