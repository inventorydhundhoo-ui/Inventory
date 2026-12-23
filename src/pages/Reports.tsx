import { useMutation, useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import {
  reportService,
  type PurchaseReportRow,
  type SalesReportRow,
  type TradingPartnerReportRow,
  type InvoiceReportRow,
} from "../services/reportService";
import { displayValue, formatDate, formatStatus } from "../lib/formatters";
import { InventoryReportTab } from "../components/reports/InventoryReportTab";
import { WarrantyMonitorTab } from "../components/warranty/WarrantyMonitorTab";
import { useSearchParams } from "react-router-dom";
import { useOptionalAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../lib/apiError";

const TABS = [
  { key: "purchase", label: "Purchase" },
  { key: "sales", label: "Sales" },
  { key: "inventory", label: "Inventory" },
  { key: "trading-partners", label: "Trading Partners" },
  { key: "invoices", label: "Invoices" },
  { key: "warranty", label: "Warranty" },
] as const;

type TabKey = (typeof TABS)[number]["key"];
type GenericTabKey = Exclude<TabKey, "inventory" | "warranty">;

export default function Reports() {
  const { user } = useOptionalAuth() ?? { user: null };
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const tab = TABS.find(({ key }) => key === requestedTab)?.key ?? "purchase";
  const isGenericTab = tab !== "inventory" && tab !== "warranty";
  const requestedPage = Number(searchParams.get("page") ?? 0);
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 0 && requestedPage <= 2_147_483_647 ? requestedPage : 0;
  const exportMutation = useMutation({ mutationFn: reportService.exportReport });

  const { data: reportPage, isLoading, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ["reports", tab, "page", page],
    queryFn: isGenericTab ? ({ signal }) => reportService.getReportPage(tab, page, signal) : undefined,
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === tab ? previous : undefined,
    enabled: isGenericTab,
  });
  const data = reportPage?.content;
  const goToPage = (next: number) => {
    setSearchParams(previous => {
      const params = new URLSearchParams(previous);
      if (next === 0) params.delete("page");
      else params.set("page", String(next));
      return params;
    });
  };

  const renderRows = () => {
    if (!data || data.length === 0) return null;

    switch (tab) {
      case "purchase":
        return (data as PurchaseReportRow[]).map((r, i) => (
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
        return (data as SalesReportRow[]).map((r, i) => (
          <tr key={i} className="hover:bg-gray-50">
            <td className="px-6 py-3 font-mono text-sm text-gray-900 font-bold">{r.currentBatchNumber}</td>
            <td className="px-6 py-3 text-sm">{formatDate(r.saleDate)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.tradingPartnerName)}</td>
            <td className="px-6 py-3 text-sm">{displayValue(r.currentInvoiceNumber)}</td>
            <td className="px-6 py-3 text-sm">{r.importedRecords}/{r.totalRecords}</td>
            <td className="px-6 py-3 text-sm">{r.failedRecords}</td>
          </tr>
        ));
      case "trading-partners":
        return (data as TradingPartnerReportRow[]).map((r, i) => (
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
        return (data as InvoiceReportRow[]).map((r, i) => (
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
      default:
        return null;
    }
  };

  const headersFor: Record<GenericTabKey, string[]> = {
    purchase: ["Purchase Invoice", "Uploaded Date", "Supplier", "Imported/Total", "Failed", "Invoice Status"],
    sales: ["Sales Invoice", "Sales Invoice Date", "Customer", "Invoice Reference", "Imported/Total", "Failed"],
    "trading-partners": ["Name", "Organization", "Purchases", "Sales", "Last Purchase", "Last Sale"],
    invoices: ["Current Batch", "Supplier", "Current Invoice", "Previous Reference", "Status", "Uploaded Date"],
  };

  return (
    <AppLayout title="Reports">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Reports</h2>
          <p className="text-gray-500">Monitor inventory, purchases, sales, and trading partner activity.</p>
        </div>
        {isGenericTab && (
          <button
            type="button"
            onClick={() => exportMutation.mutate(tab)}
            disabled={exportMutation.isPending}
            className="btn-primary w-full sm:w-auto"
          >
            {exportMutation.isPending ? "Exporting…" : "Export Excel"}
          </button>
        )}
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setSearchParams(t.key === "purchase" ? {} : { tab: t.key })}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-gray-900 text-gray-900"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isGenericTab && exportMutation.isError && exportMutation.variables === tab && (
        <p role="alert" className="text-sm text-red-700">{apiErrorMessage(exportMutation.error, "Unable to export this report. Please try again.")}</p>
      )}

      {tab === "inventory" ? (
        <InventoryReportTab />
      ) : tab === "warranty" ? (
        <WarrantyMonitorTab organizationName={user?.organizationName} />
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left border-collapse">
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
                    <td colSpan={headersFor[tab].length} className="empty-state text-red-700">
                      Unable to load report data.{" "}
                      <button type="button" className="underline" onClick={() => void refetch()}>Retry</button>
                    </td>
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
          {reportPage && (reportPage.totalPages > 1 || reportPage.page > 0) && (
            <nav aria-label="Report pages" className="flex items-center justify-end gap-3 border-t px-4 py-3 text-sm">
              <button type="button" className="disabled:opacity-40" disabled={isPlaceholderData || reportPage.first}
                onClick={() => goToPage(Math.max(0, reportPage.page - 1))}>Previous</button>
              <span role="status">{isPlaceholderData ? `Loading page ${page + 1}…`
                : `Page ${reportPage.page + 1} of ${Math.max(reportPage.totalPages, 1)}`}</span>
              <button type="button" className="disabled:opacity-40" disabled={isPlaceholderData || reportPage.last}
                onClick={() => goToPage(reportPage.page + 1)}>Next</button>
            </nav>
          )}
        </div>
      )}
    </AppLayout>
  );
}
