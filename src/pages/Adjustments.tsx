import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { adjustmentService } from "../services/adjustmentService";
import { formatDateTime, formatQuantity } from "../lib/formatters";
import { apiErrorMessage } from "../lib/apiError";
import { STOCK_IN_REASONS, STOCK_OUT_REASONS, type AdjustmentFilter } from "../types/adjustment";

const PAGE_SIZE = 20;

export default function Adjustments() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<AdjustmentFilter>({});
  const [draft, setDraft] = useState<AdjustmentFilter>({});
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["adjustments", filter, page],
    queryFn: () => adjustmentService.list(filter, page, PAGE_SIZE),
  });

  const applyFilters = () => {
    setFilter(draft);
    setPage(0);
  };

  const resetFilters = () => {
    setDraft({});
    setFilter({});
    setPage(0);
  };

  return (
    <AppLayout title="Adjustments">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Inventory Adjustments</h2>
          <p className="text-gray-500">Correct physical inventory differences — never a substitute for Purchase, Sale, or Return.</p>
        </div>
        <button
          onClick={() => navigate("/adjustments/new")}
          className="bg-[#111827] text-white px-5 py-2 rounded-lg font-semibold hover:opacity-90"
        >
          New Adjustment
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">From Date</label>
          <input type="date" value={draft.fromDate ?? ""} onChange={(e) => setDraft((p) => ({ ...p, fromDate: e.target.value || undefined }))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">To Date</label>
          <input type="date" value={draft.toDate ?? ""} onChange={(e) => setDraft((p) => ({ ...p, toDate: e.target.value || undefined }))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Action</label>
          <select value={draft.action ?? ""} onChange={(e) => setDraft((p) => ({ ...p, action: e.target.value || undefined }))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]">
            <option value="">All</option>
            <option value="STOCK_IN">Stock In</option>
            <option value="STOCK_OUT">Stock Out</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Search</label>
          <input value={draft.search ?? ""} onChange={(e) => setDraft((p) => ({ ...p, search: e.target.value || undefined }))}
            placeholder="Reference, IMEI, product..."
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Reason</label>
          <select value={draft.reason ?? ""} onChange={(e) => setDraft((p) => ({ ...p, reason: e.target.value || undefined }))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]">
            <option value="">All</option>
            {[...new Set([...STOCK_OUT_REASONS, ...STOCK_IN_REASONS])].map((reason) => <option key={reason} value={reason}>{reason}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2 lg:col-span-5 flex gap-2">
          <button onClick={applyFilters} className="bg-[#111827] text-white px-4 py-2 rounded-lg text-sm font-semibold hover:opacity-90">
            Apply Filters
          </button>
          <button onClick={resetFilters} className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50">
            Reset
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Adjustment Reference</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Date</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Action</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Reason</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Products</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Quantity</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Created By</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading && (
                <tr><td colSpan={8} className="px-6 py-6 text-center text-gray-400">Loading...</td></tr>
              )}
              {isError && (
                <tr><td colSpan={8} className="px-6 py-6 text-center text-red-700">
                  <span role="alert">{apiErrorMessage(error, "Unable to load adjustments.")}</span>{" "}
                  <button type="button" className="underline" onClick={() => void refetch()}>Retry</button>
                </td></tr>
              )}
              {!isLoading && !isError && (data?.content.length ?? 0) === 0 && (
                <tr><td colSpan={8} className="px-6 py-6 text-center text-gray-400">No adjustments found for the selected filters.</td></tr>
              )}
              {data?.content.map((row) => (
                <tr key={row.adjustmentReference} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-sm font-bold">
                    <Link to={`/adjustments/${row.adjustmentReference}`} className="font-medium text-gray-900 hover:underline">
                      {row.adjustmentReference}
                    </Link>
                  </td>
                  <td className="px-6 py-4 text-sm">{formatDateTime(row.date)}</td>
                  <td className="px-6 py-4 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${row.action === "STOCK_IN" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                      {row.action === "STOCK_IN" ? "Stock In" : "Stock Out"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm">{row.reason}</td>
                  <td className="px-6 py-4 text-sm text-right">{row.totalProducts}</td>
                  <td className="px-6 py-4 text-sm text-right">{formatQuantity(row.totalQuantity)}</td>
                  <td className="px-6 py-4 text-sm">{row.createdBy}</td>
                  <td className="px-6 py-4 text-sm">
                    <Link to={`/adjustments/${row.adjustmentReference}`} className="font-medium text-gray-900 hover:underline">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data && data.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-t border-gray-200 text-sm">
            <span className="text-gray-500">Page {data.page + 1} of {data.totalPages} · {data.totalElements} total</span>
            <div className="flex gap-2">
              <button disabled={data.first} onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40">Previous</button>
              <button disabled={data.last} onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
