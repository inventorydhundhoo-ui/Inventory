import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { reportService } from "../services/reportService";
import { displayValue, formatDate, formatStatus } from "../lib/formatters";

const TABS = [
  { key: "purchase", label: "Purchase" },
  { key: "sales", label: "Sales" },
  { key: "inventory", label: "Inventory" },
  { key: "trading-partners", label: "Trading Partners" },
  { key: "invoices", label: "Invoices" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const QUERY_FN: Record<TabKey, () => Promise<any[]>> = {
  purchase: reportService.getPurchaseReport,
  sales: reportService.getSalesReport,
  inventory: reportService.getInventoryReport,
  "trading-partners": reportService.getTradingPartnerReport,
  invoices: reportService.getInvoiceReport,
};

export default function Reports() {
  const [tab, setTab] = useState<TabKey>("purchase");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["reports", tab],
    queryFn: QUERY_FN[tab],
  });

  const renderRows = () => {
    if (!data || data.length === 0) return null;

    switch (tab) {
      case "purchase":
        return data.map((r, i) => (
          <tr key={i} className="hover:bg-gray-50">
            <td className="px-6 py-3 font-mono text-sm text-gray-900 font-bold">{r.currentBatchNumber}</td>
            <td className="px-6 py-3 text-sm">{formatDate(r.uploadDate)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.tradingPartnerName)}</td>
            <td className="px-6 py-3 text-sm">{r.importedRecords}/{r.totalRecords}</td>
            <td className="px-6 py-3 text-sm">{r.failedRecords}</td>
            <td className="px-6 py-3 text-sm">{formatStatus(r.invoiceStatus)}</td>
          </tr>
        ));
      case "sales":
        return data.map((r, i) => (
          <tr key={i} className="hover:bg-gray-50">
            <td className="px-6 py-3 font-mono text-sm text-gray-900 font-bold">{r.currentBatchNumber}</td>
            <td className="px-6 py-3 text-sm">{formatDate(r.saleDate)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.tradingPartnerName)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.currentInvoiceNumber)}</td>
            <td className="px-6 py-3 text-sm">{r.importedRecords}/{r.totalRecords}</td>
            <td className="px-6 py-3 text-sm">{r.failedRecords}</td>
          </tr>
        ));
      case "inventory":
        return data.map((r, i) => (
          <tr key={i} className="hover:bg-gray-50">
            <td className="px-6 py-3 text-sm">{r.productCategoryName}</td>
            <td className="px-6 py-3 text-sm">{r.manufacturer} {r.modelVersion}</td>
            <td className="px-6 py-3 font-mono text-sm">{r.imeiOrSerialNumber ?? `${r.availableQuantity ?? 0} avail`}</td>
            <td className="px-6 py-3 text-sm">{r.status ?? "Quantity Item"}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.currentPurchaseBatchNumber)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.currentPurchaseInvoiceNumber)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.purchasePreviousReferences?.join(", "))}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.currentSalesBatchNumber)}</td>
          </tr>
        ));
      case "trading-partners":
        return data.map((r, i) => (
          <tr key={i} className="hover:bg-gray-50">
            <td className="px-6 py-3 text-sm font-medium">{r.name}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.organizationName)}</td>
            <td className="px-6 py-3 text-sm">{r.purchaseCount}</td>
            <td className="px-6 py-3 text-sm">{r.salesCount}</td>
            <td className="px-6 py-3 text-sm">{formatDate(r.lastPurchaseDate)}</td>
            <td className="px-6 py-3 text-sm">{formatDate(r.lastSaleDate)}</td>
          </tr>
        ));
      case "invoices":
        return data.map((r, i) => (
          <tr key={i} className="hover:bg-gray-50">
            <td className="px-6 py-3 font-mono text-sm text-gray-900 font-bold">{r.currentBatchNumber}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.tradingPartnerName)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.currentInvoiceNumber, "Pending")}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.previousReferences?.join(", "))}</td>
            <td className="px-6 py-3 text-sm">
              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                r.invoiceStatus === "UPLOADED" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
              }`}>
                {formatStatus(r.invoiceStatus)}
              </span>
            </td>
            <td className="px-6 py-3 text-sm">{formatDate(r.uploadDate)}</td>
          </tr>
        ));
    }
  };

  const headersFor: Record<TabKey, string[]> = {
    purchase: ["Purchase Invoice", "Uploaded Date", "Supplier", "Imported/Total", "Failed", "Invoice Status"],
    sales: ["Sales Invoice", "Sale Date", "Customer", "Invoice Reference", "Imported/Total", "Failed"],
    inventory: ["Product Category", "Product", "IMEI/Serial Number or Available Quantity", "Status", "Purchase Import Reference", "Purchase Invoice", "Previous Reference", "Sales Import Reference"],
    "trading-partners": ["Name", "Organization", "Purchases", "Sales", "Last Purchase", "Last Sale"],
    invoices: ["Current Batch", "Supplier", "Current Invoice", "Previous Reference", "Status", "Uploaded Date"],
  };

  return (
    <AppLayout title="Reports">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Reports</h2>
          <p className="text-gray-500">Monitor inventory, purchases, sales, and trading partner activity.</p>
        </div>
        <button
          onClick={() => reportService.exportReport(tab)}
          className="btn-primary"
        >
          Export Excel
        </button>
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-gray-900 text-gray-900"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                {headersFor[tab].map((h) => (
                  <th key={h} className="px-6 py-3 text-xs text-gray-400 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading && (
                <tr>
                  <td colSpan={headersFor[tab].length} className="loading-state">Loading report data...</td>
                </tr>
              )}
              {isError && (
                <tr>
                  <td colSpan={headersFor[tab].length} className="empty-state text-red-700">Unable to load report data.</td>
                </tr>
              )}
              {!isLoading && !isError && (!data || data.length === 0) && (
                <tr>
                  <td colSpan={headersFor[tab].length} className="empty-state">No report records found.</td>
                </tr>
              )}
              {renderRows()}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
