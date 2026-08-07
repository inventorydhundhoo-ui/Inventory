import type { DeletionResult } from "../../types/deletion";

export function DeletionSuccessBanner({ result, onDismiss }: { result: DeletionResult; onDismiss: () => void }) {
  return (
    <div className="bg-green-50 border border-green-200 text-green-800 text-sm px-4 py-3 rounded-lg flex justify-between items-start">
      <div>
        <div className="font-semibold">
          {result.fileName ? "Import deleted successfully." : "Selected products deleted successfully."}
        </div>
        <div className="mt-1">
          Deleted:
          <ul className="list-disc list-inside">
            {result.fileName && <li>{result.fileName}</li>}
            <li>{result.productsDeleted} imported product{result.productsDeleted === 1 ? "" : "s"}</li>
          </ul>
        </div>
        <div className="mt-1">Inventory, reports, search results and batches have been updated.</div>
      </div>
      <button onClick={onDismiss} className="text-green-700 font-semibold ml-4">×</button>
    </div>
  );
}