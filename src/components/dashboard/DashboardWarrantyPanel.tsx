import { Link } from "react-router-dom";
import type { WarrantySummaryStats } from "../../types/dashboard";

interface DashboardWarrantyPanelProps {
  warranty: WarrantySummaryStats | undefined;
  loading: boolean;
  className?: string;
  organizationName?: string;
}

type Tone = "blue" | "green" | "amber";

const numberFormat = new Intl.NumberFormat("en-IN");

const TONE_CLASSES: Record<Tone, string> = {
  blue: "border-blue-200 bg-blue-50 text-blue-600",
  green: "border-green-200 bg-green-50 text-green-600",
  amber: "border-amber-200 bg-amber-50 text-amber-600",
};

function ShieldIcon({ tone }: { tone: Tone }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path
        d="M10 2.5 3.5 5v4.5c0 4 2.8 6.6 6.5 8 3.7-1.4 6.5-4 6.5-8V5L10 2.5Z"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {tone !== "amber" ? (
        <path d="M7.2 9.8l1.8 1.8 3.8-3.8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M10 6.5V10M10 12.7h.01" strokeWidth="1.5" strokeLinecap="round" />
      )}
    </svg>
  );
}

interface WarrantyRowConfig {
  key: string;
  tone: Tone;
  label: string;
  value: number;
  caption: string;
}

export function DashboardWarrantyPanel({ warranty, loading, className = "", organizationName = "Dhundhoo" }: DashboardWarrantyPanelProps) {
  const rows: WarrantyRowConfig[] = [
    { key: "supplier", tone: "blue", label: "Supplier Warranty", value: warranty?.supplierActive ?? 0, caption: "Covered by supplier" },
    { key: "customer", tone: "green", label: "Customer Warranty", value: warranty?.customerActive ?? 0, caption: "Active customer coverage" },
    { key: "liability", tone: "amber", label: `${organizationName} Liability`, value: warranty?.dhundhooLiability ?? 0, caption: "Customer covered · supplier expired" },
  ];

  return (
    <section className={`flex min-w-0 flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${className}`}>
      <h3 className="text-sm font-semibold text-gray-900">Current Warranty Position</h3>
      <p className="mt-0.5 text-xs text-gray-500">Devices covered today</p>

      <div className="mt-2.5 flex-1 space-y-1.5">
        {loading ? (
          <>
            <WarrantyRowSkeleton />
            <WarrantyRowSkeleton />
            <WarrantyRowSkeleton />
          </>
        ) : (
          rows.map((row) => (
            <div key={row.key} className="flex items-center gap-3 rounded-lg border border-gray-100 p-2">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${TONE_CLASSES[row.tone]}`}
                aria-hidden="true"
              >
                <ShieldIcon tone={row.tone} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">{row.label}</p>
                <p className="text-lg font-semibold text-gray-900">{numberFormat.format(row.value)}</p>
                <p className="break-words text-xs text-gray-500">{row.caption}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <Link to="/reports?tab=warranty" className="mt-2.5 text-sm font-medium text-gray-900 hover:underline">
        Open warranty report →
      </Link>
    </section>
  );
}

function WarrantyRowSkeleton() {
  return (
    <div className="flex animate-pulse items-center gap-3 rounded-lg border border-gray-100 p-2" aria-hidden="true">
      <div className="h-8 w-8 shrink-0 rounded-full bg-gray-100" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="h-3 w-24 rounded bg-gray-100" />
        <div className="h-5 w-12 rounded bg-gray-100" />
        <div className="h-3 w-32 rounded bg-gray-100" />
      </div>
    </div>
  );
}
