// Shared presentation for Purchase (supplier warranty) and Sales (customer warranty)
// batch-list badges. This component only renders label/color/progress from the counts
// it's given — it does not know which warranty type it represents or where clicking
// should navigate. Callers own the business logic (which status field to pass in,
// which route to open on click), so supplier and customer warranty logic is never mixed.
export type WarrantyBatchStatus = "PENDING" | "PARTIAL" | "COMPLETED" | "NOT_APPLICABLE";

interface WarrantyStatusBadgeProps {
  status: WarrantyBatchStatus | undefined;
  updatedCount: number | undefined;
  totalCount: number | undefined;
  // Additive/optional: how many eligible devices already have a warranty duration
  // configured. Sales does not yet expose this, so it must stay optional and default
  // to 0 — existing Sales usage keeps compiling and rendering unchanged.
  durationConfiguredCount?: number;
  onClick: () => void;
  ariaLabel?: string;
}

export function WarrantyStatusBadge({
  status,
  updatedCount,
  totalCount,
  durationConfiguredCount,
  onClick,
  ariaLabel,
}: WarrantyStatusBadgeProps) {
  const total = totalCount;
  const completed = updatedCount ?? 0;
  const durationConfigured = durationConfiguredCount ?? 0;

  let label: string;
  let progress: string;
  let className: string;

  if (total === undefined || status === undefined) {
    label = "Warranty Unavailable";
    progress = "";
    className = "bg-slate-100 text-slate-600 hover:bg-slate-200";
  } else if (total === 0 || status === "NOT_APPLICABLE") {
    label = "Not Applicable";
    progress = "0 / 0";
    className = "bg-slate-100 text-slate-600 hover:bg-slate-200";
  } else if (completed >= total) {
    label = "Warranty Complete";
    progress = `${total} / ${total}`;
    className = "bg-green-50 text-green-700 hover:bg-green-100";
  } else if (completed > 0) {
    label = "Partially Complete";
    progress = `${completed} / ${total}`;
    className = "bg-orange-50 text-orange-700 hover:bg-orange-100";
  } else if (durationConfigured >= total) {
    label = "Start Date Pending";
    progress = `${durationConfigured} / ${total}`;
    className = "bg-blue-50 text-blue-700 hover:bg-blue-100";
  } else if (durationConfigured > 0) {
    label = "Warranty Duration Partial";
    progress = `${durationConfigured} / ${total}`;
    className = "bg-amber-50 text-amber-700 hover:bg-amber-100";
  } else {
    label = "Warranty Pending";
    progress = `0 / ${total}`;
    className = "bg-amber-50 text-amber-700 hover:bg-amber-100";
  }

  const text = progress ? `${label} · ${progress}` : label;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? text}
      className={`px-2 py-1 rounded-full text-xs font-semibold ${className}`}
    >
      {text}
    </button>
  );
}