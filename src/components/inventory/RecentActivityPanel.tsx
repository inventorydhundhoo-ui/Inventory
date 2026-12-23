import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { displayValue, formatDate, formatQuantity } from "../../lib/formatters";
import { inventoryTransactionService } from "../../services/inventoryTransactionService";
import type { ActivityFilterType, RecentActivityEntry } from "../../types/inventoryTransaction";

const ACTIVITY_FILTERS: { value: ActivityFilterType; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PURCHASE", label: "Purchases" },
  { value: "SALES", label: "Sales" },
  { value: "RETURNS", label: "Returns" },
  { value: "ADJUSTMENTS", label: "Adjustments" },
];

function ActivityRow({ activity }: { activity: RecentActivityEntry }) {
  const reference = activity.currentBatchNumber ?? activity.batchId;
  const adjustment = activity.activityType.startsWith("ADJUSTMENT_");
  const product = [activity.manufacturer, activity.modelVersion].filter(Boolean).join(" ")
    || activity.productCategoryName
    || "Inventory item";

  return <Link to={activity.navigationPath} className="block rounded-lg border border-gray-200 p-3 transition hover:border-gray-400 hover:bg-gray-50">
    {adjustment ? <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold text-gray-900">{product}{activity.additionalProductCount > 0 ? ` +${activity.additionalProductCount} more` : ""}</span>
        <span className={`shrink-0 text-xs font-semibold ${activity.activityType === "ADJUSTMENT_IN" ? "text-green-700" : "text-red-700"}`}>
          {activity.activityType === "ADJUSTMENT_IN" ? "Increase" : "Decrease"} {formatQuantity(activity.quantity)}
        </span>
      </div>
      <div className="mt-1 text-xs text-gray-500">{displayValue(activity.reason, "No reason")} · {formatDate(activity.date)}</div>
      {activity.remark && <div className="mt-1 truncate text-xs text-gray-400">{activity.remark}</div>}
    </> : <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold text-gray-900">{reference}</span>
        <span className="shrink-0 text-sm font-semibold text-gray-900">{formatQuantity(activity.quantity)}</span>
      </div>
      <div className="mt-1 text-xs text-gray-500">
        {activity.documentType === "DEBIT_NOTE" && `Purchase Return · Debit Note ${displayValue(activity.documentNumber, "Pending")}`}
        {activity.documentType === "CREDIT_NOTE" && `Sales Return · Credit Note ${displayValue(activity.documentNumber, "Pending")}`}
        {activity.documentType === "INVOICE" && `Invoice ${displayValue(activity.documentNumber, reference)}`}
      </div>
      <div className="mt-1 flex items-center justify-between gap-3 text-xs text-gray-500">
        <span className="truncate">{displayValue(activity.tradingPartnerName)}</span><span className="shrink-0">{formatDate(activity.date)}</span>
      </div>
    </>}
  </Link>;
}

interface RecentActivityPanelProps {
  title?: string;
  pageSize?: number;
  sticky?: boolean;
  className?: string;
  /** Drops the tall fixed min-height used on the Inventory sidebar, for placements
   *  (like the Dashboard grid) that should size to content instead. */
  compact?: boolean;
}

/**
 * Shared "Recent Activity" panel — last 7 days, All/Purchases/Sales/Returns/Adjustments
 * filters, bounded server-side pagination. Extracted from Inventory.tsx unchanged so
 * Inventory and Dashboard share one implementation instead of two copies.
 */
export function RecentActivityPanel({
  title = "Activity",
  pageSize = 6,
  sticky = false,
  className = "",
  compact = false,
}: RecentActivityPanelProps) {
  const [filter, setFilter] = useState<ActivityFilterType>("ALL");
  const [page, setPage] = useState(0);

  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["inventory-recent-activity", 7, filter, page, pageSize],
    queryFn: () => inventoryTransactionService.getRecentActivity(7, filter, page, pageSize),
    placeholderData: keepPreviousData, // keeps current cards on screen during background refresh/pagination
  });

  const cards = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  // Clamp locally too: if a revert/delete shrinks totalPages below the current
  // page, drop back to the last valid page rather than showing an empty page.
  // Runs as an effect (not during render) to avoid mutating state mid-render.
  useEffect(() => {
    if (data && totalPages > 0 && page > totalPages - 1) {
      setPage(totalPages - 1);
    }
  }, [data, totalPages, page]);

  const isInitialLoading = isLoading; // distinct from background refetch (isFetching without isLoading)
  const isBackgroundRefreshing = isFetching && !isLoading;

  function selectFilter(next: ActivityFilterType) {
    setFilter(next);
    setPage(0); // reset to page 0 whenever the filter changes
  }

  return <aside className={`panel flex h-full flex-col ${sticky ? "xl:sticky xl:top-4" : ""} ${className}`}>
    <div className="border-b border-gray-200 px-5 py-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">{title}</h2>
        {isBackgroundRefreshing && <span className="text-xs text-gray-400">Refreshing…</span>}
      </div>
      <p className="mt-1 text-xs text-gray-500">Last 7 days · newest first</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ACTIVITY_FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => selectFilter(option.value)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              filter === option.value ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
      <div className={`flex flex-1 flex-col p-4 ${compact ? "" : "min-h-[420px]"}`}>
        <div className="space-y-2">
          {isInitialLoading && <div className="py-10 text-center text-sm text-gray-500">Loading activity...</div>}
          {isError && <div className="py-6 text-center text-sm text-red-700">Unable to load recent activity.</div>}
          {!isInitialLoading && !isError && cards.length === 0 && (
            <div className="py-10 text-center text-sm text-gray-500">
              No {filter === "ALL" ? "" : ACTIVITY_FILTERS.find((f) => f.value === filter)?.label.toLowerCase() + " "}
              activity in the last 7 days.
            </div>
          )}
          {!isInitialLoading && !isError && cards.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}
        </div>
        {!isInitialLoading && !isError && totalPages > 1 && (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded px-2 py-1 font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <span>Page {page + 1} of {totalPages}</span>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="rounded px-2 py-1 font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
  </aside>;
}