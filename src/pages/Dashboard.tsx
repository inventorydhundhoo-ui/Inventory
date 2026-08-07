import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { KpiCard } from "../components/dashboard/KpiCard";
import { dashboardService } from "../services/dashboardService";
import type { BatchSummary, DashboardSummary, ImportStatusPreviewItem, InventoryOverviewItem, LowStockItem } from "../types/dashboard";
import { formatDate as formatDisplayDate } from "../lib/formatters";

function formatDate(value: string | null) {
  return formatDisplayDate(value);
}

function statusBadgeClass(status: string) {
  switch (status.toUpperCase()) {
    case "HEALTHY":
    case "SUCCESS":
      return "bg-emerald-50 text-emerald-700 border border-emerald-100";
    case "LOW STOCK":
    case "PARTIAL":
      return "bg-amber-50 text-amber-700 border border-amber-100";
    case "OUT OF STOCK":
    case "FAILED":
      return "bg-red-50 text-red-700 border border-red-100";
    default:
      return "bg-gray-50 text-gray-700 border border-gray-200";
  }
}

function SectionShell({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: dashboardService.getSummary,
  });

  const { data: purchases, isLoading: purchasesLoading } = useQuery({
    queryKey: ["dashboard", "recent-purchases"],
    queryFn: dashboardService.getRecentPurchases,
  });

  const { data: sales, isLoading: salesLoading } = useQuery({
    queryKey: ["dashboard", "recent-sales"],
    queryFn: dashboardService.getRecentSales,
  });

  const summary = data as DashboardSummary | undefined;

  const importSummary = useMemo(() => {
    if (!summary) return null;
    return {
      successful: summary.successfulImports,
      partial: summary.partialImports,
      failed: summary.failedImports,
      total: summary.totalImports,
    };
  }, [summary]);

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">Dashboard</h2>
            <p className="mt-1 text-sm text-gray-500">Real-time overview of inventory and operations</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => navigate("/purchase")} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black">
              Upload Purchase
            </button>
            <button type="button" onClick={() => navigate("/sales")} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50">
              Upload Sales
            </button>
          </div>
        </div>

        {isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="font-medium">Unable to load dashboard data.</div>
            <button type="button" onClick={() => refetch()} className="mt-2 underline">
              Retry
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Available Stock"
            value={isLoading ? "…" : summary?.availableStock ?? 0}
            hint="View available devices →"
            accent="text-gray-900"
            onHoverContent={
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">Availability snapshot</div>
                <div className="text-sm text-gray-600">Current items marked available from live inventory data.</div>
              </div>
            }
            onClickPath="/inventory"
            onClickState="AVAILABLE"
          />

          <KpiCard
            title="Low Stock Alerts"
            value={isLoading ? "…" : summary?.lowStockAlerts ?? 0}
            hint="View low stock →"
            accent="text-amber-600"
            onHoverContent={summary?.lowStockItems && summary.lowStockItems.length > 0 ? (
              <div className="space-y-2">
                {summary.lowStockItems.slice(0, 4).map((item: LowStockItem) => (
                  <div key={`${item.productName}-${item.categoryName}`} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-gray-700">{item.productName}</span>
                    <span className="text-gray-500">{item.availableQuantity}/{item.minimumStockThreshold}</span>
                  </div>
                ))}
              </div>
            ) : <div className="text-sm text-gray-500">No low-stock items.</div>}
            onClickPath="/inventory"
            onClickState="LOW_STOCK"
          />

          <KpiCard
            title="Pending Invoices"
            value={isLoading ? "…" : summary?.pendingInvoices ?? 0}
            hint="View pending →"
            accent="text-amber-600"
            onHoverContent={summary?.importStatusPreview && summary.importStatusPreview.some((item) => item.status === "PENDING") ? (
              <div className="space-y-2">
                {summary.importStatusPreview.filter((item) => item.status === "PENDING").slice(0, 3).map((item: ImportStatusPreviewItem) => (
                  <div key={item.batchId} className="text-sm text-gray-600">
                    <div className="font-medium text-gray-900">{item.currentBatchNumber}</div>
                    <div>{item.fileName ?? "Pending invoice upload"}</div>
                  </div>
                ))}
              </div>
            ) : <div className="text-sm text-gray-500">No pending invoices.</div>}
            onClickPath="/purchase"
          />

          <KpiCard
            title="Excel Import"
            value={isLoading ? "…" : summary?.excelImportAlerts ?? 0}
            hint="View imports →"
            accent="text-gray-700"
            onHoverContent={importSummary ? (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">Import overview</div>
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <span>Successful</span>
                  <span>{importSummary.successful}</span>
                </div>
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <span>Partial</span>
                  <span>{importSummary.partial}</span>
                </div>
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <span>Failed</span>
                  <span>{importSummary.failed}</span>
                </div>
                <div className="mt-2 border-t border-gray-100 pt-2 text-sm font-medium text-gray-900">
                  Total imports {importSummary.total}
                </div>
              </div>
            ) : <div className="text-sm text-gray-500">No recent imports.</div>}
            onClickPath="/purchase"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_0.9fr]">
          <SectionShell title="Inventory Overview" action={<button type="button" onClick={() => navigate("/inventory")} className="text-sm font-medium text-gray-600 hover:text-gray-900">View All →</button>}>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">
                    <th className="pb-3 pr-4">Category</th>
                    <th className="pb-3 pr-4">Product</th>
                    <th className="pb-3 pr-4">Available</th>
                    <th className="pb-3 pr-4">Sold</th>
                    <th className="pb-3 pr-4">Total</th>
                    <th className="pb-3 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-gray-400">Loading inventory overview...</td>
                    </tr>
                  )}
                  {!isLoading && (!summary?.inventoryOverview || summary.inventoryOverview.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-gray-400">No inventory data yet.</td>
                    </tr>
                  )}
                  {summary?.inventoryOverview?.map((item: InventoryOverviewItem, index: number) => (
                    <tr key={`${item.categoryName}-${item.productName}-${index}`} className="cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50" onClick={() => navigate("/inventory")}>
                      <td className="py-3 pr-4 text-gray-700">{item.categoryName}</td>
                      <td className="py-3 pr-4 font-medium text-gray-900">{item.productName}</td>
                      <td className="py-3 pr-4 text-gray-700">{item.available}</td>
                      <td className="py-3 pr-4 text-gray-700">{item.sold}</td>
                      <td className="py-3 pr-4 text-gray-700">{item.total}</td>
                      <td className="py-3 pr-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusBadgeClass(item.status)}`}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionShell>

          <SectionShell title="Import Activity" action={<button type="button" onClick={() => navigate("/purchase")} className="text-sm font-medium text-gray-600 hover:text-gray-900">View imports →</button>}>
            <div className="space-y-3">
              {isLoading && <div className="py-6 text-center text-sm text-gray-400">Loading import activity...</div>}
              {!isLoading && (!summary?.importStatusPreview || summary.importStatusPreview.length === 0) && (
                <div className="py-6 text-center text-sm text-gray-400">No recent imports.</div>
              )}
              {summary?.importStatusPreview?.slice(0, 4).map((item: ImportStatusPreviewItem) => (
                <div key={`${item.importType}-${item.batchId}`} className="rounded-lg border border-gray-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{item.currentBatchNumber}</div>
                      <div className="text-xs text-gray-500">{item.importType} · {item.fileName ?? "Import file"}</div>
                    </div>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusBadgeClass(item.status)}`}>{item.status}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                    <span>{formatDate(item.uploadedAt)}</span>
                    <span>{item.successfulRecords}/{item.totalRecords} success</span>
                  </div>
                </div>
              ))}
            </div>
          </SectionShell>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SectionShell title="Recent Purchases" action={<button type="button" onClick={() => navigate("/purchase")} className="text-sm font-medium text-gray-600 hover:text-gray-900">View All →</button>}>
            <div className="space-y-3">
              {purchasesLoading && <div className="py-6 text-center text-sm text-gray-400">Loading recent purchases...</div>}
              {!purchasesLoading && (!purchases || purchases.length === 0) && (
                <div className="py-6 text-center text-sm text-gray-400">No recent purchases.</div>
              )}
              {purchases?.slice(0, 5).map((batch: BatchSummary) => (
                <div key={batch.batchId} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-3">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{batch.currentBatchNumber}</div>
                    <div className="text-xs text-gray-500">{batch.tradingPartnerName ?? "Not Available"}</div>
                  </div>
                  <div className="text-right text-xs text-gray-500">
                    <div>{batch.totalRecords} records</div>
                    <div>{batch.invoiceStatus ?? "Imported"}</div>
                  </div>
                </div>
              ))}
            </div>
          </SectionShell>

          <SectionShell title="Recent Sales" action={<button type="button" onClick={() => navigate("/sales")} className="text-sm font-medium text-gray-600 hover:text-gray-900">View All →</button>}>
            <div className="space-y-3">
              {salesLoading && <div className="py-6 text-center text-sm text-gray-400">Loading recent sales...</div>}
              {!salesLoading && (!sales || sales.length === 0) && (
                <div className="py-6 text-center text-sm text-gray-400">No recent sales.</div>
              )}
              {sales?.slice(0, 5).map((batch: BatchSummary) => (
                <div key={batch.batchId} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-3">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{batch.currentBatchNumber}</div>
                    <div className="text-xs text-gray-500">{batch.tradingPartnerName ?? "Not Available"}</div>
                  </div>
                  <div className="text-right text-xs text-gray-500">
                    <div>{batch.totalRecords} devices</div>
                    <div>{batch.importedRecords} imported</div>
                  </div>
                </div>
              ))}
            </div>
          </SectionShell>
        </div>
      </div>
    </AppLayout>
  );
}
