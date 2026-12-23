import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { PartnerLayout } from "../components/partner/PartnerLayout";
import { partnerBatchService } from "../services/partnerBatchService";
import { displayValue, formatDateTime, formatStatus, statusClass } from "../lib/formatters";
import type { PartnerBatchFilters } from "../types/partnerBatch";

const EMPTY_FILTERS: PartnerBatchFilters = { type: "ALL" };

export default function PartnerBatches() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<PartnerBatchFilters>(EMPTY_FILTERS);
  const [exporting, setExporting] = useState(false);

  const { data: batches = [], isLoading, isError, isFetching } = useQuery({
    queryKey: ["partner-batches", filters],
    queryFn: () => partnerBatchService.getMyBatches(filters),
  });

  const { data: filterOptions = [] } = useQuery({
    queryKey: ["partner-batches", "filter-options"],
    queryFn: partnerBatchService.getFilterOptions,
  });

  const selectedCategory = useMemo(
    () => filterOptions.find((c) => c.id === filters.categoryId),
    [filterOptions, filters.categoryId]
  );
  const manufacturerOptions = selectedCategory?.manufacturers ?? [];
  const selectedManufacturer = manufacturerOptions.find((m) => m.name === filters.manufacturer);
  const modelOptions = selectedManufacturer?.models ?? [];

  const updateFilters = (patch: Partial<PartnerBatchFilters>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
  };

  const onCategoryChange = (categoryId: string) => {
    setFilters((previous) => ({ ...previous, categoryId: categoryId || undefined, manufacturer: undefined, model: undefined }));
  };

  const onManufacturerChange = (manufacturer: string) => {
    setFilters((previous) => ({ ...previous, manufacturer: manufacturer || undefined, model: undefined }));
  };

  const clearFilters = () => setFilters(EMPTY_FILTERS);

  const handleExportFiltered = async () => {
    setExporting(true);
    try {
      await partnerBatchService.exportFiltered(filters);
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <PartnerLayout title="My Batches">
        <div className="text-gray-400">Loading...</div>
      </PartnerLayout>
    );
  }

  if (isError) {
    return (
      <PartnerLayout title="My Batches">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load your batches. If this continues, contact your account administrator.
        </div>
      </PartnerLayout>
    );
  }

  return (
    <PartnerLayout title="My Batches">
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <select
            value={filters.type ?? "ALL"}
            onChange={(e) => updateFilters({ type: e.target.value as PartnerBatchFilters["type"] })}
            className="form-control w-full sm:w-auto"
          >
            <option value="ALL">All</option>
            <option value="PURCHASE">Purchase</option>
            <option value="SALE">Sale</option>
          </select>

          <input
            type="date"
            value={filters.fromDate ?? ""}
            onChange={(e) => updateFilters({ fromDate: e.target.value || undefined })}
            className="form-control w-full sm:w-auto"
            aria-label="From Date"
          />
          <input
            type="date"
            value={filters.toDate ?? ""}
            onChange={(e) => updateFilters({ toDate: e.target.value || undefined })}
            className="form-control w-full sm:w-auto"
            aria-label="To Date"
          />

          <input
            value={filters.invoice ?? ""}
            onChange={(e) => updateFilters({ invoice: e.target.value || undefined })}
            placeholder="Invoice / Batch Reference"
            className="form-control w-full sm:w-48"
          />

          <select
            value={filters.categoryId ?? ""}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="form-control w-full sm:w-auto"
          >
            <option value="">All Categories</option>
            {filterOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={filters.manufacturer ?? ""}
            onChange={(e) => onManufacturerChange(e.target.value)}
            className="form-control w-full sm:w-auto"
            disabled={manufacturerOptions.length === 0}
          >
            <option value="">All Manufacturers</option>
            {manufacturerOptions.map((m) => (
              <option key={m.name} value={m.name}>{m.name}</option>
            ))}
          </select>

          <select
            value={filters.model ?? ""}
            onChange={(e) => updateFilters({ model: e.target.value || undefined })}
            className="form-control w-full sm:w-auto"
            disabled={modelOptions.length === 0}
          >
            <option value="">All Models</option>
            {modelOptions.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Clear Filters
            </button>
            {isFetching && <span className="text-xs text-gray-400">Updating...</span>}
          </div>
          <div className="hidden sm:block sm:flex-1" />
          <button
            type="button"
            onClick={handleExportFiltered}
            disabled={batches.length === 0 || exporting}
            className="btn-primary disabled:opacity-50 w-full sm:w-auto"
          >
            {exporting ? "Exporting..." : "Export Filtered"}
          </button>
        </div>
      </div>

      {batches.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-8 text-center text-gray-500">
          No batches match the selected filters.
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Date</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Invoice / Batch Reference</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Transaction Type</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Items</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batches.map((b) => (
                  <tr key={`${b.batchType}-${b.batchId}`} className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm">{formatDateTime(b.date)}</td>
                    <td className="px-6 py-3 text-sm">
                      <div className="font-medium">{b.batchNumber}</div>
                      <div className="text-xs text-gray-500">{displayValue(b.invoiceNumber, "No invoice yet")}</div>
                    </td>
                    <td className="px-6 py-3 text-sm">{b.batchType === "PURCHASE" ? "Purchase" : "Sale"}</td>
                    <td className="px-6 py-3 text-sm">{b.itemCount}</td>
                    <td className="px-6 py-3 text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusClass(b.status)}`}>
                        {formatStatus(b.status)}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        onClick={() => navigate(`/partner/batches/${b.batchType.toLowerCase()}/${b.batchId}`)}
                        className="text-xs font-semibold text-slate-700 hover:underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PartnerLayout>
  );
}