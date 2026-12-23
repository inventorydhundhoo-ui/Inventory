import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { purchaseService } from "../../services/purchaseService";
import { apiErrorMessage } from "../../lib/apiError";
import { formatDate } from "../../lib/formatters";
import type {
  PurchaseWarrantyEditorApplyResult,
  PurchaseWarrantyEditorRow,
} from "../../types/batchDetail";

interface PurchaseWarrantyEditorModalProps {
  batchId: string;
  onClose: () => void;
}

interface ModelOption {
  key: string;
  label: string;
  itemIds: string[];
}

/** Online Supplier Warranty editor — Purchase → Supplier Warranty only. Loaded rows are
 *  kept as an immutable baseline; only Warranty Months is editable, and only rows whose
 *  value actually changed (and is a valid positive whole number) are submitted. Blank
 *  input never deletes an existing duration — it simply leaves that row unsubmitted.
 *  Adds bulk "Apply by Model" on top of the same individual-edit/search/changed-highlight/
 *  unsaved-change-warning behaviour as the Sales Customer Warranty editor. Never calls
 *  Sales endpoints. */
export function PurchaseWarrantyEditorModal({ batchId, onClose }: PurchaseWarrantyEditorModalProps) {
  const queryClient = useQueryClient();

  const { data: editor, isLoading, isError } = useQuery({
    queryKey: ["purchase-warranty-editor", batchId],
    queryFn: () => purchaseService.getWarrantyEditor(batchId),
  });

  // Draft values keyed by inventoryItemId — the string as typed (or bulk-assigned), so an
  // in-progress edit (including a temporarily blank field) is never lost while working.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<PurchaseWarrantyEditorApplyResult | null>(null);

  // Bulk-by-model controls.
  const [selectedModelKey, setSelectedModelKey] = useState("");
  const [bulkMonths, setBulkMonths] = useState("");

  const rows = editor?.rows ?? [];

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) =>
      [r.imeiOrSerialNumber, r.productCategoryName, r.manufacturer, r.modelVersion]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    );
  }, [rows, search]);

  function baselineFor(row: PurchaseWarrantyEditorRow): string {
    return row.currentDurationMonths == null ? "" : String(row.currentDurationMonths);
  }

  function draftFor(row: PurchaseWarrantyEditorRow): string {
    return row.inventoryItemId in drafts ? drafts[row.inventoryItemId] : baselineFor(row);
  }

  function isValidWholeNumber(raw: string): boolean {
    if (raw.trim() === "") return true; // blank = leave pending, not invalid
    return /^\d+$/.test(raw.trim()) && Number(raw.trim()) > 0;
  }

  function isChanged(row: PurchaseWarrantyEditorRow): boolean {
    const draft = draftFor(row).trim();
    if (draft === "") return false; // blank never counts as a change
    if (!isValidWholeNumber(draft)) return false;
    return Number(draft) !== row.currentDurationMonths;
  }

  const changedRows = rows.filter(isChanged);
  const invalidCount = rows.filter((r) => !isValidWholeNumber(draftFor(r))).length;
  const hasUnsavedChanges = changedRows.length > 0;
  const canApply = hasUnsavedChanges && invalidCount === 0 && !submitting;

  // Grouped by the exact composite identity (productCategoryId, manufacturer, modelVersion) —
  // never by model name alone, so identical model names across different categories or
  // manufacturers never collide. JSON.stringify of the tuple is a collision-safe internal key.
  const modelOptions: ModelOption[] = useMemo(() => {
    const groups = new Map<string, { productCategoryName: string; manufacturer: string | null; modelVersion: string | null; itemIds: string[] }>();
    for (const row of rows) {
      const key = JSON.stringify([row.productCategoryId, row.manufacturer, row.modelVersion]);
      const existing = groups.get(key);
      if (existing) {
        existing.itemIds.push(row.inventoryItemId);
      } else {
        groups.set(key, {
          productCategoryName: row.productCategoryName,
          manufacturer: row.manufacturer,
          modelVersion: row.modelVersion,
          itemIds: [row.inventoryItemId],
        });
      }
    }
    return Array.from(groups.entries())
      .map(([key, g]) => ({
        key,
        label: `${g.productCategoryName || "—"} — ${g.manufacturer ?? "—"} — ${g.modelVersion ?? "—"} (${g.itemIds.length} device${g.itemIds.length === 1 ? "" : "s"})`,
        itemIds: g.itemIds,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [rows]);

  function updateDraft(itemId: string, value: string) {
    setDrafts((prev) => ({ ...prev, [itemId]: value }));
    setResult(null);
  }

  function applyToModel() {
    if (!selectedModelKey) return;
    if (!isValidWholeNumber(bulkMonths) || bulkMonths.trim() === "") return;
    const option = modelOptions.find((o) => o.key === selectedModelKey);
    if (!option) return;
    const newValue = Number(bulkMonths.trim());

    const rowsById = new Map(rows.map((r) => [r.inventoryItemId, r] as const));
    const matchingRows = option.itemIds.map((id) => rowsById.get(id)).filter(Boolean) as PurchaseWarrantyEditorRow[];

    // Rows that already have a defined draft/current value different from the new one — these
    // are the ones that would be silently replaced, so they drive the confirmation prompt.
    const differing = matchingRows.filter((row) => {
      const current = draftFor(row).trim();
      return current !== "" && Number(current) !== newValue;
    });

    if (differing.length > 0) {
      const modelLabel = option.label.replace(/\s*\(\d+ devices?\)$/, "");
      const confirmed = window.confirm(
        `Apply ${newValue} months to ${matchingRows.length} ${modelLabel} device${matchingRows.length === 1 ? "" : "s"}?\n\n` +
          `${differing.length} device${differing.length === 1 ? "" : "s"} currently ${differing.length === 1 ? "has" : "have"} a different warranty duration. ` +
          `${differing.length === 1 ? "Its value" : "Their values"} will be replaced in this editor. Nothing is saved until you click Apply Warranty.`
      );
      if (!confirmed) return; // Cancelling leaves drafts unchanged.
    }

    setDrafts((prev) => {
      const next = { ...prev };
      for (const row of matchingRows) next[row.inventoryItemId] = String(newValue);
      return next;
    });
    setResult(null);
  }

  function requestClose() {
    if (submitting) return;
    if (hasUnsavedChanges) {
      const confirmed = window.confirm("You have unsaved warranty changes. Close without applying them?");
      if (!confirmed) return;
    }
    onClose();
  }

  async function apply() {
    if (!canApply || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updates = changedRows.map((row) => ({
        inventoryItemId: row.inventoryItemId,
        durationMonths: Number(draftFor(row).trim()),
      }));
      const applyResult = await purchaseService.applyWarrantyEditor(batchId, updates);
      setResult(applyResult);
      setDrafts({});
      queryClient.invalidateQueries({ queryKey: ["purchase-warranty-editor", batchId] });
      queryClient.invalidateQueries({ queryKey: ["batch-detail", batchId] });
      queryClient.invalidateQueries({ queryKey: ["purchase-import-reports", batchId] });
      queryClient.invalidateQueries({ queryKey: ["purchase-batches"] });
      queryClient.invalidateQueries({ queryKey: ["warranty-monitor"] });
      queryClient.invalidateQueries({ queryKey: ["device-warranty-history"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      // Draft values are intentionally left untouched on failure so nothing typed is lost.
      setSubmitError(apiErrorMessage(err, "Failed to apply the warranty changes. Your edits were kept."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-3 border-b border-gray-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900">Edit Supplier Warranty Online</h3>
            {editor && (
              <p className="text-xs text-gray-500 mt-0.5">
                {editor.invoiceNumber ?? "—"}
                {editor.supplierName ? ` · ${editor.supplierName}` : ""}
                {editor.invoiceDate ? ` · ${formatDate(editor.invoiceDate)}` : ""}
              </p>
            )}
          </div>
          <button type="button" onClick={requestClose} className="text-gray-400 hover:text-gray-600 text-sm shrink-0" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="px-5 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by IMEI, category, manufacturer or model"
            className="w-full sm:max-w-xs rounded-md border border-gray-300 px-2 py-1.5 text-xs"
          />
          <div className="text-xs text-gray-500 whitespace-nowrap">
            {editor?.eligibleCount ?? 0} eligible device{editor?.eligibleCount === 1 ? "" : "s"}
            {" · "}
            {changedRows.length} changed
          </div>
        </div>

        {rows.length > 0 && (
          <div className="mx-5 mt-3 rounded-md border border-gray-200 bg-gray-50 p-3">
            <div className="text-xs font-semibold text-gray-700 mb-2">Apply Supplier Warranty by Model</div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={selectedModelKey}
                onChange={(e) => setSelectedModelKey(e.target.value)}
                className="rounded-md border border-gray-300 px-2 py-1.5 text-xs sm:max-w-xs"
              >
                <option value="">Select Model</option>
                {modelOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={bulkMonths}
                onChange={(e) => setBulkMonths(e.target.value)}
                placeholder="Warranty Months"
                className="w-32 rounded-md border border-gray-300 px-2 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={applyToModel}
                disabled={!selectedModelKey || bulkMonths.trim() === "" || !isValidWholeNumber(bulkMonths)}
                className="rounded-md bg-gray-700 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Apply to Model
              </button>
            </div>
          </div>
        )}

        <p className="px-5 pt-2 text-xs text-amber-700">
          Saving a warranty duration here may still leave the device's Warranty Start Date pending —
          set the Start Date separately once the duration is saved.
        </p>

        <div className="flex-1 overflow-auto px-5 py-3">
          {isLoading && <div className="text-sm text-gray-400 py-8 text-center">Loading warranty rows...</div>}

          {!isLoading && isError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Unable to load the Supplier Warranty editor for this invoice.
            </div>
          )}

          {!isLoading && !isError && rows.length === 0 && (
            <div className="text-sm text-gray-400 py-8 text-center">No eligible serialized devices on this invoice.</div>
          )}

          {!isLoading && !isError && rows.length > 0 && (
            <div className="overflow-auto border border-gray-200 rounded-md">
              <table className="min-w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-gray-50 z-10">
                  <tr className="border-b border-gray-200">
                    <th className="px-3 py-2 text-gray-400 font-semibold w-10">#</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">Category</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">Manufacturer</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">Model</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">IMEI/Serial Number</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">Warranty Months</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">Start Date</th>
                    <th className="px-3 py-2 text-gray-600 font-semibold">End Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredRows.map((row, index) => {
                    const draft = draftFor(row);
                    const changed = isChanged(row);
                    const invalid = !isValidWholeNumber(draft);
                    return (
                      <tr key={row.inventoryItemId} className="hover:bg-gray-50">
                        <td className="px-3 py-1.5 text-gray-400">{index + 1}</td>
                        <td className="px-3 py-1.5 text-gray-500">{row.productCategoryName}</td>
                        <td className="px-3 py-1.5">{row.manufacturer ?? "—"}</td>
                        <td className="px-3 py-1.5">{row.modelVersion ?? "—"}</td>
                        <td className="px-3 py-1.5 font-mono">{row.imeiOrSerialNumber}</td>
                        <td className="px-3 py-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={draft}
                            onChange={(e) => updateDraft(row.inventoryItemId, e.target.value)}
                            className={`w-20 rounded-md border px-2 py-1 text-xs ${
                              invalid
                                ? "border-red-400 bg-red-50"
                                : changed
                                ? "border-amber-400 bg-amber-50 font-semibold"
                                : "border-gray-300"
                            }`}
                          />
                        </td>
                        <td className="px-3 py-1.5 text-gray-500">{formatDate(row.startDate)}</td>
                        <td className="px-3 py-1.5 text-gray-500">{formatDate(row.endDate)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {result && (
          <div className="mx-5 mb-2 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-800">
            Applied — {result.updatedRows} updated, {result.unchangedRows} unchanged, {result.pendingRows} pending a
            start date.
          </div>
        )}
        {submitError && (
          <div className="mx-5 mb-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{submitError}</div>
        )}

        <div className="px-5 py-3 border-t border-gray-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={requestClose}
            disabled={submitting}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 disabled:opacity-40"
          >
            {hasUnsavedChanges ? "Cancel" : "Close"}
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!canApply}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Applying..." : "Apply Warranty"}
          </button>
        </div>
      </div>
    </div>
  );
}