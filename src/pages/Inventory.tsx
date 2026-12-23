import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { displayValue, formatQuantity } from "../lib/formatters";
import { inventoryService } from "../services/inventoryService";
import { productCategoryService } from "../services/productCategoryService";
import { RecentActivityPanel } from "../components/inventory/RecentActivityPanel";
import type { GroupedInventoryItem } from "../types/inventoryItem";

function stockStatus(group: GroupedInventoryItem) {
  if (group.availableCount === 0) return "OUT OF STOCK";
  if (group.availableCount < group.lowStockThreshold) return "LOW STOCK";
  return "IN STOCK";
}

/** Converts the backend's canonical underscore status ("LOW_STOCK") into the
 * space-separated display form ("LOW STOCK") used by statusClasses/badges. */
function displayStatus(status: string) {
  return status.replace(/_/g, " ");
}

function statusClasses(status: string) {
  if (status === "IN STOCK") return "bg-green-50 text-green-700";
  if (status === "LOW STOCK") return "bg-amber-50 text-amber-700";
  return "bg-red-50 text-red-700";
}

function ErrorState({ message }: { message: string }) {
  return <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center text-sm text-red-700">{message}</div>;
}



function CategoryModelDropdown({ categoryId }: { categoryId: string }) {
  const navigate = useNavigate();
  const modelsQuery = useQuery({ queryKey: ["inventory-models", categoryId], queryFn: () => inventoryService.getGrouped(categoryId) });
  return <div className="border-t border-gray-100 bg-gray-50/60 px-3 py-3 sm:px-5">
    {modelsQuery.isLoading && <div className="py-4 text-center text-xs text-gray-500">Loading models...</div>}
    {modelsQuery.isError && <div className="py-4 text-center text-xs text-red-700">Unable to load models for this category.</div>}
    {!modelsQuery.isLoading && !modelsQuery.isError && (modelsQuery.data?.length ?? 0) === 0 && <div className="py-4 text-center text-xs text-gray-400">No models found for this category.</div>}
    {!modelsQuery.isLoading && !modelsQuery.isError && (modelsQuery.data?.length ?? 0) > 0 && <>
      {/* Mobile: compact stacked rows — same navigation target, no forced horizontal scroll */}
      <div className="max-h-[13.5rem] divide-y divide-gray-100 overflow-y-auto sm:hidden">
        {modelsQuery.data!.map((group) => {
          const status = stockStatus(group); const query = new URLSearchParams({ manufacturer: group.manufacturer ?? "", model: group.modelVersion ?? "" });
          return <Link key={`${group.manufacturer}-${group.modelVersion}`} to={`/inventory/categories/${encodeURIComponent(categoryId)}/model?${query}`} className="flex items-center justify-between gap-3 py-2.5 active:bg-gray-100">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-gray-900">{displayValue(group.modelVersion)}</div>
              <div className="truncate text-xs text-gray-500">{displayValue(group.manufacturer)}</div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-sm font-semibold text-gray-900">{formatQuantity(group.availableCount)}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClasses(status)}`}>{status}</span>
            </div>
          </Link>;
        })}
      </div>

      {/* Tablet/desktop: original table, unchanged */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead><tr className="text-xs uppercase tracking-wide text-gray-400"><th className="px-3 py-2 font-medium">Model</th><th className="px-3 py-2 font-medium">Manufacturer</th><th className="px-3 py-2 text-right font-medium">Available</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2"><span className="sr-only">Open</span></th></tr></thead>
        </table>
        <div className="max-h-[13.5rem] overflow-y-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <tbody className="divide-y divide-gray-100">{modelsQuery.data!.map((group) => {
              const status = stockStatus(group);
              const query = new URLSearchParams({
                manufacturer: group.manufacturer ?? "",
                model: group.modelVersion ?? "",
              });

              const navigationPath = `/inventory/categories/${encodeURIComponent(categoryId)}/model?${query}`;

              const openModel = () => {
                navigate(navigationPath);
              };

              return <tr
                key={`${group.manufacturer}-${group.modelVersion}`}
                role="link"
                tabIndex={0}
                aria-label={`View available stock for ${group.manufacturer ?? ""} ${group.modelVersion ?? ""}`.trim()}
                onClick={openModel}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openModel();
                  }
                }}
                className="cursor-pointer transition-colors hover:bg-gray-100 focus:outline-none focus-visible:bg-gray-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-400"
              >
                <td className="w-1/4 px-3 py-2.5 font-semibold text-gray-900">
                  {displayValue(group.modelVersion)}
                </td>

                <td className="w-1/4 px-3 py-2.5 text-gray-600">
                  {displayValue(group.manufacturer)}
                </td>

                <td className="w-1/4 px-3 py-2.5 text-right font-semibold text-gray-900">
                  {formatQuantity(group.availableCount)}
                </td>

                <td className="w-1/4 px-3 py-2.5">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses(status)}`}>
                    {status}
                  </span>
                </td>

                <td className="px-3 py-2.5 text-right">
                  <span aria-hidden="true" className="text-gray-500">→</span>
                </td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </div>
    </>}
  </div>;
}

function CategoryOverview() {
  const { data: categories = [], isLoading, isError } = useQuery({ queryKey: ["inventory-category-summary"], queryFn: inventoryService.getCategorySummary });
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const toggleCategory = (categoryId: string) => setExpandedCategoryId((current) => (current === categoryId ? null : categoryId));
  return <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
    <section className="panel flex flex-col">
      <div className="border-b border-gray-200 px-5 py-4"><h2 className="page-title">Inventory</h2><p className="page-description">Current available stock by product category.</p></div>
      {isLoading && <div className="loading-state p-5">Loading categories...</div>}
      {isError && <div className="p-5"><ErrorState message="Unable to load inventory categories." /></div>}
      {!isLoading && !isError && categories.length === 0 && <div className="empty-state p-5">No categories found.</div>}
      {!isLoading && !isError && categories.length > 0 && <div className="divide-y divide-gray-100">{categories.map((category) => {
        const outOfStock = category.availableQuantity === 0;
        const isExpanded = expandedCategoryId === category.categoryId;
        return <div key={category.categoryId}>
          <button type="button" onClick={() => toggleCategory(category.categoryId)} className="flex w-full items-center justify-between gap-4 px-3 py-4 text-left transition hover:bg-gray-50 sm:px-5">
            <div className="min-w-0">
              <div className="truncate font-semibold text-gray-900">{category.categoryName}</div>
              {outOfStock && <div className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-red-700">Out of Stock</div>}
            </div>
            <div className="flex shrink-0 items-center gap-4">
              <span className="text-xl font-bold text-gray-900">{formatQuantity(category.availableQuantity)}</span>
              <span className="text-gray-300 transition hover:text-gray-900">{isExpanded ? "↓" : "→"}</span>
            </div>
          </button>
          {isExpanded && <CategoryModelDropdown categoryId={category.categoryId} />}
        </div>;
      })}</div>}
    </section><RecentActivityPanel title="Activity" pageSize={6} sticky />
  </div>;
}

const DASHBOARD_STATUS_FILTERS = ["LOW_STOCK", "OUT_OF_STOCK"] as const;
type DashboardStatusFilter = (typeof DASHBOARD_STATUS_FILTERS)[number];

/** URL is the source of truth: derives the canonical filter (or "INVALID"/null)
 * directly from the raw query value on every render — no effect, no local copy. */
function normalizeDashboardStatus(raw: string | null): DashboardStatusFilter | "INVALID" | null {
  if (!raw) return null;
  const upper = raw.toUpperCase();
  return (DASHBOARD_STATUS_FILTERS as readonly string[]).includes(upper)
    ? (upper as DashboardStatusFilter)
    : "INVALID";
}

const DASHBOARD_STATUS_COPY: Record<DashboardStatusFilter, { heading: string; description: string; empty: string; loading: string; errorMessage: string }> = {
  LOW_STOCK: {
    heading: "Low Stock Products",
    description: "Products currently below their configured stock threshold.",
    empty: "No low-stock products found.",
    loading: "Loading low-stock products...",
    errorMessage: "Unable to load low-stock products.",
  },
  OUT_OF_STOCK: {
    heading: "Out of Stock Products",
    description: "Products with no available stock.",
    empty: "No out-of-stock products found.",
    loading: "Loading out-of-stock products...",
    errorMessage: "Unable to load out-of-stock products.",
  },
};

function InvalidStockFilterState() {
  return (
    <div className="panel empty-state p-8 text-center">
      <p className="text-sm text-gray-600">That inventory filter isn't recognized.</p>
      <Link to="/inventory" className="mt-3 inline-block text-sm font-medium text-gray-900 hover:underline">
        View full inventory
      </Link>
    </div>
  );
}

function DashboardFilteredStock({ status }: { status: DashboardStatusFilter }) {
  const copy = DASHBOARD_STATUS_COPY[status];
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["inventory-grouped", "dashboard-status", status],
    queryFn: () => inventoryService.getGrouped(undefined, status),
    placeholderData: keepPreviousData, // keeps current results on screen during background refresh
  });

  const groups = data ?? [];
  const isInitialLoading = isLoading; // distinct from background refetch (isFetching without isLoading)
  const isBackgroundRefreshing = isFetching && !isLoading;

  return (
    <section className="panel flex flex-col">
      <div className="border-b border-gray-200 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="page-title">{copy.heading}</h2>
            <p className="page-description">{copy.description}</p>
          </div>
          {isBackgroundRefreshing && <span className="text-xs text-gray-400">Refreshing…</span>}
        </div>
        <Link to="/inventory" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline">
          ← Clear filter
        </Link>
      </div>

      {isInitialLoading && <div className="loading-state p-5">{copy.loading}</div>}

      {isError && (
        <div className="p-5">
          <ErrorState message={copy.errorMessage} />
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {!isInitialLoading && !isError && groups.length === 0 && <div className="empty-state p-5">{copy.empty}</div>}

      {!isInitialLoading && !isError && groups.length > 0 && (
        <>
          {/* Mobile: stacked cards — no forced wide table, fields wrap freely. */}
          <div className="divide-y divide-gray-100 sm:hidden">
            {groups.map((group) => {
              const label = displayStatus(group.status);
              return (
                <div key={`${group.productCategoryId}-${group.manufacturer}-${group.modelVersion}`} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-gray-900">{displayValue(group.modelVersion)}</div>
                      <div className="text-xs text-gray-500">
                        {displayValue(group.manufacturer)} · {group.productCategoryName}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClasses(label)}`}>{label}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
                    <span>Available: <span className="font-semibold text-gray-900">{formatQuantity(group.availableCount)}</span></span>
                    <span>Threshold: <span className="font-semibold text-gray-900">{formatQuantity(group.lowStockThreshold)}</span></span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tablet/desktop: compact table, current white/minimal Inventory design. */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[42rem] text-left">
              <thead>
                <tr className="table-header">
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Manufacturer</th>
                  <th className="px-6 py-3">Model</th>
                  <th className="px-6 py-3 text-right">Available</th>
                  <th className="px-6 py-3 text-right">Threshold</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {groups.map((group) => {
                  const label = displayStatus(group.status);
                  return (
                    <tr key={`${group.productCategoryId}-${group.manufacturer}-${group.modelVersion}`}>
                      <td className="px-6 py-4 text-sm text-gray-600">{group.productCategoryName}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{displayValue(group.manufacturer)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-gray-900">{displayValue(group.modelVersion)}</td>
                      <td className="px-6 py-4 text-right text-sm font-semibold text-gray-900">{formatQuantity(group.availableCount)}</td>
                      <td className="px-6 py-4 text-right text-sm text-gray-600">{formatQuantity(group.lowStockThreshold)}</td>
                      <td className="px-6 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses(label)}`}>{label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function Breadcrumbs({ categoryName, productName }: { categoryName?: string; productName?: string }) {
  const { categoryId } = useParams<{ categoryId: string }>();
  return <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-sm">
    <Link to="/inventory" className="text-gray-500 hover:text-gray-900 hover:underline">Inventory</Link>
    {categoryName && <><span className="text-gray-300">›</span><Link to={`/inventory/categories/${encodeURIComponent(categoryId!)}`} className={productName ? "text-gray-500 hover:text-gray-900 hover:underline" : "font-medium text-gray-900"}>{categoryName}</Link></>}
    {productName && <><span className="text-gray-300">›</span><span className="font-medium text-gray-900">{productName}</span></>}
  </nav>;
}

function CategoryModels({ categoryId }: { categoryId: string }) {
  const navigate = useNavigate();
  const categoryQuery = useQuery({ queryKey: ["product-category", categoryId], queryFn: () => productCategoryService.getById(categoryId) });
  const modelsQuery = useQuery({ queryKey: ["inventory-models", categoryId], queryFn: () => inventoryService.getGrouped(categoryId) });
  const category = categoryQuery.data;
  return <>
    <Breadcrumbs categoryName={category?.name} />
    <div className="mb-5"><h2 className="page-title">{category?.name ?? "Category Stock"}</h2><p className="page-description">Available stock by model and manufacturer.</p></div>
    {(categoryQuery.isLoading || modelsQuery.isLoading) && <div className="panel loading-state">Loading models...</div>}
    {(categoryQuery.isError || modelsQuery.isError) && <ErrorState message="Unable to load models for this category." />}
    {!modelsQuery.isLoading && !modelsQuery.isError && (modelsQuery.data?.length ?? 0) === 0 && <div className="panel empty-state">No models found for this category.</div>}
    {!modelsQuery.isLoading && !modelsQuery.isError && (modelsQuery.data?.length ?? 0) > 0 && <div className="table-shell overflow-x-auto"><table className="w-full min-w-[42rem] text-left">
      <thead><tr className="table-header"><th className="px-6 py-3">Model</th><th className="px-6 py-3">Manufacturer</th><th className="px-6 py-3 text-right">Available</th><th className="px-6 py-3">Status</th><th className="px-6 py-3 text-right"><span className="sr-only">Open</span></th></tr></thead>
      <tbody className="divide-y divide-gray-100">{modelsQuery.data!.map((group) => {
        const status = stockStatus(group);
        const query = new URLSearchParams({
          manufacturer: group.manufacturer ?? "",
          model: group.modelVersion ?? "",
        });

        const navigationPath = `/inventory/categories/${encodeURIComponent(categoryId)}/model?${query}`;

        const openModel = () => {
          navigate(navigationPath);
        };

        return <tr
          key={`${group.manufacturer}-${group.modelVersion}`}
          role="link"
          tabIndex={0}
          aria-label={`View available stock for ${group.manufacturer ?? ""} ${group.modelVersion ?? ""}`.trim()}
          onClick={openModel}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openModel();
            }
          }}
          className="cursor-pointer transition-colors hover:bg-gray-50 focus:outline-none focus-visible:bg-gray-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-400"
        >
          <td className="px-6 py-4 text-sm font-semibold text-gray-900">
            {displayValue(group.modelVersion)}
          </td>

          <td className="px-6 py-4 text-sm text-gray-600">
            {displayValue(group.manufacturer)}
          </td>

          <td className="px-6 py-4 text-right text-sm font-semibold text-gray-900">
            {formatQuantity(group.availableCount)}
          </td>

          <td className="px-6 py-4">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses(status)}`}>
              {status}
            </span>
          </td>

          <td className="px-6 py-4 text-right">
            <span aria-hidden="true" className="text-sm font-medium text-gray-900">
              View stock →
            </span>
          </td>
        </tr>;
      })}</tbody>
    </table></div>}
  </>;
}

function AvailableStock({ categoryId }: { categoryId: string }) {
  const [searchParams] = useSearchParams(); const manufacturer = searchParams.get("manufacturer") ?? ""; const model = searchParams.get("model") ?? "";
  const categoryQuery = useQuery({ queryKey: ["product-category", categoryId], queryFn: () => productCategoryService.getById(categoryId) });
  const modelsQuery = useQuery({ queryKey: ["inventory-models", categoryId], queryFn: () => inventoryService.getGrouped(categoryId) });
  const group = modelsQuery.data?.find((item) => item.manufacturer?.toLocaleLowerCase() === manufacturer.toLocaleLowerCase() && item.modelVersion?.toLocaleLowerCase() === model.toLocaleLowerCase());
  const devicesQuery = useQuery({ queryKey: ["inventory-available-devices", categoryId, manufacturer, model], queryFn: () => inventoryService.getDevicesForGroup(categoryId, manufacturer, model, "AVAILABLE"), enabled: Boolean(group?.imeiRequired && manufacturer && model) });
  const productName = [manufacturer, model].filter(Boolean).join(" "); const loading = categoryQuery.isLoading || modelsQuery.isLoading || Boolean(group?.imeiRequired && devicesQuery.isLoading); const error = categoryQuery.isError || modelsQuery.isError || devicesQuery.isError;
  return <>
    <Breadcrumbs categoryName={categoryQuery.data?.name} productName={productName || "Available Stock"} />
    <div className="mb-5"><h2 className="page-title">{productName || "Available Stock"}</h2><p className="page-description">Current available inventory only.</p></div>
    {loading && <div className="panel loading-state">Loading available stock...</div>}{error && <ErrorState message="Unable to load available stock for this model." />}
    {!loading && !error && !group && <div className="panel empty-state">No available devices for this model.</div>}
    {!loading && !error && group && !group.imeiRequired && <div className="panel max-w-2xl p-6"><div className="grid gap-5 sm:grid-cols-2">
      <div><div className="data-label">Manufacturer</div><div className="data-value">{displayValue(group.manufacturer)}</div></div><div><div className="data-label">Model</div><div className="data-value">{displayValue(group.modelVersion)}</div></div>
      <div><div className="data-label">Available Quantity</div><div className="mt-1 text-3xl font-bold text-gray-900">{formatQuantity(group.availableCount)}</div></div><div><div className="data-label">Status</div><div className="mt-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses(stockStatus(group))}`}>{stockStatus(group)}</span></div></div>
    </div></div>}
    {!loading && !error && group?.imeiRequired && (devicesQuery.data?.length ?? 0) === 0 && <div className="panel empty-state">No available devices for this model.</div>}
    {!loading && !error && group?.imeiRequired && (devicesQuery.data?.length ?? 0) > 0 && <div className="table-shell overflow-x-auto"><table className="w-full min-w-[42rem] text-left">
      <thead><tr className="table-header"><th className="px-6 py-3">IMEI / Serial Number</th><th className="px-6 py-3">Model</th><th className="px-6 py-3">Manufacturer</th><th className="px-6 py-3">Current Status</th></tr></thead>
      <tbody className="divide-y divide-gray-100">
        {devicesQuery.data!.map((device) => (
          <tr key={device.id} className="hover:bg-gray-50">
            <td className="px-6 py-4 text-sm font-semibold">
              <Link
                to={`/devices/${encodeURIComponent(device.id)}`}
                className="text-gray-900 hover:underline focus:outline-none focus-visible:underline"
              >
                {displayValue(device.imeiOrSerialNumber)}
              </Link>
            </td>

            <td className="px-6 py-4 text-sm text-gray-600">
              {displayValue(device.modelVersion)}
            </td>

            <td className="px-6 py-4 text-sm text-gray-600">
              {displayValue(device.manufacturer)}
            </td>

            <td className="px-6 py-4">
              <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                AVAILABLE
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table></div>}
  </>;
}

export default function Inventory() {
  const { categoryId } = useParams<{ categoryId: string }>(); const location = useLocation(); const modelView = location.pathname.endsWith("/model");
  const [searchParams] = useSearchParams();
  // Derived directly from the URL on every render (no effect, no local copy) so
  // Back/Forward and direct URL entry both work and the URL stays the source of truth.
  const dashboardStatus = categoryId ? null : normalizeDashboardStatus(searchParams.get("status"));

  let content;
  if (categoryId) {
    content = modelView ? <AvailableStock categoryId={categoryId} /> : <CategoryModels categoryId={categoryId} />;
  } else if (dashboardStatus === "LOW_STOCK" || dashboardStatus === "OUT_OF_STOCK") {
    content = <DashboardFilteredStock status={dashboardStatus} />;
  } else if (dashboardStatus === "INVALID") {
    content = <InvalidStockFilterState />;
  } else {
    content = <CategoryOverview />;
  }

  return <AppLayout title="Inventory">{content}</AppLayout>;
}
