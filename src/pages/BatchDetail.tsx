import { memo, useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { purchaseService } from "../services/purchaseService";
import { warrantyService } from "../services/warrantyService";
import { deletionService } from "../services/deletionService";
import { useInvalidateInventoryQueries } from "../hooks/useInvalidateInventoryQueries";
import { DeleteImportDialog } from "../components/deletion/DeleteImportDialog";
import { DeletionSuccessBanner } from "../components/deletion/DeletionSuccessBanner";
import { QuantityDeleteDialog } from "../components/deletion/QuantityDeleteDialog";
import type { DeletionResult } from "../types/deletion";
import { displayValue, formatDate, formatQuantity, formatStatus, statusClass } from "../lib/formatters";
import { CompactBatchHeader } from "../components/batch/CompactBatchHeader";
import { CollapsibleSection } from "../components/common/CollapsibleSection";
import { UploadsHistoryTable } from "../components/batch/UploadsHistoryTable";
import { WarrantySummaryBar } from "../components/warranty/WarrantySummaryBar";
import { PurchaseWarrantyEditorModal } from "../components/warranty/PurchaseWarrantyEditorModal";
import { RelatedInvoiceLink } from "../components/batch/RelatedInvoiceLink";
import { apiErrorMessage } from "../lib/apiError";
import { useBatchDevices } from "../hooks/useBatchDevices";
import { BatchDevicesProgress } from "../components/batch/BatchDevicesProgress";
import { BatchDevicePagination } from "../components/batch/BatchDevicePagination";

export default function BatchDetail() {
  const { batchId } = useParams<{ batchId: string }>();
  return <BatchDetailContent key={batchId} batchId={batchId} />;
}

function BatchDetailContent({ batchId }: { batchId?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: summary, isLoading, isError, refetch: refetchSummary } = useQuery({
    queryKey: ["batch-detail", batchId],
    queryFn: () => purchaseService.getBatchDetail(batchId!),
    enabled: !!batchId,
  });
  const devicePages = useBatchDevices(["batch-detail", batchId], summary, purchaseService.getBatchDevices);
  const batch = summary && { ...summary, devices: devicePages.devices };
  const warranty = useQuery({
    queryKey: ["batch-detail", batchId, "warranty", summary?.batchId],
    queryFn: ({ signal }) => purchaseService.getBatchWarranty(summary!.batchId, signal),
    enabled: summary?.deviceCount != null && summary.warrantyCompletion == null,
  });
  const warrantyStatus = warranty.data ?? summary?.warrantyCompletion;
  const { data: reports = [], isSuccess: reportsLoaded, isLoading: reportsLoading,
    isError: reportsFailed, refetch: refetchReports } = useQuery({
    queryKey: ["purchase-import-reports", batchId],
    queryFn: () => purchaseService.getImportReports(batchId!), enabled: !!batchId,
  });

  const historyState = { loading: reportsLoading, failed: reportsFailed, retry: () => void refetchReports() };
  const exportMutation = useMutation({ mutationFn: purchaseService.exportBatchDetail });
  const [deleteReportId, setDeleteReportId] = useState<string | null>(null);
  const [deleteItemIds, setDeleteItemIds] = useState<string[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [successResult, setSuccessResult] = useState<DeletionResult | null>(null);
  const [emptyInvoicePrompt, setEmptyInvoicePrompt] = useState(false);
  const [emptyInvoiceConfirmText, setEmptyInvoiceConfirmText] = useState("");
  const [emptyInvoiceDeleting, setEmptyInvoiceDeleting] = useState(false);
  const [emptyInvoiceError, setEmptyInvoiceError] = useState<string | null>(null);
  const [warrantyEditorOpen, setWarrantyEditorOpen] = useState(false);

  const refreshAll = useInvalidateInventoryQueries();

  // Scoped invalidation only (never the full inventory refresh) — this can affect every
  // device on the invoice plus Report -> Warranty and Device History's pending/complete counts.
  const supplierStartDateMutation = useMutation({
    mutationFn: ({ startDate, remark }: { startDate: string; remark?: string }) =>
      warrantyService.setSupplierWarrantyStartDateForBatch(batchId!, startDate, remark),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-detail", batchId] });
      queryClient.invalidateQueries({ queryKey: ["purchase-batches"] });
      queryClient.invalidateQueries({ queryKey: ["warranty-monitor"] });
      queryClient.invalidateQueries({ queryKey: ["device-warranty-history"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const handleDeleted = (result: DeletionResult, emptyInvoice: boolean) => {
    setDeleteReportId(null);
    setDeleteItemIds(null);
    setSelectedIds(new Set());
    setSuccessResult(result);
    refreshAll();
    if (emptyInvoice) setEmptyInvoicePrompt(true);
  };

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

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

  // Split by the reliable backend importType field — WARRANTY_UPDATE never mixes with
  // normal Purchase uploads (ORIGINAL_IMPORT / ADDITIONAL_IMPORT / DIRECT_ENTRY / ERROR_REUPLOAD / PURCHASE_RETURN).
  const warrantyReports = reports.filter((r) => r.importType === "WARRANTY_UPDATE");
  const normalReports = reports.filter((r) => r.importType !== "WARRANTY_UPDATE");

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
      <CompactBatchHeader
        backTo="/purchase"
        backLabel="Purchase"
        batchTypeLabel="Purchase"
        batchNumber={batch.batchNumber}
        invoiceStatus={batch.invoiceStatus}
        actions={
          <>
            {reportsLoaded && normalReports.length === 0 && batch.importedRecords === 0 && !emptyInvoicePrompt && (
              <button type="button" onClick={() => {
                setEmptyInvoiceConfirmText("");
                setEmptyInvoicePrompt(true);
              }} className="text-sm font-medium text-red-700 hover:underline">
                Delete empty invoice
              </button>
            )}
            <button type="button" onClick={() => exportMutation.mutate(batch.batchId)}
              disabled={exportMutation.isPending} className="btn-primary text-sm disabled:opacity-50">
              {exportMutation.isPending ? "Exporting…" : "Export Excel"}
            </button>
          </>
        }
        metaItems={[
          { label: "Supplier", value: displayValue(batch.tradingPartnerName) },
          { label: "Invoice Date", value: formatDate(batch.invoiceDate) },
          // Invoice No. intentionally omitted here — INVOICE = BATCH, and it's already
          // shown once in the header title above. Only surface it if it genuinely
          // diverges from the batch identifier (e.g. a pending/legacy record).
          ...(batch.invoiceNumber && batch.invoiceNumber !== batch.batchNumber
            ? [{ label: "Invoice No.", value: displayValue(batch.invoiceNumber, "Pending") }]
            : []),
          { label: "Total", value: batch.totalRecords },
          { label: "Successful", value: <span className="text-green-700">{batch.importedRecords}</span> },
          { label: "Failed", value: <span className="text-red-600">{batch.failedRecords}</span> },
          { label: "Uploaded By", value: displayValue(batch.uploadedBy) },
        ]}
      />

      {exportMutation.isError && (
        <p role="alert" className="text-sm text-red-700">{apiErrorMessage(exportMutation.error, "Unable to export this invoice. Please try again.")}</p>
      )}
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
          {emptyInvoiceError && <div className="text-xs text-red-700">{emptyInvoiceError}</div>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                if (emptyInvoiceDeleting) return;
                setEmptyInvoiceDeleting(true);
                setEmptyInvoiceError(null);
                try {
                  await deletionService.deleteEmptyInvoice("PURCHASE", batch.batchId, emptyInvoiceConfirmText.trim());
                  setEmptyInvoicePrompt(false);
                  queryClient.removeQueries({ queryKey: ["batch-detail", batch.batchId] });
                  queryClient.invalidateQueries({ queryKey: ["purchase-batches"] });
                  refreshAll();
                  navigate("/purchase", { replace: true });
                } catch (err) {
                  setEmptyInvoiceError(apiErrorMessage(err, "Failed to delete the empty invoice."));
                } finally {
                  setEmptyInvoiceDeleting(false);
                }
              }}
              disabled={emptyInvoiceConfirmText.trim() !== "DELETE" || emptyInvoiceDeleting}
              className="text-xs bg-red-600 text-white px-3 py-1.5 rounded disabled:opacity-40"
            >
              {emptyInvoiceDeleting ? "Deleting..." : "Delete Empty Invoice"}
            </button>
            <button
              onClick={() => { setEmptyInvoicePrompt(false); setEmptyInvoiceError(null); }}
              disabled={emptyInvoiceDeleting}
              className="text-xs border border-gray-300 px-3 py-1.5 rounded disabled:opacity-40"
            >
              Keep It
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {warrantyStatus ? <WarrantySummaryBar
          title="Supplier Warranty"
          status={warrantyStatus}
          warrantyType="SUPPLIER"
          invoiceNumber={batch.invoiceNumber}
          partnerName={batch.tradingPartnerName}
          warrantyReports={warrantyReports}
          historyState={historyState}
          currentBatchNumber={batch.batchNumber}
          onEditWarrantyOnline={() => setWarrantyEditorOpen(true)}
          onSaveStartDate={(startDate, remark) => supplierStartDateMutation.mutateAsync({ startDate, remark })}
        /> : warranty.isError ? (
          <button type="button" className="text-sm underline" onClick={() => void warranty.refetch()}>
            Retry loading warranty information
          </button>
        ) : <div role="status" className="text-sm text-gray-500">Loading warranty information…</div>}
      </div>

      {warrantyEditorOpen && (
        <PurchaseWarrantyEditorModal batchId={batch.batchId} onClose={() => setWarrantyEditorOpen(false)} />
      )}

      <CollapsibleSection title={reportsLoaded ? `Purchase Uploads (${normalReports.length})` : "Purchase Uploads"}>
        {batch.importedRecords === 0 && normalReports.length > 0 && (
          <p className="mb-2 text-sm text-gray-600">Delete the remaining uploads to delete this empty invoice.</p>
        )}
        <UploadsHistoryTable
          reports={normalReports}
          historyState={historyState}
          currentBatchNumber={batch.batchNumber}
          variant="normal"
          onDeleteReport={(id) => setDeleteReportId(id)}
        />
      </CollapsibleSection>

      {(batch.remark || (batch.previousReferences?.length ?? 0) > 0) && (
        <div className="text-xs text-gray-600 px-1 space-y-1">
          {batch.remark && <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">{batch.remark}</div>}
          {(batch.previousReferences?.length ?? 0) > 0 && (
            <div>Previous references: {batch.previousReferences.join(", ")}</div>
          )}
        </div>
      )}

      {/* Serialized devices */}
      <BatchDevicesProgress loaded={batch.devices.length} total={devicePages.total}
        complete={devicePages.complete} failed={devicePages.failed}
        onRetry={() => { void refetchSummary(); void devicePages.retry(); }} />
      {batch.devices.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-semibold text-gray-900">Devices in This Batch</h3>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              {selectedIds.size > 0 && (
                <span className="text-xs text-gray-500">
                  {selectedIds.size} deletable products selected
                  {soldDeviceCount > 0 && ` · ${soldDeviceCount} sold products excluded`}
                </span>
              )}
              {selectedIds.size > 0 && (
                <button
                  onClick={() => setDeleteItemIds(Array.from(selectedIds))}
                  className="text-xs bg-red-600 text-white px-3 py-1.5 rounded font-semibold hover:bg-red-700 self-start sm:self-auto"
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
                      aria-label="Select all eligible devices"
                      disabled={!devicePages.complete}
                      checked={selectedIds.size === deletableDevices.length && deletableDevices.length > 0}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Manufacturer</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI/Serial Number</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Sales Invoice</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {devicePages.visibleDevices.map((d) => (
                  <DeviceRow key={d.id} d={d} selected={selectedIds.has(d.id)}
                    onToggle={toggleSelected} onDelete={setDeleteItemIds} />
                ))}
              </tbody>
            </table>
          </div>
          <BatchDevicePagination pages={devicePages} />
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

const DeviceRow = memo(function DeviceRow({ d, selected, onToggle, onDelete }: {
  d: import("../types/batchDetail").BatchDeviceRow;
  selected: boolean;
  onToggle: (id: string) => void;
  onDelete: (ids: string[]) => void;
}) {
  const sold = d.status !== "AVAILABLE";
  return (
    <tr className={`hover:bg-gray-50 ${sold ? "opacity-70" : ""}`}>
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={selected}
          disabled={sold}
          title={sold ? "This product is sold. Delete its Sales transaction first." : undefined}
          onChange={() => onToggle(d.id)}
        />
      </td>
      <td className="px-6 py-3 text-sm text-gray-500">{d.productCategoryName}</td>
      <td className="px-6 py-3 text-sm">{displayValue(d.manufacturer)}</td>
      <td className="px-6 py-3 text-sm">{displayValue(d.modelVersion)}</td>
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
      <td className="px-6 py-3 text-sm">
        <RelatedInvoiceLink
          batchType="sales"
          batchId={d.salesBatchId}
          invoiceNumber={d.currentSalesInvoiceNumber}
        />
      </td>
      <td className="px-6 py-3 text-right">
        {sold ? (
          <span
            title="This product is sold. Delete its Sales transaction first."
            className="text-xs text-gray-400 inline-flex items-center gap-1 cursor-not-allowed"
          >
            🔒 Delete
          </span>
        ) : (
          <button onClick={() => onDelete([d.id])} className="text-xs text-red-600 hover:underline">
            Delete
          </button>
        )}
      </td>
    </tr>
  );
});
