import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { DashboardMovementPanel } from "../components/dashboard/DashboardMovementPanel";
import { DashboardTaskBar } from "../components/dashboard/DashboardTaskBar";
import { DashboardStockCards } from "../components/dashboard/DashboardStockCards";
import { DashboardWarrantyPanel } from "../components/dashboard/DashboardWarrantyPanel";
import { DashboardActionNeededPanel } from "../components/dashboard/DashboardActionNeededPanel";
import { DashboardNewTransactionMenu } from "../components/dashboard/DashboardNewTransactionMenu";
import { RecentActivityPanel } from "../components/inventory/RecentActivityPanel";
import { dashboardService } from "../services/dashboardService";
import { useOptionalAuth } from "../context/AuthContext";

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

function updatedLabel(dataUpdatedAt: number): string {
  if (!dataUpdatedAt) return "";
  const isRecent = Date.now() - dataUpdatedAt < 60_000;
  return isRecent ? "Updated just now" : `Updated ${timeFormat.format(new Date(dataUpdatedAt))}`;
}

function RefreshIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      className={`h-4 w-4 ${spinning ? "animate-spin" : ""}`}
      aria-hidden="true"
    >
      <path
        d="M16 10a6 6 0 1 1-1.76-4.24M16 3v4h-4"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { user } = useOptionalAuth() ?? { user: null };
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Single overview query; the Movement and Task widgets below are fully
  // self-contained and manage their own queries independently.
  const overviewQuery = useQuery({
    queryKey: ["dashboard", "overview"],
    queryFn: dashboardService.getOverview,
  });

  const overview = overviewQuery.data;
  const isInitialLoading = overviewQuery.isLoading;
  const showFullError = overviewQuery.isError && !overview;
  const showBackgroundWarning = overviewQuery.isError && !!overview;

  async function handleRefresh() {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        overviewQuery.refetch(),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "movement"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "tasks"] }),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">Dashboard</h2>
            <p className="mt-1 text-sm text-gray-500">Inventory status, warranty coverage and daily work.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-gray-500">{updatedLabel(overviewQuery.dataUpdatedAt)}</span>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh dashboard data"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshIcon spinning={isRefreshing} />
            </button>
            <DashboardNewTransactionMenu />
          </div>
        </div>

        {showFullError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="font-medium">Unable to load dashboard data.</div>
            <button type="button" onClick={() => overviewQuery.refetch()} className="mt-2 underline">
              Retry
            </button>
          </div>
        ) : (
          <>
            {showBackgroundWarning && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-700">
                Could not refresh dashboard data. Showing last loaded data.
              </div>
            )}

            <DashboardStockCards overview={overview} loading={isInitialLoading} />

            {/* Mobile/tablet: DOM order gives the required stack (Action Needed → Task Bar →
                Recent Activity → Warranty → Movement). Desktop (xl+): one coordinated 12-col
                grid, deterministically placed with explicit col/row start+span classes. */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <DashboardActionNeededPanel
                overview={overview}
                loading={isInitialLoading}
                className="xl:col-start-1 xl:col-span-6 xl:row-start-1"
              />
              <DashboardTaskBar
                compact
                className="xl:col-start-7 xl:col-span-3 xl:row-start-1"
              />
              <RecentActivityPanel
                title="Recent Activity"
                pageSize={6}
                compact
                className="xl:col-start-10 xl:col-span-3 xl:row-start-1 xl:row-span-2"
              />
              <DashboardWarrantyPanel
                warranty={overview?.warrantySummary}
                loading={isInitialLoading}
                organizationName={user?.organizationName}
                className="xl:col-start-1 xl:col-span-3 xl:row-start-2"
              />
              <DashboardMovementPanel className="xl:col-start-4 xl:col-span-6 xl:row-start-2" />
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
