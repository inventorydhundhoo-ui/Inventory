import { useState } from "react";
import { deletionService } from "../../services/deletionService";
import { apiErrorMessage } from "../../lib/apiError";
import type { DeletionResult, PurchaseQuantityBlocked } from "../../types/deletion";
interface Props {
  batchId: string;
  productKey: string;
  productLabel: string;
  availableQuantity: number;
  onClose: () => void;
  onDeleted: (result: DeletionResult) => void;
}

export function QuantityDeleteDialog({ batchId, productKey, productLabel, availableQuantity, onClose, onDeleted }: Props) {
  const [quantity, setQuantity] = useState(availableQuantity > 0 ? 1 : 0);
  const [confirmText, setConfirmText] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [blocked, setBlocked] = useState<PurchaseQuantityBlocked | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const canDelete = understood && confirmText.trim() === "DELETE" && quantity > 0 && quantity <= availableQuantity && !busy;

  const handleDelete = async () => {
    if (!canDelete) return;
    setBusy(true);
    setError("");
    try {
      const result = await deletionService.deleteQuantity(batchId, productKey, quantity, confirmText.trim());
      onDeleted(result);
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { code?: string } } } | undefined)?.response?.data;
      if (data?.code === "PURCHASE_QUANTITY_EXCEEDS_AVAILABLE") setBlocked(data as PurchaseQuantityBlocked);
      else setError(apiErrorMessage(err, "Deletion failed."));
    } finally {
      setBusy(false);
    }
  };

  if (blocked) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-gray-200"><h3 className="font-semibold text-amber-700">Quantity Cannot Be Deleted</h3></div>
          <div className="px-6 py-5 space-y-2 text-sm">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-50 border border-gray-200 p-3">
              <div><span className="text-gray-400 uppercase text-xs">Purchased quantity</span><div className="font-medium">{blocked.purchasedQuantity}</div></div>
              <div><span className="text-gray-400 uppercase text-xs">Currently sold</span><div className="font-medium text-amber-700">{blocked.currentlySold}</div></div>
              <div><span className="text-gray-400 uppercase text-xs">Available for deletion</span><div className="font-medium text-green-700">{blocked.availableForDeletion}</div></div>
            </div>
            <p className="text-gray-700">You cannot delete quantities that are currently sold. Delete the related Sales quantities first.</p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button onClick={onClose} className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">Close</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center gap-3">
            <h3 className="font-semibold text-red-700 break-words min-w-0">Permanent Deletion — {productLabel}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
        <div className="px-6 py-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Quantity to delete (max {availableQuantity} available)</label>
            <input
              type="number" min={1} max={availableQuantity} value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
          </div>
          {error && <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>}
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
            <span>I understand this action is permanent and cannot be undone.</span>
          </label>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Type DELETE to continue</label>
            <input type="text" value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono" placeholder="DELETE" />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button onClick={onClose} className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">Cancel</button>
            <button onClick={handleDelete} disabled={!canDelete}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-40">
              Delete Permanently
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}