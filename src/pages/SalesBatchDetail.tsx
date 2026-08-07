import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { salesService } from "../services/salesService";
import { deletionService } from "../services/deletionService";
import { useInvalidateInventoryQueries } from "../hooks/useInvalidateInventoryQueries";
import { DeleteImportDialog } from "../components/deletion/DeleteImportDialog";
import { DeletionSuccessBanner } from "../components/deletion/DeletionSuccessBanner";
import type { DeletionResult } from "../types/deletion";
import { displayValue, formatDateTime, formatQuantity, formatStatus, statusClass } from "../lib/formatters";

export default function SalesBatchDetail() {
  const { batchId } = useParams<{ batchId: string }>();
  const [searchParams] = useSearchParams();
  const highlightImei = searchParams.get("highlight");

  const { data: batch, isLoading, isError } = useQuery({
    queryKey: ["sales-batch-detail", batchId],
    queryFn: () => salesService.getBatchDetail(batchId!),
    enabled: !!batchId,
  });
  const { data: reports = [] } = useQuery({
    queryKey: ["sales-import-reports", batchId],
    queryFn: () => salesService.getImportReports(batchId!), enabled: !!batchId,
  });

  const [deleteReportId, setDeleteReportId] = useState<string | null>(null);
  const [deleteItemIds, setDeleteItemIds] = useState<string[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [successResult, setSuccessResult] = useState<DeletionResult | null>(null);
  const [emptyInvoicePrompt, setEmptyInvoicePrompt] = useState(false);
  const [emptyInvoiceConfirmText, setEmptyInvoiceConfirmText] = useState("");

  const refreshAll = useInvalidateInventoryQueries();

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

  const toggleSelectAll = () => {
    if (!batch) return;
    setSelectedIds((prev) =>
      prev.size === batch.devices.length ? new Set() : new Set(batch.devices.map((d) => d.id))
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
      <AppLayout title="Sales Invoice Information">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load the sales invoice information.
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Batch Information">
      <div className="flex justify-between items-start">
        <div>
          <Link to="/sales" className="text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline">
            ← Back to Sales
          </Link>
          <h2 className="text-2xl font-bold text-gray-900 mt-1">Invoice Batch {batch.batchNumber}</h2>
        </div>
        <button
          onClick={() => salesService.exportBatchDetail(batch.batchId)}
          className="btn-primary"
        >
          Export Excel
        </button>
      </div>

      {successResult && (
        <DeletionSuccessBanner result={successResult} onDismiss={() => setSuccessResult(null)} />
      )}

      {emptyInvoicePrompt && (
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
                await deletionService.deleteEmptyInvoice("SALES", batch.batchId, emptyInvoiceConfirmText.trim());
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

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Batch Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <div className="text-xs text-gray-400 uppercase">Excel File</div>
            <div className="text-sm font-medium">{batch.sourceFileName}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Uploaded Date</div>
            <div className="text-sm font-medium">{formatDateTime(batch.uploadedAt)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Customer</div>
            <div className="text-sm font-medium">{displayValue(batch.tradingPartnerName)}</div>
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
          <div>
            <div className="text-xs text-gray-400 uppercase">Sales Invoice Number</div>
            <div className="text-sm font-medium">{displayValue(batch.invoiceNumber)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 uppercase">Uploaded By</div>
            <div className="text-sm font-medium">{displayValue(batch.uploadedBy)}</div>
          </div>
        </div>
      </div>

      {batch.devices.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Devices Sold in This Batch</h3>
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500">{selectedIds.size} selected</span>
                <button
                  onClick={() => setDeleteItemIds(Array.from(selectedIds))}
                  className="text-xs bg-red-600 text-white px-3 py-1.5 rounded font-semibold hover:bg-red-700"
                >
                  Delete Selected Products
                </button>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-3 w-8">
                    <input type="checkbox" checked={selectedIds.size === batch.devices.length} onChange={toggleSelectAll} />
                  </th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI/Serial Number</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Purchase Invoice Number</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Purchase Import Reference</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batch.devices.map((d) => (
                  <tr
                    key={d.id}
                    ref={d.imeiOrSerialNumber === highlightImei ? (el) => el?.scrollIntoView({ block: "center", behavior: "smooth" }) : undefined}
                    className={`hover:bg-gray-50 ${d.imeiOrSerialNumber === highlightImei ? "bg-amber-50 ring-1 ring-amber-300" : ""}`}
                  >
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={selectedIds.has(d.id)} onChange={() => toggleSelected(d.id)} />
                    </td>
                    <td className="px-6 py-3 text-sm">{d.manufacturer} {d.modelVersion}</td>
                    <td className="px-6 py-3 text-sm text-gray-500">{d.productCategoryName}</td>
                    <td className="px-6 py-3 font-mono text-sm">{d.imeiOrSerialNumber}</td>
                    <td className="px-6 py-3 text-sm">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          d.status === "SOLD" || d.status === "PRE_SOLD"
                            ? statusClass(d.status)
                            : "bg-green-50 text-green-700"
                        }`}
                      >
                        {formatStatus(d.status)}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-500">
                      {displayValue(d.currentPurchaseInvoiceNumber)}
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-500">{displayValue(d.currentPurchaseBatchNumber)}</td>
                    <td className="px-6 py-3 text-right">
                      <button onClick={() => setDeleteItemIds([d.id])} className="text-xs text-red-600 hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {batch.quantityProducts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Products Sold in This Batch</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Quantity Sold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batch.quantityProducts.map((q, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm">{q.manufacturer} {q.modelVersion}</td>
                    <td className="px-6 py-3 text-sm text-gray-500">{q.productCategoryName}</td>
                    <td className="px-6 py-3 text-sm">{formatQuantity(q.soldQuantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(deleteReportId || deleteItemIds) && (
        <DeleteImportDialog
          batchType="SALES"
          batchId={batch.batchId}
          reportId={deleteReportId ?? undefined}
          inventoryItemIds={deleteItemIds ?? undefined}
          onClose={() => { setDeleteReportId(null); setDeleteItemIds(null); }}
          onDeleted={handleDeleted}
        />
      )}
    </AppLayout>
  );
}