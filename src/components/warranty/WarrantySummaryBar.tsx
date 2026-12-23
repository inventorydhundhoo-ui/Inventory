import type { ImportReport } from "../../types/purchaseBatch";
import type { WarrantyCompletionStatus } from "../../types/batchDetail";
import type { WarrantyType } from "../../types/warranty";
import { CollapsibleSection } from "../common/CollapsibleSection";
import { UploadsHistoryTable, type UploadsHistoryState } from "../batch/UploadsHistoryTable";
import { WarrantyStartDateEditor } from "./WarrantyStartDateEditor";

interface WarrantySummaryBarProps {
  title: string;
  status: WarrantyCompletionStatus;
  warrantyType: WarrantyType;
  invoiceNumber: string | null;
  partnerName: string | null;
  warrantyReports: ImportReport[];
  historyState?: UploadsHistoryState;
  currentBatchNumber: string;
  onEditWarrantyOnline: () => void;
  onSaveStartDate: (startDate: string, remark?: string) => Promise<unknown>;
}

interface WarrantyDisplay {
  label: string;
  primary: string;
  secondary?: string;
  percent: number;
}

// Pure: derives a count-aware label from the three canonical counts (eligible,
// durationConfigured, completed). Duration progress must never be presented as
// "Warranty Complete" — that label is reserved for completedCount === eligibleCount.
function deriveWarrantyDisplay(status: WarrantyCompletionStatus): WarrantyDisplay {
  const { eligibleCount, durationConfiguredCount, completedCount } = status;

  if (eligibleCount === 0) {
    return { label: "Not Applicable", primary: "0/0", percent: 0 };
  }
  if (completedCount === eligibleCount) {
    return { label: "Warranty Complete", primary: `${completedCount}/${eligibleCount}`, percent: 100 };
  }
  if (completedCount > 0) {
    return {
      label: "Partially Complete",
      primary: `Duration ${durationConfiguredCount}/${eligibleCount}`,
      secondary: `Complete ${completedCount}/${eligibleCount}`,
      percent: Math.round((completedCount / eligibleCount) * 100),
    };
  }
  if (durationConfiguredCount === eligibleCount) {
    return {
      label: "Start Date Pending",
      primary: `Duration ${durationConfiguredCount}/${eligibleCount}`,
      secondary: `Complete 0/${eligibleCount}`,
      percent: 100,
    };
  }
  if (durationConfiguredCount > 0) {
    return {
      label: "Warranty Duration Partial",
      primary: `Duration ${durationConfiguredCount}/${eligibleCount}`,
      secondary: `Complete 0/${eligibleCount}`,
      percent: Math.round((durationConfiguredCount / eligibleCount) * 100),
    };
  }
  return { label: "Warranty Pending", primary: `Duration 0/${eligibleCount}`, percent: 0 };
}

/** Compact one-row warranty summary. Manage (download/upload) and Warranty Uploads history
 *  are both collapsed by default, keeping this section within the 55-85px compact target
 *  until the user intentionally expands one of them. */
export function WarrantySummaryBar({
  title,
  status,
  warrantyType,
  invoiceNumber,
  partnerName,
  warrantyReports,
  historyState,
  currentBatchNumber,
  onEditWarrantyOnline,
  onSaveStartDate,
}: WarrantySummaryBarProps) {
  const display = deriveWarrantyDisplay(status);

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm px-4 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-sm font-semibold text-gray-900">{title}</span>
        <span className="text-xs text-gray-600">
          {display.label}
          {status.eligibleCount > 0 && ` · ${display.primary}`}
          {display.secondary && ` · ${display.secondary}`}
        </span>
        {status.eligibleCount > 0 && <span className="text-xs text-gray-500">{display.percent}%</span>}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <WarrantyStartDateEditor
            warrantyType={warrantyType}
            invoiceNumber={invoiceNumber}
            partnerName={partnerName}
            currentStartDate={status.commonStartDate}
            startDatesMixed={status.startDatesMixed}
            requiresRemark={status.completedCount > 0}
            disabled={status.durationConfiguredCount === 0}
            onSave={onSaveStartDate}
          />
          {status.eligibleCount > 0 && (
            <button
              type="button"
              onClick={onEditWarrantyOnline}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              Edit Warranty Online
            </button>
          )}
        </div>
      </div>

      <CollapsibleSection title={historyState?.loading || historyState?.failed ? "Warranty Activity" : `Warranty Activity (${warrantyReports.length})`} className="border-0 shadow-none">
        <UploadsHistoryTable reports={warrantyReports} currentBatchNumber={currentBatchNumber}
          variant="warranty" historyState={historyState} />
      </CollapsibleSection>
    </div>
  );
}
