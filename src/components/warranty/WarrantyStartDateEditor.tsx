import { useState } from "react";
import { formatDate } from "../../lib/formatters";
import { apiErrorMessage } from "../../lib/apiError";
import type { WarrantyType } from "../../types/warranty";

interface WarrantyStartDateEditorProps {
  warrantyType: WarrantyType;
  invoiceNumber: string | null;
  partnerName: string | null;
  currentStartDate: string | null;
  startDatesMixed: boolean;
  requiresRemark: boolean;
  disabled: boolean;
  onSave: (startDate: string, remark?: string) => Promise<unknown>;
}

/** Shared Set/Edit Warranty Start Date control for Purchase/Sales Invoice Detail. Always
 *  applies to every eligible device on the invoice (never a single device) via the
 *  caller-supplied `onSave`, which must call the invoice-scoped
 *  warrantyService.set{Supplier,Customer}WarrantyStartDateForBatch — never a per-device
 *  endpoint, and never batch.invoiceNumber text as the update scope. */
export function WarrantyStartDateEditor({
  warrantyType,
  invoiceNumber,
  partnerName,
  currentStartDate,
  startDatesMixed,
  requiresRemark,
  disabled,
  onSave,
}: WarrantyStartDateEditorProps) {
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [remark, setRemark] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (disabled) return null;

  const label = warrantyType === "SUPPLIER" ? "Supplier Warranty" : "Customer Warranty";
  const actionLabel = currentStartDate || startDatesMixed ? "Edit Start Date" : "Set Start Date";
  const isValidDate = startDate.length > 0 && !Number.isNaN(new Date(startDate).getTime());
  const remarkOk = !requiresRemark || remark.trim().length > 0;

  function reset() {
    setStartDate("");
    setRemark("");
    setError(null);
  }

  function close() {
    if (isSaving) return;
    setOpen(false);
    reset();
  }

  async function save() {
    if (!isValidDate || !remarkOk || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await onSave(startDate, requiresRemark ? remark.trim() : undefined);
      setOpen(false);
      reset();
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to save warranty start date."));
    } finally {
      setIsSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-semibold text-blue-700 hover:underline"
      >
        {actionLabel}
      </button>
    );
  }

  return (
    <div className="mt-2 w-full max-w-sm rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-left">
      <div className="text-xs font-semibold text-gray-900">{label} Start Date</div>
      <div className="mt-0.5 text-xs text-gray-500">
        {invoiceNumber ?? "—"}
        {partnerName ? ` · ${partnerName}` : ""}
      </div>
      {startDatesMixed && (
        <p className="mt-1 text-xs text-amber-600">
          Devices on this invoice currently have different start dates. Saving will set them all to the same date.
        </p>
      )}
      <p className="mt-1 text-xs text-amber-600">
        This start date will apply to every eligible device in this {warrantyType === "SUPPLIER" ? "purchase" : "sales"} invoice.
      </p>
      {currentStartDate && !startDatesMixed && (
        <p className="mt-1 text-xs text-gray-500">Current start date: {formatDate(currentStartDate)}</p>
      )}
      <label className="mt-2 block text-xs text-gray-600" htmlFor={`warranty-start-date-${warrantyType}`}>
        Start Date *
      </label>
      <input
        id={`warranty-start-date-${warrantyType}`}
        type="date"
        value={startDate}
        onChange={(e) => setStartDate(e.target.value)}
        className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1 text-sm"
      />
      {requiresRemark && (
        <div className="mt-2">
          <label className="block text-xs text-gray-600" htmlFor={`warranty-remark-${warrantyType}`}>
            Reason for changing warranty start date *
          </label>
          <input
            id={`warranty-remark-${warrantyType}`}
            type="text"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1 text-sm"
          />
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={!isValidDate || !remarkOk || isSaving}
          onClick={save}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSaving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={close}
          disabled={isSaving}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}