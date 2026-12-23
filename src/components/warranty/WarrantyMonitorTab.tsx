import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { warrantyService } from "../../services/warrantyService";
import { formatDate } from "../../lib/formatters";
import {
  warrantyStatusBadgeClass,
  warrantyStatusLabel,
  formatWarrantyRemaining,
  exposureLabel,
  exposureBadgeClass,
} from "../../lib/warrantyDisplay";
import type { WarrantyDateStatus, WarrantyType, WarrantyMonitorRow } from "../../types/warranty";

export function WarrantyMonitorTab({ organizationName = "Dhundhoo" }: { organizationName?: string }) {
  const [warrantyType, setWarrantyType] = useState<WarrantyType | "">("");
  const [status, setStatus] = useState<WarrantyDateStatus | "">("");
  const [supplierMissing, setSupplierMissing] = useState(true);
  const [customerTermNotConfigured, setCustomerTermNotConfigured] = useState(true);
  const [dhundhooLiabilityOnly, setDhundhooLiabilityOnly] = useState(false);
  const [completion, setCompletion] = useState<"" | "PENDING" | "PARTIAL" | "COMPLETED">("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [minDuration, setMinDuration] = useState("");
  const [maxDuration, setMaxDuration] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const activeFilters = {
    warrantyType: warrantyType || undefined,
    status: status || undefined,
    supplierMissing,
    customerTermNotConfigured,
    dhundhooLiabilityOnly,
    completion: completion || undefined,
    search: search || undefined,
    minDuration: minDuration ? Number(minDuration) : undefined,
    maxDuration: maxDuration ? Number(maxDuration) : undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  } as const;

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);
  const queryFilters = { ...activeFilters, search: debouncedSearch.trim() || undefined };
  const { data: rows, isLoading, isError } = useQuery({
    queryKey: ["warranty-monitor", queryFilters],
    queryFn: () => warrantyService.getMonitor(queryFilters),
  });

  // "Start Date Pending" → clickable action that applies the date to the whole
  // invoice (never a single device), then refreshes this report.
  const queryClient = useQueryClient();
  const [pendingRow, setPendingRow] = useState<WarrantyMonitorRow | null>(null);
  const [pendingDate, setPendingDate] = useState("");
  const startDateMutation = useMutation({
    mutationFn: ({ row, startDate }: { row: WarrantyMonitorRow; startDate: string }) =>
      row.warrantyType === "SUPPLIER"
        ? warrantyService.setSupplierWarrantyStartDateForBatch(row.purchaseBatchId!, startDate)
        : warrantyService.setCustomerWarrantyStartDateForBatch(row.salesBatchId!, startDate),
    onSuccess: () => {
      setPendingRow(null);
      setPendingDate("");
      queryClient.invalidateQueries({ queryKey: ["warranty-monitor"] });
    },
  });

  // Backend has no aggregate-count endpoint for /warranty/monitor — these are computed
  // client-side from the currently loaded rows, using only the dateStatus/exposure the
  // backend already calculated (never recalculated here).
  const summary = useMemo(() => {
    const list = rows ?? [];
    return {
      supplierActive: list.filter((r) => r.warrantyType === "SUPPLIER" && r.dateStatus === "ACTIVE").length,
      customerActive: list.filter((r) => r.warrantyType === "CUSTOMER" && r.dateStatus === "ACTIVE").length,
      expiringSoon: list.filter((r) => r.dateStatus === "EXPIRING_SOON").length,
      expired: list.filter((r) => r.dateStatus === "EXPIRED").length,
      liability: list.filter((r) => r.exposure === "DHUNDHOO_LIABILITY").length,
      supplierPending: list.filter((r) => r.warrantyType === "SUPPLIER" && !r.warrantyRecordId).length,
      customerPending: list.filter((r) => r.warrantyType === "CUSTOMER" && !r.warrantyRecordId).length,
    };
  }, [rows]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" onClick={() => warrantyService.exportMonitor(activeFilters)} className="btn-primary">
          Export Excel
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {([
          ["Supplier Active", summary.supplierActive],
          ["Customer Active", summary.customerActive],
          ["Expiring Soon", summary.expiringSoon],
          ["Expired", summary.expired],
          ["Supplier Pending", summary.supplierPending],
          ["Customer Pending", summary.customerPending],
        ] as const).map(([label, value]) => (
          <div key={label} className="border border-gray-200 rounded-lg px-3 py-2 bg-white">
            <div className="text-xs text-gray-400 uppercase">{label}</div>
            <div className="text-lg font-semibold text-gray-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Category, model, partner, invoice..." className="min-w-[16rem] flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm" />
        <select
          value={warrantyType}
          onChange={(e) => setWarrantyType(e.target.value as WarrantyType | "")}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="SUPPLIER">Supplier</option>
          <option value="CUSTOMER">Customer</option>
        </select>
        <select value={completion} onChange={(e) => setCompletion(e.target.value as typeof completion)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm">
          <option value="">All Completion</option><option value="PENDING">Pending</option><option value="PARTIAL">Partial</option><option value="COMPLETED">Completed</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as WarrantyDateStatus | "")}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="EXPIRING_SOON">Expiring Soon</option>
          <option value="EXPIRED">Expired</option>
        </select>
        <label className="flex items-center gap-1.5 text-sm text-gray-700">
          <input type="checkbox" checked={supplierMissing} onChange={(e) => setSupplierMissing(e.target.checked)} />
          Supplier Pending
        </label>
        <label className="flex items-center gap-1.5 text-sm text-gray-700">
          <input type="checkbox" checked={customerTermNotConfigured} onChange={(e) => setCustomerTermNotConfigured(e.target.checked)} />
          Customer Pending
        </label>
        <label className="flex items-center gap-1.5 text-sm text-gray-700">
          <input type="checkbox" checked={dhundhooLiabilityOnly} onChange={(e) => setDhundhooLiabilityOnly(e.target.checked)} />
          {organizationName} Liability Only
        </label>
      </div>
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-xs text-gray-500">Invoice From<input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mt-1 block border border-gray-300 rounded-lg px-3 py-2 text-sm" /></label>
        <label className="text-xs text-gray-500">Invoice To<input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mt-1 block border border-gray-300 rounded-lg px-3 py-2 text-sm" /></label>
        <label className="text-xs text-gray-500">Min Months<input type="number" min="1" value={minDuration} onChange={(e) => setMinDuration(e.target.value)} className="mt-1 block w-28 border border-gray-300 rounded-lg px-3 py-2 text-sm" /></label>
        <label className="text-xs text-gray-500">Max Months<input type="number" min="1" value={maxDuration} onChange={(e) => setMaxDuration(e.target.value)} className="mt-1 block w-28 border border-gray-300 rounded-lg px-3 py-2 text-sm" /></label>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[80rem] text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI / Serial</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Type</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Partner</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Invoice</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Duration</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Start Date</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">End Date</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading && (
                <tr><td colSpan={10} className="px-6 py-6 text-center text-gray-400">Loading...</td></tr>
              )}
              {isError && (
                <tr><td colSpan={10} className="px-6 py-6 text-center text-red-600">Unable to load the Warranty report.</td></tr>
              )}
              {!isLoading && !isError && (rows?.length ?? 0) === 0 && (
                <tr><td colSpan={10} className="px-6 py-6 text-center text-gray-400">No warranty records match the selected filters.</td></tr>
              )}
              {rows?.map((r) => {
                const isGap = !r.warrantyRecordId;
                const liability = exposureLabel(r.exposure, organizationName);
                return (
                  <tr key={`${r.inventoryItemId}-${r.warrantyType}-${r.warrantyRecordId ?? r.gapReason}`} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-mono text-sm">{r.imeiOrSerialNumber}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{r.productCategoryName ?? "Not Available"}<div className="text-xs text-gray-500">{r.manufacturer} {r.modelVersion}</div></td>
                    <td className="px-6 py-4 text-sm text-gray-700">{r.warrantyType === "SUPPLIER" ? "Supplier" : "Customer"}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{r.partnerName ?? "Not Available"}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{r.invoiceNumber ?? "Pending"}<div className="text-xs text-gray-500">{formatDate(r.invoiceDate)}</div></td>
                    <td className="px-6 py-4 text-sm text-gray-700">{r.durationMonths ? `${r.durationMonths} months` : "Pending"}</td>
                    {isGap ? (
                      <td colSpan={4} className="px-6 py-4 text-sm">
                        <span className="px-2 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                          {r.gapReason === "SUPPLIER_MISSING" ? "Supplier Warranty Pending" : "Customer Warranty Pending"}
                        </span>
                      </td>
                    ) : (
                      <>
                        <td className="px-6 py-4 text-sm text-gray-700">{formatDate(r.startDate)}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">{formatDate(r.endDate)}</td>
                        <td className="px-6 py-4 text-sm">
                          {r.dateStatus === "START_DATE_PENDING" && (r.purchaseBatchId || r.salesBatchId) ? (
                            <button
                              type="button"
                              onClick={() => { setPendingRow(r); setPendingDate(""); }}
                              className={`px-2 py-1 rounded-full text-xs font-semibold hover:underline ${warrantyStatusBadgeClass(r.dateStatus)}`}
                            >
                              {warrantyStatusLabel(r.dateStatus)} · Set Start Date
                            </button>
                          ) : (
                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${warrantyStatusBadgeClass(r.dateStatus)}`}>
                              {warrantyStatusLabel(r.dateStatus)}
                            </span>
                          )}
                          {liability && (
                            <span className={`block w-fit mt-1 px-2 py-1 rounded-full text-xs font-semibold ${exposureBadgeClass(r.exposure)}`}>
                              {liability}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">{formatWarrantyRemaining(r.endDate, r.dateStatus)}</td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {pendingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-white p-4 shadow-xl">
            <h3 className="text-sm font-semibold text-gray-900">
              Set {pendingRow.warrantyType === "SUPPLIER" ? "Supplier" : "Customer"} Warranty Start Date
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              Invoice {pendingRow.invoiceNumber ?? "—"} · {pendingRow.partnerName ?? "—"}
            </p>
            <p className="mt-1 text-xs text-amber-600">
              This applies the start date to every device on this invoice.
            </p>
            <input
              type="date"
              value={pendingDate}
              onChange={(e) => setPendingDate(e.target.value)}
              className="mt-3 w-full rounded-md border border-gray-300 px-2 py-1 text-sm"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={!pendingDate || startDateMutation.isPending}
                onClick={() => startDateMutation.mutate({ row: pendingRow, startDate: pendingDate })}
                className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {startDateMutation.isPending ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                onClick={() => { setPendingRow(null); setPendingDate(""); }}
                disabled={startDateMutation.isPending}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700"
              >
                Cancel
              </button>
            </div>
            {startDateMutation.isError && (
              <p className="mt-2 text-xs text-red-600">Failed to save start date.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
