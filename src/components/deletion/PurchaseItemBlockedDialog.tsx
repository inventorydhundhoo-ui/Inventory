import { useNavigate } from "react-router-dom";
import type { PurchaseItemBlocked } from "../../types/deletion";

export function PurchaseItemBlockedDialog({ blocked, onClose }: { blocked: PurchaseItemBlocked; onClose: () => void }) {
  const navigate = useNavigate();

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-amber-700">Cannot Delete Sold Product</h3>
        </div>
        <div className="px-6 py-5 space-y-3 text-sm">
          <p className="text-gray-700">
            This product cannot be deleted from the Purchase Batch because it is currently sold.
          </p>
          <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1">
            <div><span className="text-gray-400 uppercase text-xs">IMEI/Serial Number</span><div className="font-mono font-medium">{blocked.imei}</div></div>
            <div><span className="text-gray-400 uppercase text-xs">Purchase Invoice</span><div className="font-medium">{blocked.purchaseInvoice}</div></div>
            <div><span className="text-gray-400 uppercase text-xs">Sales Invoice</span><div className="font-medium">{blocked.salesInvoice}</div></div>
            {blocked.customerName && (
              <div><span className="text-gray-400 uppercase text-xs">Customer</span><div className="font-medium">{blocked.customerName}</div></div>
            )}
          </div>
          <div className="text-gray-700">
            To delete this product from the Purchase Batch:
            <ol className="list-decimal list-inside mt-1 space-y-0.5 text-gray-600">
              <li>Open the related Sales Batch.</li>
              <li>Delete the product from the Sales Batch.</li>
              <li>The product will return to AVAILABLE status.</li>
              <li>Return to this Purchase Batch and delete the product.</li>
            </ol>
          </div>
          <p className="text-gray-500 text-xs">No data has been deleted.</p>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button onClick={onClose} className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
            {blocked.salesBatchId && (
              <button
                onClick={() => navigate(`/sales/batch/${blocked.salesBatchId}?highlight=${encodeURIComponent(blocked.imei ?? "")}`)}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#111827] text-white font-semibold hover:bg-black"
              >
                Open Sales Batch
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}