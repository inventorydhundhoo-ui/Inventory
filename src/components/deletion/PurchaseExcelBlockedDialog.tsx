import { useState } from "react";
import type { PurchaseExcelBlocked } from "../../types/deletion";

interface Props {
  blocked: PurchaseExcelBlocked;
  onClose: () => void;
  onDeleteAvailableOnly: (inventoryItemIds: string[]) => void;
}

export function PurchaseExcelBlockedDialog({ blocked, onClose, onDeleteAvailableOnly }: Props) {
  const [showSold, setShowSold] = useState(false);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-amber-700">Cannot Delete Purchase Excel</h3>
        </div>
        <div className="px-6 py-5 space-y-3 text-sm">
          <p className="text-gray-700">This Purchase Excel contains products that are currently sold.</p>

          <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 grid grid-cols-2 gap-2">
            <div><span className="text-gray-400 uppercase text-xs">Excel</span><div className="font-medium">{blocked.fileName}</div></div>
            <div><span className="text-gray-400 uppercase text-xs">Total imported products</span><div className="font-medium">{blocked.totalProducts}</div></div>
            <div><span className="text-gray-400 uppercase text-xs">Available</span><div className="font-medium text-green-700">{blocked.availableCount}</div></div>
            <div><span className="text-gray-400 uppercase text-xs">Sold</span><div className="font-medium text-amber-700">{blocked.soldCount}</div></div>
          </div>

          <p className="text-gray-700">The complete Excel cannot be deleted until all related Sales transactions are removed.</p>
          <div className="text-gray-700">
            You may:
            <ul className="list-disc list-inside text-gray-600 mt-1">
              <li>Delete the {blocked.availableCount} available products individually, or</li>
              <li>Open the related Sales Batches and delete the {blocked.soldCount} Sales transactions first.</li>
            </ul>
          </div>

          {showSold && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 max-h-40 overflow-y-auto text-xs space-y-1">
              {blocked.soldItems.map((s) => (
                <div key={s.inventoryItemId} className="flex justify-between gap-2">
                  <span className="font-mono">{s.imeiOrSerialNumber}</span>
                  <span className="text-amber-800">{s.salesInvoiceNumber} · {s.customerName ?? "—"}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
            <button onClick={() => setShowSold((v) => !v)} className="px-4 py-2 rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-50">
              {showSold ? "Hide" : "View"} Sold Products
            </button>
            {blocked.availableInventoryItemIds.length > 0 && (
              <button
                onClick={() => onDeleteAvailableOnly(blocked.availableInventoryItemIds)}
                className="px-4 py-2 rounded-lg bg-[#111827] text-white font-semibold hover:bg-black"
              >
                Delete Available Products Only
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}