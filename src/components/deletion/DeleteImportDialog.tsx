import { useEffect, useState } from "react";
import { deletionService } from "../../services/deletionService";
import { apiErrorMessage } from "../../lib/apiError";
import type { DeletionPreview, DeletionResult, PurchaseExcelBlocked, PurchaseItemBlocked } from "../../types/deletion";
import { PurchaseItemBlockedDialog } from "./PurchaseItemBlockedDialog";
import { PurchaseExcelBlockedDialog } from "./PurchaseExcelBlockedDialog";
type BatchType = "PURCHASE" | "SALES";

interface Props {
  batchType: BatchType;
  batchId: string;
  // Exactly one of these two describes what is being deleted.
  reportId?: string;
  inventoryItemIds?: string[];
  onClose: () => void;
  onDeleted: (result: DeletionResult, emptyInvoice: boolean) => void;
}

const LOADING_STEPS = [
  "Deleting import...",
  "Removing inventory...",
  "Removing history...",
  "Updating reports...",
  "Cleaning references...",
  "Please wait...",
];

export function DeleteImportDialog({ batchType, batchId, reportId, inventoryItemIds, onClose, onDeleted }: Props) {
  const [preview, setPreview] = useState<DeletionPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [error, setError] = useState("");
  const [itemBlocked, setItemBlocked] = useState<PurchaseItemBlocked | null>(null);
  const [excelBlocked, setExcelBlocked] = useState<PurchaseExcelBlocked | null>(null);

  const [understood, setUnderstood] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [dependencyUnderstood, setDependencyUnderstood] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = reportId
          ? await deletionService.previewImportDeletion(batchType, reportId)
          : await deletionService.previewProductsDeletion(batchType, batchId, inventoryItemIds ?? []);
        if (!cancelled) setPreview(p);
      } catch (err: unknown) {
        if (!cancelled) setError(apiErrorMessage(err, "Unable to load deletion preview."));
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    })();
    return () => { cancelled = true; };
  }, [batchType, batchId, reportId, inventoryItemIds]);

  useEffect(() => {
    if (!deleting) return;
    const interval = setInterval(() => {
      setStepIndex((i) => Math.min(i + 1, LOADING_STEPS.length - 1));
    }, 500);
    return () => clearInterval(interval);
  }, [deleting]);

  const dependencyOk = !preview?.requiresDependencyConfirmation || dependencyUnderstood;
  const canDelete = understood && dependencyOk && confirmText.trim() === "DELETE" && !deleting;

  const handleDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    setStepIndex(0);
    setError("");
    try {
      const result = reportId
        ? await deletionService.deleteImport(batchType, reportId, confirmText.trim())
        : await deletionService.deleteProducts(batchType, batchId, inventoryItemIds ?? [], confirmText.trim());
      onDeleted(result, result.invoiceNowEmpty);
    } catch (err: unknown) {
      setDeleting(false);
      const data = (err as { response?: { data?: { code?: string } } } | undefined)?.response?.data;
      if (data?.code === "PURCHASE_ITEM_HAS_ACTIVE_SALE") setItemBlocked(data as PurchaseItemBlocked);
      else if (data?.code === "PURCHASE_EXCEL_HAS_SOLD_PRODUCTS") setExcelBlocked(data as PurchaseExcelBlocked);
      else setError(apiErrorMessage(err, "Deletion could not be confirmed. Refresh the invoice before retrying."));
    }
  };

  if (itemBlocked) return <PurchaseItemBlockedDialog blocked={itemBlocked} onClose={onClose} />;
  if (excelBlocked) {
    return (
      <PurchaseExcelBlockedDialog
        blocked={excelBlocked}
        onClose={onClose}
        onDeleteAvailableOnly={async (ids) => {
          setDeleting(true);
          setStepIndex(0);
          try {
            const result = await deletionService.deleteProducts(batchType, batchId, ids, "DELETE");
            onDeleted(result, false);
          } catch (err: unknown) {
            setDeleting(false);
            setExcelBlocked(null);
            setError(apiErrorMessage(err, "Deletion failed."));
          }
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-red-700">Permanent Deletion</h3>
          {!deleting && (
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
          )}
        </div>

        {deleting ? (
          <div className="px-6 py-10 text-center space-y-4">
            <div className="mx-auto h-8 w-8 border-4 border-gray-200 border-t-red-600 rounded-full animate-spin" />
            <div className="text-sm font-medium text-gray-700">{LOADING_STEPS[stepIndex]}</div>
          </div>
        ) : loadingPreview ? (
          <div className="px-6 py-10 text-center text-gray-400 text-sm">Loading...</div>
        ) : error && !preview ? (
          <div className="px-6 py-6">
            <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>
          </div>
        ) : preview ? (
          <div className="px-6 py-5 space-y-4 text-sm">
            <p className="text-gray-700">You are about to permanently delete:</p>

            <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1">
              {preview.fileName && (
                <div><span className="text-gray-400 uppercase text-xs">Import File</span><div className="font-medium">{preview.fileName}</div></div>
              )}
              <div><span className="text-gray-400 uppercase text-xs">Invoice</span><div className="font-medium">{preview.invoiceNumber ?? preview.batchNumber}</div></div>
              <div><span className="text-gray-400 uppercase text-xs">Products</span><div className="font-medium">{preview.productCount}</div></div>
            </div>

            <div className="text-gray-700">
              Deleting this data will permanently remove:
              <ul className="list-disc list-inside text-gray-600 mt-1 space-y-0.5">
                <li>Uploaded Excel record</li>
                <li>Imported products</li>
                <li>Inventory records</li>
                <li>Inventory transactions</li>
                <li>Device history</li>
                <li>Batch references</li>
                <li>Search references</li>
                <li>Reports</li>
                <li>Related metadata</li>
              </ul>
            </div>
            <p className="font-semibold text-red-700">This action CANNOT be undone.</p>

            {preview.requiresDependencyConfirmation && (
              <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 space-y-2">
                <div className="font-semibold text-amber-800">Dependent Transactions Found</div>
                <p className="text-amber-800">
                  The selected import contains products that are already linked to other inventory operations.
                </p>
                <div className="text-amber-800">
                  <div>Sold: {preview.soldDependentCount}</div>
                  <div>Returned: {preview.returnedDependentCount}</div>
                  <div>Adjusted: {preview.adjustedDependentCount}</div>
                </div>
                <p className="text-amber-800">
                  Deleting this import will also remove all dependent history and significantly modify inventory. This operation is irreversible.
                </p>
                <label className="flex items-start gap-2 text-amber-900">
                  <input type="checkbox" className="mt-1" checked={dependencyUnderstood}
                    onChange={(e) => setDependencyUnderstood(e.target.checked)} />
                  <span>I understand this will also remove dependent Sold/Returned/Adjusted history.</span>
                </label>
              </div>
            )}

            {error && <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>}

            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" checked={understood}
                onChange={(e) => setUnderstood(e.target.checked)} />
              <span>I understand this action is permanent and cannot be undone.</span>
            </label>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Type DELETE to continue</label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono"
                placeholder="DELETE"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button onClick={onClose} className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={!canDelete}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-40"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
