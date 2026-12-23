import { Link } from "react-router-dom";
import type { DashboardOverview } from "../../types/dashboard";

interface DashboardActionNeededPanelProps {
  overview: DashboardOverview | undefined;
  loading: boolean;
  className?: string;
}

type Severity = "red" | "amber";

interface ActionRowConfig {
  key: string;
  label: string;
  count: number;
  severity: Severity;
  actions: { label: string; to: string }[];
}

const numberFormat = new Intl.NumberFormat("en-IN");

function RowIcon({ severity, active }: { severity: Severity; active: boolean }) {
  if (!active) {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4" aria-hidden="true">
        <circle cx="10" cy="10" r="3" strokeWidth="1.5" />
      </svg>
    );
  }
  if (severity === "red") {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4" aria-hidden="true">
        <circle cx="10" cy="10" r="7" strokeWidth="1.5" />
        <path d="M10 6.5V11M10 13.5h.01" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M10 3 2.5 16h15L10 3Z" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M10 8v3.5M10 14h.01" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-5 w-5" aria-hidden="true">
      <circle cx="10" cy="10" r="7" strokeWidth="1.5" />
      <path d="M7 10.2l2 2 4-4.4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function buildRows(overview: DashboardOverview): ActionRowConfig[] {
  return [
    {
      key: "failed-imports",
      label: "Failed Excel imports",
      count: overview.failedExcelImports,
      severity: "red",
      actions: [
        { label: "Purchase", to: "/purchase" },
        { label: "Sales", to: "/sales" },
      ],
    },
    {
      key: "pending-warranty",
      label: "Pending warranty start dates",
      count: overview.pendingWarrantyStartDates,
      severity: "amber",
      actions: [{ label: "Update", to: "/reports?tab=warranty" }],
    },
    {
      key: "pending-invoices",
      label: "Pending invoices",
      count: overview.pendingInvoices,
      severity: "amber",
      actions: [
        { label: "Purchase", to: "/purchase" },
        { label: "Sales", to: "/sales" },
      ],
    },
    {
      key: "low-stock",
      label: "Low-stock products",
      count: overview.lowStockProducts,
      severity: "amber",
      actions: [{ label: "Review", to: "/inventory?status=LOW_STOCK" }],
    },
    {
      key: "out-of-stock",
      label: "Out-of-stock products",
      count: overview.outOfStockProducts,
      severity: "red",
      actions: [{ label: "Restock", to: "/inventory?status=OUT_OF_STOCK" }],
    },
  ];
}

export function DashboardActionNeededPanel({ overview, loading, className = "" }: DashboardActionNeededPanelProps) {
  const total = overview?.actionNeededTotal ?? 0;
  const allClear = !loading && !!overview && total === 0;

  return (
    <section className={`min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Action Needed</h3>
          <p className="mt-0.5 text-xs text-gray-500">Automatically detected by the system</p>
        </div>
        {!loading && overview && (
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              total > 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {numberFormat.format(total)}
          </span>
        )}
      </div>

      <div className="mt-2.5">
        {loading ? (
          <div className="space-y-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <ActionRowSkeleton key={i} />
            ))}
          </div>
        ) : allClear ? (
          <div className="flex items-center gap-3 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-4 text-sm font-medium text-emerald-700">
            <CheckCircleIcon />
            All caught up
          </div>
        ) : overview ? (
          <div className="divide-y divide-gray-100">
            {buildRows(overview).map((row) => {
              const active = row.count > 0;
              const toneClasses = active
                ? row.severity === "red"
                  ? "border-red-100 bg-red-50 text-red-600"
                  : "border-amber-100 bg-amber-50 text-amber-600"
                : "border-gray-100 bg-gray-50 text-gray-400";
              return (
                <div key={row.key} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${toneClasses}`}
                      aria-hidden="true"
                    >
                      <RowIcon severity={row.severity} active={active} />
                    </span>
                    <p className={`break-words text-sm ${active ? "font-medium text-gray-900" : "text-gray-400"}`}>
                      {numberFormat.format(row.count)} {row.label}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {row.actions.map((action) => (
                      <Link
                        key={action.to}
                        to={action.to}
                        className="min-h-[40px] text-sm font-medium text-blue-700 hover:underline flex items-center"
                      >
                        {action.label}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ActionRowSkeleton() {
  return (
    <div className="flex animate-pulse items-center gap-3 py-2">
      <div className="h-7 w-7 shrink-0 rounded-full bg-gray-100" />
      <div className="h-4 w-48 rounded bg-gray-100" />
    </div>
  );
}