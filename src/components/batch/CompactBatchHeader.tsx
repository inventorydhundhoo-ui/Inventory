import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { statusClass, formatStatus } from "../../lib/formatters";

interface MetaItem {
  label: string;
  value: ReactNode;
}

interface CompactBatchHeaderProps {
  backTo: string;
  backLabel: string;
  batchTypeLabel: string;
  batchNumber: string;
  invoiceStatus?: string | null;
  actions?: ReactNode;
  metaItems: MetaItem[];
}

/** Compact 2-row header shared by Purchase, Sales, and Partner batch-detail pages. */
export function CompactBatchHeader({
  backTo,
  backLabel,
  batchTypeLabel,
  batchNumber,
  invoiceStatus,
  actions,
  metaItems,
}: CompactBatchHeaderProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm px-4 py-3 space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Link to={backTo} className="text-sm font-medium text-gray-600 hover:text-gray-900 hover:underline shrink-0">
            ← {backLabel}
          </Link>
          <span className="text-sm font-semibold text-gray-900 break-words">
            {batchTypeLabel.toUpperCase()} · {batchNumber}
          </span>
          {invoiceStatus && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusClass(invoiceStatus)}`}>
              {formatStatus(invoiceStatus)}
            </span>
          )}
        </div>
        {actions && <div className="flex items-center gap-2 sm:shrink-0">{actions}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600">
        {metaItems.map((item, i) => (
          <span key={item.label} className="flex items-center gap-1">
            {i > 0 && <span className="text-gray-300">|</span>}
            <span className="text-gray-400">{item.label}:</span>
            <span className="font-medium text-gray-800">{item.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}