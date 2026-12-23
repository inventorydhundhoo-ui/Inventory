import { useRef, useState } from "react";
import { hashKey, keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import {
  reportService,
  type InventoryExportDetailLevel,
  type InventoryReportFilters,
  type InventoryReportGroupRow,
} from "../../services/reportService";
import { displayValue, formatDate, formatQuantity, formatStatus, statusClass } from "../../lib/formatters";
import { InventoryReportFiltersPanel } from "./InventoryReportFiltersPanel";
import { apiErrorMessage } from "../../lib/apiError";

const PAGE_SIZE = 20;
const DEVICE_PAGE_SIZE = 20;

type SortBy = "product" | "category" | "available" | "sold";
type SortDir = "asc" | "desc";

const DEVICE_STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "AVAILABLE", label: "Available" },
  { value: "SOLD", label: "Sold" },
  { value: "DAMAGED", label: "Damaged" },
];

function SummaryCard({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className={`rounded-lg p-3 text-center ${tone ?? "bg-gray-50"}`}>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <div className="text-xs text-gray-500 uppercase">{label}</div>
    </div>
  );
}

function SortHeader({
  label,
  column,
  sortBy,
  sortDir,
  onSort,
  className,
}: {
  label: string;
  column: SortBy;
  sortBy: SortBy;
  sortDir: SortDir;
  onSort: (column: SortBy) => void;
  className?: string;
}) {
  const active = sortBy === column;

  return (
    <th className={`px-4 py-3 text-xs text-gray-400 uppercase ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`flex items-center gap-1 hover:text-gray-700 ${active ? "text-gray-700" : ""}`}
      >
        {label}
        {active && <span>{sortDir === "asc" ? "↑" : "↓"}</span>}
      </button>
    </th>
  );
}

function SerializedDeviceSection({ productKey }: { productKey: string }) {
  const [devicePage, setDevicePage] = useState(0);
  const [deviceStatus, setDeviceStatus] = useState("");

  const { data, isLoading, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ["reports", "inventory", "devices", productKey, devicePage, deviceStatus],
    queryFn: ({ signal }) =>
      reportService.getInventoryProductDevices(
        productKey,
        devicePage,
        DEVICE_PAGE_SIZE,
        deviceStatus || undefined,
        signal
      ),
    placeholderData: keepPreviousData,
  });

  const from = (data?.totalElements ?? 0) === 0 ? 0 : data!.page * data!.size + 1;
  const to = data
    ? Math.min(data.page * data.size + data.content.length, data.totalElements)
    : 0;

  return (
    <div className="mt-4">
      <div className="flex justify-between items-center mb-2">
        <h4 className="text-xs font-semibold text-gray-400 uppercase">Devices</h4>
        <select
          value={deviceStatus}
          onChange={(event) => {
            setDeviceStatus(event.target.value);
            setDevicePage(0);
          }}
          className="form-control w-auto text-sm"
        >
          {DEVICE_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="border border-gray-200 rounded-lg overflow-hidden overflow-x-auto">
        <table className="w-full min-w-[64rem] text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">IMEI / Serial</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Status</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Purchase Invoice</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Purchase Invoice Date</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Supplier</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Sale Invoice</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Sales Invoice Date</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Customer</th>
              <th className="px-3 py-2 text-xs text-gray-400 uppercase">Return Ref</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={9} className="px-3 py-4 text-center text-gray-400">
                  Loading devices...
                </td>
              </tr>
            )}
            {isError && (
              <tr>
                <td colSpan={9} className="px-3 py-4 text-center text-red-700">
                  Unable to load devices.{" "}
                  <button type="button" className="underline" onClick={() => void refetch()}>Retry</button>
                </td>
              </tr>
            )}
            {!isLoading && !isError && (data?.content.length ?? 0) === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-4 text-center text-gray-400">
                  No devices found for the selected filter.
                </td>
              </tr>
            )}
            {data?.content.map((device) => (
              <tr key={device.id} className="hover:bg-gray-50">
                <td className="px-3 py-2 font-mono">{device.imeiOrSerialNumber}</td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusClass(device.status)}`}>
                    {formatStatus(device.status)}
                  </span>
                </td>
                <td className="px-3 py-2">{displayValue(device.purchaseInvoiceNumber)}</td>
                <td className="px-3 py-2">{formatDate(device.purchaseDate)}</td>
                <td className="px-3 py-2">{displayValue(device.supplierName)}</td>
                <td className="px-3 py-2">{displayValue(device.saleInvoiceNumber)}</td>
                <td className="px-3 py-2">{formatDate(device.saleDate)}</td>
                <td className="px-3 py-2">{displayValue(device.customerName)}</td>
                <td className="px-3 py-2">{displayValue(device.returnReference)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.totalElements > 0 && (
        <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
          <span>{from}–{to} of {data.totalElements} devices</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPlaceholderData || data.first}
              onClick={() => setDevicePage(Math.max(0, data.page - 1))}
              className="px-2 py-1 border border-gray-200 rounded disabled:opacity-40"
            >
              Previous
            </button>
            <span role="status">{isPlaceholderData ? `Loading page ${devicePage + 1}…`
              : `Page ${data.page + 1} of ${Math.max(data.totalPages, 1)}`}</span>
            <button
              type="button"
              disabled={isPlaceholderData || data.last}
              onClick={() => setDevicePage(data.page + 1)}
              className="px-2 py-1 border border-gray-200 rounded disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function QuantityMovementSection({ productKey }: { productKey: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["reports", "inventory", "product", productKey],
    queryFn: () => reportService.getInventoryProductDetail(productKey),
  });

  if (isLoading) {
    return <div className="text-sm text-gray-400 py-4 text-center">Loading movement...</div>;
  }

  const movement = data?.quantityMovement;
  if (!movement) return null;

  return (
    <div className="mt-4">
      <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Quantity Movement</h4>
      <div className="grid grid-cols-2 gap-3">
        <SummaryCard label="Purchased Quantity" value={formatQuantity(movement.purchasedQuantity)} />
        <SummaryCard label="Purchase Returned" value={formatQuantity(movement.purchaseReturnedQuantity)} />
        <SummaryCard label="Sold Quantity" value={formatQuantity(movement.soldQuantity)} />
        <SummaryCard label="Sales Returned" value={formatQuantity(movement.salesReturnedQuantity)} />
        <SummaryCard label="Damaged Quantity" value={formatQuantity(movement.damagedQuantity)} />
        <SummaryCard label="Available Quantity" value={formatQuantity(movement.availableQuantity)} tone="bg-green-50" />
      </div>
    </div>
  );
}

function ProductDetailDrawer({ productKey, onClose }: { productKey: string; onClose: () => void }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["reports", "inventory", "product", productKey],
    queryFn: () => reportService.getInventoryProductDetail(productKey),
  });

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-end z-50" onClick={onClose}>
      <div
        className="bg-white w-full max-w-xl h-full overflow-y-auto p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-lg text-gray-900">
            {data
              ? `${displayValue(data.manufacturer)} ${displayValue(data.modelVersion, "")}`
              : "Product Detail"}
          </h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl">
            ×
          </button>
        </div>

        {isLoading && <div className="text-sm text-gray-400 py-6 text-center">Loading product detail...</div>}
        {isError && <div className="text-sm text-red-700 py-6 text-center">Unable to load product detail.</div>}

        {data && (
          <>
            <p className="text-sm text-gray-500 mb-1">{data.productCategoryName}</p>
            <p className="text-sm text-gray-500 mb-4">{formatStatus(data.productType)}</p>
            <div className="grid grid-cols-2 gap-3 mb-4 sm:grid-cols-4">
              <SummaryCard label="Available" value={formatQuantity(data.summary.availableQuantity)} tone="bg-green-50" />
              <SummaryCard label="Sold" value={formatQuantity(data.summary.soldQuantity)} />
              <SummaryCard label="Returned" value={formatQuantity(data.summary.returnedQuantity)} />
              <SummaryCard label="Damaged" value={formatQuantity(data.summary.damagedQuantity)} />
              <SummaryCard label="Low Stock Threshold" value={formatQuantity(data.summary.lowStockThreshold)} />
              <div className="rounded-lg p-3 text-center bg-gray-50 flex flex-col items-center justify-center">
                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusClass(data.summary.status)}`}>
                  {formatStatus(data.summary.status)}
                </span>
                <div className="text-xs text-gray-500 uppercase mt-1">Current Status</div>
              </div>
            </div>

            {data.productType === "SERIALIZED" ? (
              <SerializedDeviceSection productKey={productKey} />
            ) : (
              <QuantityMovementSection productKey={productKey} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function InventoryReportTab() {
  const [appliedFilters, setAppliedFilters] = useState<InventoryReportFilters>({});
  const [page, setPage] = useState(0);
  const navigationSnapshot = useRef<string | null>(null);
  const [sortBy, setSortBy] = useState<SortBy>("product");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selectedProductKey, setSelectedProductKey] = useState<string | null>(null);
  const exportMutation = useMutation({
    mutationFn: (detailLevel: InventoryExportDetailLevel) => reportService.exportInventoryReport(appliedFilters, detailLevel),
  });

  const { data, isLoading: groupsLoading, isError: groupsError, isPlaceholderData, isFetching, error, refetch } = useQuery({
    queryKey: ["reports", "inventory", "overview", appliedFilters, page, sortBy, sortDir],
    queryFn: ({ signal }) => {
      const snapshot = navigationSnapshot.current;
      navigationSnapshot.current = null;
      return snapshot
        ? reportService.getInventoryOverview(appliedFilters, page, PAGE_SIZE, sortBy, sortDir, signal, snapshot)
        : reportService.getInventoryOverview(appliedFilters, page, PAGE_SIZE, sortBy, sortDir, signal);
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery && hashKey([previousQuery.queryKey[3]]) === hashKey([appliedFilters]) ? previous : undefined,
  });
  const summary = data?.summary;
  const groupsPage = data?.groups;
  const summaryLoading = groupsLoading;

  const applyFilters = (filters: InventoryReportFilters) => {
    navigationSnapshot.current = null;
    if (page === 0 && hashKey([appliedFilters]) === hashKey([filters])) {
      void refetch();
      return;
    }
    setAppliedFilters(filters);
    setPage(0);
  };

  const clearFilters = () => {
    applyFilters({});
  };

  const onSort = (column: SortBy) => {
    navigationSnapshot.current = null;
    if (sortBy === column) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(0);
  };

  const goToPage = (nextPage: number) => {
    navigationSnapshot.current = data?.snapshot ?? null;
    setPage(nextPage);
  };

  const groups: InventoryReportGroupRow[] = groupsPage?.content ?? [];
  const from = (groupsPage?.totalElements ?? 0) === 0
    ? 0
    : groupsPage!.page * groupsPage!.size + 1;
  const to = groupsPage
    ? Math.min(groupsPage.page * groupsPage.size + groupsPage.content.length, groupsPage.totalElements)
    : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <SummaryCard label="Total Products" value={summaryLoading ? "…" : formatQuantity(summary?.totalProducts ?? 0)} />
        <SummaryCard label="Available Stock" value={summaryLoading ? "…" : formatQuantity(summary?.availableStock ?? 0)} tone="bg-green-50" />
        <SummaryCard label="Sold Stock" value={summaryLoading ? "…" : formatQuantity(summary?.soldStock ?? 0)} />
        <SummaryCard label="Low Stock" value={summaryLoading ? "…" : formatQuantity(summary?.lowStockCount ?? 0)} tone="bg-amber-50" />
        <SummaryCard label="Out of Stock" value={summaryLoading ? "…" : formatQuantity(summary?.outOfStockCount ?? 0)} tone="bg-gray-100" />
      </div>

      <InventoryReportFiltersPanel
        onApply={applyFilters}
        onClear={clearFilters}
        onExport={(detailLevel) => exportMutation.mutate(detailLevel)}
        exporting={exportMutation.isPending}
      />
      {exportMutation.isError && (
        <p role="alert" className="text-sm text-red-700">{apiErrorMessage(exportMutation.error, "Unable to export inventory. Please try again.")}</p>
      )}

      {isFetching && <p role="status" className="text-sm text-gray-600">Updating inventory results…</p>}

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[72rem] text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <SortHeader label="Product Category" column="category" sortBy={sortBy} sortDir={sortDir} onSort={onSort} />
                <SortHeader label="Manufacturer / Model" column="product" sortBy={sortBy} sortDir={sortDir} onSort={onSort} />
                <th className="px-4 py-3 text-xs text-gray-400 uppercase">Type</th>
                <SortHeader label="Available" column="available" sortBy={sortBy} sortDir={sortDir} onSort={onSort} />
                <SortHeader label="Sold" column="sold" sortBy={sortBy} sortDir={sortDir} onSort={onSort} />
                <th className="px-4 py-3 text-xs text-gray-400 uppercase">Returned</th>
                <th className="px-4 py-3 text-xs text-gray-400 uppercase">Damaged</th>
                <th className="px-4 py-3 text-xs text-gray-400 uppercase">Low Stock Threshold</th>
                <th className="px-4 py-3 text-xs text-gray-400 uppercase">Status</th>
                <th className="px-4 py-3 text-xs text-gray-400 uppercase text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {groupsLoading && (
                <tr><td colSpan={10} className="px-6 py-6 text-center text-gray-400">Loading inventory report...</td></tr>
              )}
              {groupsError && (
                <tr><td colSpan={10} className="px-6 py-6 text-center text-red-700">
                  {apiErrorMessage(error, "Unable to load inventory report.")}{" "}
                  <button type="button" className="underline" onClick={() => void refetch()}>Retry</button>
                </td></tr>
              )}
              {!groupsLoading && !groupsError && groups.length === 0 && (
                <tr><td colSpan={10} className="px-6 py-6 text-center text-gray-400">No inventory records found for the selected filters.</td></tr>
              )}
              {groups.map((group) => (
                <tr key={group.productKey} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-sm">{group.productCategoryName}</td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">
                    {displayValue(group.manufacturer)} {displayValue(group.modelVersion, "")}
                  </td>
                  <td className="px-4 py-3 text-sm">{formatStatus(group.productType)}</td>
                  <td className="px-4 py-3 text-sm">{formatQuantity(group.availableQuantity)}</td>
                  <td className="px-4 py-3 text-sm">{formatQuantity(group.soldQuantity)}</td>
                  <td className="px-4 py-3 text-sm">{formatQuantity(group.returnedQuantity)}</td>
                  <td className="px-4 py-3 text-sm">{formatQuantity(group.damagedQuantity)}</td>
                  <td className="px-4 py-3 text-sm">{formatQuantity(group.lowStockThreshold)}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusClass(group.status)}`}>
                      {formatStatus(group.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedProductKey(group.productKey)}
                      className="text-sm font-medium text-gray-900 hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {groupsPage && groupsPage.totalElements > 0 && (
          <div className="flex justify-between items-center px-4 py-3 border-t border-gray-200 text-xs text-gray-500">
            <span>Showing {from}–{to} of {groupsPage.totalElements} products</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isPlaceholderData || groupsPage.first}
                onClick={() => goToPage(Math.max(0, groupsPage.page - 1))}
                className="px-3 py-1 border border-gray-200 rounded disabled:opacity-40"
              >
                Previous
              </button>
              <span role="status">{isPlaceholderData ? `Loading page ${page + 1}…`
                : `Page ${groupsPage.page + 1} of ${Math.max(groupsPage.totalPages, 1)}`}</span>
              <button
                type="button"
                disabled={isPlaceholderData || groupsPage.last}
                onClick={() => goToPage(groupsPage.page + 1)}
                className="px-3 py-1 border border-gray-200 rounded disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedProductKey && (
        <ProductDetailDrawer
          productKey={selectedProductKey}
          onClose={() => setSelectedProductKey(null)}
        />
      )}
    </div>
  );
}
