import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { purchaseService } from "../services/purchaseService";
import { deletionService } from "../services/deletionService";
import { useInvalidateInventoryQueries } from "../hooks/useInvalidateInventoryQueries";
import { DeleteImportDialog } from "../components/deletion/DeleteImportDialog";
import { DeletionSuccessBanner } from "../components/deletion/DeletionSuccessBanner";
import { QuantityDeleteDialog } from "../components/deletion/QuantityDeleteDialog";
import type { DeletionResult } from "../types/deletion";
import { displayValue, formatDateTime, formatQuantity, formatStatus, statusClass } from "../lib/formatters";

export default function BatchDetail() {
  const { batchId } = useParams<{ batchId: string }>();

  const { data: batch, isLoading, isError } = useQuery({
    queryKey: ["batch-detail", batchId],
    queryFn: () => purchaseService.getBatchDetail(batchId!),
    enabled: !!batchId,
  });
  const { data: reports = [] } = useQuery({
    queryKey: ["purchase-import-reports", batchId],
    queryFn: () => purchaseService.getImportReports(batchId!), enabled: !!batchId,
  });

  const [deleteReportId, setDeleteReportId] = useState<string | null>(null);
  const [deleteItemIds, setDeleteItemIds] = useState<string[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [successResult, setSuccessResult] = useState<DeletionResult | null>(null);
  const [emptyInvoicePrompt, setEmptyInvoicePrompt] = useState(false);
  const [emptyInvoiceConfirmText, setEmptyInvoiceConfirmText] = useState("");

  const refreshAll = () => {
    ["batch-detail", "purchase-import-reports", "purchase-batches", "sales-batch-detail", "sales-import-reports",
      "sales-batches", "dashboard", "inventory-grouped", "inventory-devices", "inventory-history-imei",
      "reports", "global-search"]
      .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  const handleDeleted = (result: DeletionResult, emptyInvoice: boolean) => {
    setDeleteReportId(null);
    setDeleteItemIds(null);
    setSelectedIds(new Set());
    setSuccessResult(result);
    refreshAll();
    if (emptyInvoice) setEmptyInvoicePrompt(true);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const [quantityDeleteTarget, setQuantityDeleteTarget] = useState<{ productKey: string; label: string; available: number } | null>(null);

  const deletableDevices = (batch?.devices ?? []).filter((d) => d.status === "AVAILABLE");
  const soldDeviceCount = (batch?.devices.length ?? 0) - deletableDevices.length;

  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.size === deletableDevices.length && deletableDevices.length > 0
        ? new Set()
        : new Set(deletableDevices.map((d) => d.id))
    );
  };

  if (isLoading) {
    return (
      <AppLayout title="Batch Information">
        <div className="text-gray-400">Loading...</div>
      </AppLayout>
    );
  }

  if (isError || !batch) {
    return (
      <AppLayout title="Purchase Invoice Information">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load the purchase invoice information.
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Batch Information">
      <div className="flex justify-between items-start">
        <div>
          <Link to="/purchase" className="text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline">
            ← Back to Purchase
          </Link>
          <h2 className="text-2xl font-bold text-gray-900 mt-1">Invoice Batch {batch.batchNumber}</h2>
        </div>
        <button
          onClick={() => purchaseService.exportBatchDetail(batch.batchId)}
          className="btn-primary"
        >
          Export Excel
        </button>
      </div>

      {successResult && (
        <DeletionSuccessBanner result={successResult} onDismiss={() => setSuccessResult(null)} />
      )}

      {emptyInvoicePrompt && batch && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800 space-y-2">
          <div className="font-semibold">This invoice no longer contains any uploaded Excel files.</div>
          <div>Do you also want to delete the empty invoice batch?</div>
          <input
            type="text"
            value={emptyInvoiceConfirmText}
            onChange={(e) => setEmptyInvoiceConfirmText(e.target.value)}
            placeholder="Type DELETE to continue"
            className="border border-amber-300 rounded px-2 py-1 font-mono text-xs"
          />
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await deletionService.deleteEmptyInvoice("PURCHASE", batch.batchId, emptyInvoiceConfirmText.trim());
                setEmptyInvoicePrompt(false);
                refreshAll();
              }}
              disabled={emptyInvoiceConfirmText.trim() !== "DELETE"}
              className="text-xs bg-red-600 text-white px-3 py-1.5 rounded disabled:opacity-40"
            >
              Delete Empty Invoice
            </button>
            <button onClick={() => setEmptyInvoicePrompt(false)} className="text-xs border border-gray-300 px-3 py-1.5 rounded">
              Keep It
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200"><h3 className="font-semibold">Uploaded Excel Reports</h3></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="bg-gray-50 border-b">
          <th className="px-4 py-3">File Name</th><th className="px-4 py-3">Upload Type</th><th className="px-4 py-3">Uploaded On</th><th className="px-4 py-3">Successful</th><th className="px-4 py-3">Errors</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th>
        </tr></thead><tbody className="divide-y">{reports.map((report) => <tr key={report.id}>
          <td className="px-4 py-3"><div>{displayValue(report.originalFileName, "Direct entry")}</div><div className="text-xs text-gray-500">Uploaded under {displayValue(report.invoiceReferenceAtUpload)} · Current {batch.batchNumber}</div></td><td className="px-4 py-3">{formatStatus(report.importType)}</td><td className="px-4 py-3">{formatDateTime(report.uploadedAt)}</td><td className="px-4 py-3">{report.successfulRows}</td><td className="px-4 py-3">{report.errorRows}</td><td className="px-4 py-3">{formatStatus(report.status)}</td>
          <td className="px-4 py-3">
            {report.originalFilePath ? (
              <div className="flex gap-3 items-center">
                <a href={deletionService.fileUrl(report.id)} target="_blank" rel="noreferrer" className="text-gray-700 hover:underline">View</a>
                <a href={deletionService.fileUrl(report.id)} className="text-gray-700 hover:underline">Download</a>
                <button onClick={() => setDeleteReportId(report.id)} className="text-red-600 font-medium hover:underline">Delete Excel</button>
              </div>
            ) : (
              <button onClick={() => setDeleteReportId(report.id)} className="text-red-600 font-medium hover:underline">Delete</button>
            )}
          </td>
        </tr>)}</tbody></table></div>
      </div>

      {/* Batch Summary */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Batch Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <div className="text-xs text-gray-400 uppercase">Excel File</div>
            <div className="text-sm font-medium">{batch.sourceFileName}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Uploaded Date</div>
            <div className="text-sm font-medium">
              {formatDateTime(batch.uploadedAt)}
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Supplier</div>
            <div className="text-sm font-medium">{displayValue(batch.tradingPartnerName)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Uploaded By</div>
            <div className="text-sm font-medium">{displayValue(batch.uploadedBy)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Total Records</div>
            <div className="text-sm font-medium">{batch.totalRecords}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Successful</div>
            <div className="text-sm font-medium text-green-700">{batch.importedRecords}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Failed</div>
            <div className="text-sm font-medium text-red-600">{batch.failedRecords}</div>
          </div>
        </div>
        {batch.remark && <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">{batch.remark}</div>}
        {(batch.previousReferences?.length ?? 0) > 0 && <div className="mt-3 text-sm text-gray-600">Previous references: {batch.previousReferences.join(", ")}</div>}
      </div>

      {/* Invoice Details */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Invoice Details</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-gray-400 uppercase">Purchase Invoice Number</div>
            <div className="text-sm font-medium">{displayValue(batch.invoiceNumber, "Pending")}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Status</div>
            <span
              className={`inline-block mt-1 px-2 py-1 rounded-full text-xs font-semibold ${
                batch.invoiceStatus === "UPLOADED"
                  ? "bg-green-50 text-green-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {formatStatus(batch.invoiceStatus)}
            </span>
          </div>
        </div>
      </div>

      {/* Serialized devices */}
      {batch.devices.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Devices in This Batch</h3>
            <div className="flex items-center gap-3">
              {selectedIds.size > 0 && (
                <span className="text-xs text-gray-500">
                  {selectedIds.size} deletable products selected
                  {soldDeviceCount > 0 && ` · ${soldDeviceCount} sold products excluded`}
                </span>
              )}
              {selectedIds.size > 0 && (
                <button
                  onClick={() => setDeleteItemIds(Array.from(selectedIds))}
                  className="text-xs bg-red-600 text-white px-3 py-1.5 rounded font-semibold hover:bg-red-700"
                >
                  Delete Selected Products
                </button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === deletableDevices.length && deletableDevices.length > 0}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI/Serial Number</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Sold To</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batch.devices.map((d) => {
                  const sold = d.status !== "AVAILABLE";
                  return (
                    <tr key={d.id} className={`hover:bg-gray-50 ${sold ? "opacity-70" : ""}`}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(d.id)}
                          disabled={sold}
                          title={sold ? "This product is sold. Delete its Sales transaction first." : undefined}
                          onChange={() => toggleSelected(d.id)}
                        />
                      </td>
                      <td className="px-6 py-3 text-sm">{d.manufacturer} {d.modelVersion}</td>
                      <td className="px-6 py-3 text-sm text-gray-500">{d.productCategoryName}</td>
                      <td className="px-6 py-3 font-mono text-sm">{d.imeiOrSerialNumber}</td>
                      <td className="px-6 py-3 text-sm">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            d.status === "AVAILABLE"
                              ? "bg-green-50 text-green-700"
                              : statusClass(d.status)
                          }`}
                        >
                          {formatStatus(d.status)}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-sm">{displayValue(d.saleTradingPartnerName)}</td>
                      <td className="px-6 py-3 text-right">
                        {sold ? (
                          <span
                            title="This product is sold. Delete its Sales transaction first."
                            className="text-xs text-gray-400 inline-flex items-center gap-1 cursor-not-allowed"
                          >
                            🔒 Delete
                          </span>
                        ) : (
                          <button onClick={() => setDeleteItemIds([d.id])} className="text-xs text-red-600 hover:underline">
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quantity products */}
      {batch.quantityProducts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Products in This Batch</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Available</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Sold</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batch.quantityProducts.map((q, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm">{q.manufacturer} {q.modelVersion}</td>
                    <td className="px-6 py-3 text-sm text-gray-500">{q.productCategoryName}</td>
                    <td className="px-6 py-3 text-sm">{formatQuantity(q.availableQuantity)}</td>
                    <td className="px-6 py-3 text-sm">{formatQuantity(q.soldQuantity)}</td>
                    <td className="px-6 py-3 text-right">
                      {(q.availableQuantity ?? 0) > 0 ? (
                        <button
                          onClick={() => setQuantityDeleteTarget({
                            productKey: q.productKey ?? "",
                            label: `${q.manufacturer} ${q.modelVersion}`,
                            available: q.availableQuantity ?? 0,
                          })}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      ) : (
                        <span title="No available units to delete." className="text-xs text-gray-400 cursor-not-allowed">🔒 Delete</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {(deleteReportId || deleteItemIds) && batch && (
        <DeleteImportDialog
          batchType="PURCHASE"
          batchId={batch.batchId}
          reportId={deleteReportId ?? undefined}
          inventoryItemIds={deleteItemIds ?? undefined}
          onClose={() => { setDeleteReportId(null); setDeleteItemIds(null); }}
          onDeleted={handleDeleted}
        />
      )}

      {quantityDeleteTarget && batch && (
        <QuantityDeleteDialog
          batchId={batch.batchId}
          productKey={quantityDeleteTarget.productKey}
          productLabel={quantityDeleteTarget.label}
          availableQuantity={quantityDeleteTarget.available}
          onClose={() => setQuantityDeleteTarget(null)}
          onDeleted={(result) => {
            setQuantityDeleteTarget(null);
            setSuccessResult(result);
            refreshAll();
          }}
        />
      )}
    </AppLayout>
  );
}
