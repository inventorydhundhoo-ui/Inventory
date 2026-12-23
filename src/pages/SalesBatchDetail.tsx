import { memo, useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { salesService } from "../services/salesService";
import { warrantyService } from "../services/warrantyService";
import { deletionService } from "../services/deletionService";
import { useInvalidateInventoryQueries } from "../hooks/useInvalidateInventoryQueries";
import { DeleteImportDialog } from "../components/deletion/DeleteImportDialog";
import { DeletionSuccessBanner } from "../components/deletion/DeletionSuccessBanner";
import type { DeletionResult } from "../types/deletion";
import { displayValue, formatDate, formatQuantity, formatStatus, statusClass } from "../lib/formatters";
import { CompactBatchHeader } from "../components/batch/CompactBatchHeader";
import { CollapsibleSection } from "../components/common/CollapsibleSection";
import { UploadsHistoryTable } from "../components/batch/UploadsHistoryTable";
import { WarrantySummaryBar } from "../components/warranty/WarrantySummaryBar";
import { SalesWarrantyEditorModal } from "../components/warranty/SalesWarrantyEditorModal";
import { RelatedInvoiceLink } from "../components/batch/RelatedInvoiceLink";
import { apiErrorMessage } from "../lib/apiError";
import { useBatchDevices } from "../hooks/useBatchDevices";
import { BatchDevicesProgress } from "../components/batch/BatchDevicesProgress";
import { BatchDevicePagination } from "../components/batch/BatchDevicePagination";

export default function SalesBatchDetail() {
  const { batchId } = useParams<{ batchId: string }>();
  return <SalesBatchDetailContent key={batchId} batchId={batchId} />;
}

function SalesBatchDetailContent({ batchId }: { batchId?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const highlightImei = searchParams.get("highlight");

  const { data: summary, isLoading, isError, refetch: refetchSummary } = useQuery({
    queryKey: ["sales-batch-detail", batchId],
    queryFn: () => salesService.getBatchDetail(batchId!),
    enabled: !!batchId,
  });
  const devicePages = useBatchDevices(["sales-batch-detail", batchId], summary, salesService.getBatchDevices, highlightImei);
  const batch = summary && { ...summary, devices: devicePages.devices };
  const warranty = useQuery({
    queryKey: ["sales-batch-detail", batchId, "warranty", summary?.batchId],
    queryFn: ({ signal }) => salesService.getBatchWarranty(summary!.batchId, signal),
    enabled: summary?.deviceCount != null && summary.warrantyCompletion == null,
  });
  const warrantyStatus = warranty.data ?? summary?.warrantyCompletion;
  const { data: reports = [], isSuccess: reportsLoaded, isLoading: reportsLoading,
    isError: reportsFailed, refetch: refetchReports } = useQuery({
    queryKey: ["sales-import-reports", batchId],
    queryFn: () => salesService.getImportReports(batchId!), enabled: !!batchId,
  });

  const historyState = { loading: reportsLoading, failed: reportsFailed, retry: () => void refetchReports() };
  const exportMutation = useMutation({ mutationFn: salesService.exportBatchDetail });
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
  const customerStartDateMutation = useMutation({
    mutationFn: ({ startDate, remark }: { startDate: string; remark?: string }) =>
      warrantyService.setCustomerWarrantyStartDateForBatch(batchId!, startDate, remark),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-batch-detail", batchId] });
      queryClient.invalidateQueries({ queryKey: ["sales-batches"] });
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

  const toggleSelectAll = () => {
    if (!batch) return;
    setSelectedIds((prev) =>
      prev.size === batch.devices.length ? new Set() : new Set(batch.devices.map((d) => d.id))
    );
  };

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
      <AppLayout title="Sales Invoice Information">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load the sales invoice information.
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Batch Information">
      <CompactBatchHeader
        backTo="/sales"
        backLabel="Sales"
        batchTypeLabel="Sales"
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
          { label: "Customer", value: displayValue(batch.tradingPartnerName) },
          { label: "Invoice Date", value: formatDate(batch.invoiceDate) },
          { label: "Invoice No.", value: displayValue(batch.invoiceNumber, "Pending") },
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
          {emptyInvoiceError && <div className="text-xs text-red-700">{emptyInvoiceError}</div>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                if (emptyInvoiceDeleting) return;
                setEmptyInvoiceDeleting(true);
                setEmptyInvoiceError(null);
                try {
                  await deletionService.deleteEmptyInvoice("SALES", batch.batchId, emptyInvoiceConfirmText.trim());
                  setEmptyInvoicePrompt(false);
                  queryClient.removeQueries({ queryKey: ["sales-batch-detail", batch.batchId] });
                  queryClient.invalidateQueries({ queryKey: ["sales-batches"] });
                  refreshAll();
                  navigate("/sales", { replace: true });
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
          title="Customer Warranty"
          status={warrantyStatus}
          warrantyType="CUSTOMER"
          invoiceNumber={batch.invoiceNumber}
          partnerName={batch.tradingPartnerName}
          warrantyReports={warrantyReports}
          historyState={historyState}
          currentBatchNumber={batch.batchNumber}
          onEditWarrantyOnline={() => setWarrantyEditorOpen(true)}
          onSaveStartDate={(startDate, remark) => customerStartDateMutation.mutateAsync({ startDate, remark })}
        /> : warranty.isError ? (
          <button type="button" className="text-sm underline" onClick={() => void warranty.refetch()}>
            Retry loading warranty information
          </button>
        ) : <div role="status" className="text-sm text-gray-500">Loading warranty information…</div>}
      </div>

      {warrantyEditorOpen && (
        <SalesWarrantyEditorModal batchId={batch.batchId} onClose={() => setWarrantyEditorOpen(false)} />
      )}

      <CollapsibleSection title={reportsLoaded ? `Sales Uploads (${normalReports.length})` : "Sales Uploads"}>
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

      <BatchDevicesProgress loaded={batch.devices.length} total={devicePages.total}
        complete={devicePages.complete} failed={devicePages.failed}
        onRetry={() => { void refetchSummary(); void devicePages.retry(); }} />
      {batch.devices.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-semibold text-gray-900">Devices Sold in This Batch</h3>
            {selectedIds.size > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-xs text-gray-500">{selectedIds.size} selected</span>
                <button
                  onClick={() => setDeleteItemIds(Array.from(selectedIds))}
                  className="text-xs bg-red-600 text-white px-3 py-1.5 rounded font-semibold hover:bg-red-700 self-start sm:self-auto"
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
                    <input type="checkbox" aria-label="Select all devices" disabled={!devicePages.complete}
                      checked={selectedIds.size === batch.devices.length} onChange={toggleSelectAll} />
                  </th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Manufacturer</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI/Serial Number</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Purchase Invoice</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {devicePages.visibleDevices.map((d) => (
                  <DeviceRow key={d.id} d={d} selected={selectedIds.has(d.id)}
                    highlighted={d.imeiOrSerialNumber === highlightImei} onToggle={toggleSelected} onDelete={setDeleteItemIds} />
                ))}
              </tbody>
            </table>
          </div>
          <BatchDevicePagination pages={devicePages} />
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

const DeviceRow = memo(function DeviceRow({ d, selected, highlighted, onToggle, onDelete }: {
  d: import("../types/batchDetail").BatchDeviceRow;
  selected: boolean;
  highlighted: boolean;
  onToggle: (id: string) => void;
  onDelete: (ids: string[]) => void;
}) {
  const highlightRow = useCallback((element: HTMLTableRowElement | null) => {
    element?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);
  return (
    <tr
      ref={highlighted ? highlightRow : undefined}
      className={`hover:bg-gray-50 ${highlighted ? "bg-amber-50 ring-1 ring-amber-300" : ""}`}
    >
    <td className="px-4 py-3">
      <input type="checkbox" checked={selected} onChange={() => onToggle(d.id)} />
    </td>
    <td className="px-6 py-3 text-sm text-gray-500">{d.productCategoryName}</td>
    <td className="px-6 py-3 text-sm">{displayValue(d.manufacturer)}</td>
    <td className="px-6 py-3 text-sm">{displayValue(d.modelVersion)}</td>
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
    <td className="px-6 py-3 text-sm">
      <RelatedInvoiceLink
        batchType="purchase"
        batchId={d.purchaseBatchId}
        invoiceNumber={d.currentPurchaseInvoiceNumber}
      />
    </td>
    <td className="px-6 py-3 text-right">
      <button onClick={() => onDelete([d.id])} className="text-xs text-red-600 hover:underline">
        Delete
      </button>
    </td>
  </tr>
  );
});
