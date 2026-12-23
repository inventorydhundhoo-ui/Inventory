import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { salesService } from "../services/salesService";
import { Link, useNavigate } from "react-router-dom";
import { tradingPartnerService } from "../services/tradingPartnerService";
import { TransactionSectionNav, SALES_SECTION_ITEMS } from "../components/layout/TransactionSectionNav";
import { WarrantyStatusBadge } from "../components/warranty/WarrantyStatusBadge";
import type { StockShortageRow } from "../types/salesBatch";
import { apiErrorMessage } from "../lib/apiError";
import { withExcelImportProgress } from "../lib/excelImportProgress";

export default function Sales() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const invalidateInvoiceData = () => {
    ["sales-batches", "sales-batch-detail", "sales-import-reports", "dashboard", "inventory-grouped",
      "inventory-devices", "inventory-history-imei", "reports", "global-search", "sales-invoice-lookup"]
      .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };
  const invalidateSalesInvoiceViews = () => {
    ["sales-batch-detail", "sales-import-reports", "dashboard", "inventory-category-summary",
      "inventory-available-devices", "inventory-recent-activity", "device-details",
      "device-complete-history", "reports", "global-search", "sales-invoice-lookup",
      "warranty-monitor", "partner-batches", "sales-return"]
      .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [shortages, setShortages] = useState<StockShortageRow[]>([]);
  const [approvedOversellRows, setApprovedOversellRows] = useState<number[]>([]);
  const [missingWarrantyCount, setMissingWarrantyCount] = useState(0);
  const [lastResult, setLastResult] = useState<{ imported: number; failed: number; batchId: string; batchNumber: string } | null>(null);

  const [reuploadingBatchId, setReuploadingBatchId] = useState<string | null>(null);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [reuploadSummary, setReuploadSummary] = useState<string>("");

  const [editingInvoiceBatchId, setEditingInvoiceBatchId] = useState<string | null>(null);
  const [editInvoiceNumber, setEditInvoiceNumber] = useState("");
  const [editInvoiceDate, setEditInvoiceDate] = useState("");
  const [editInvoiceError, setEditInvoiceError] = useState("");
  const invoiceSubmitLockedRef = useRef(false);
  const [invoiceUpdateSuccess, setInvoiceUpdateSuccess] = useState<string>("");

  const [page, setPage] = useState(0);
  const { data: invoicePage, isLoading, isError, refetch } = useQuery({
    queryKey: ["sales-batches", page],
    queryFn: () => salesService.getPage(page, 50),
  });
  const batches = invoicePage?.content;

  const { data: partners } = useQuery({
    queryKey: ["trading-partners"],
    queryFn: tradingPartnerService.getAll,
  });
  const { data: invoicePreview } = useQuery({
    queryKey: ["sales-invoice-lookup", invoiceNumber.trim()],
    queryFn: () => salesService.lookup(invoiceNumber.trim()),
    enabled: invoiceNumber.trim().length > 1,
  });

  const [importProgress, setImportProgress] = useState("");
  const uploadMutation = useMutation({
    mutationFn: ({ allowOversellRows, allowMissingWarranty }: { allowOversellRows: number[]; allowMissingWarranty: boolean }) =>
      withExcelImportProgress(progressId =>
        salesService.upload(selectedFile!, tradingPartnerId, invoiceNumber, invoiceDate, allowOversellRows, allowMissingWarranty, progressId), setImportProgress),
    onSuccess: (result) => {
      if (result.stockShortages.length > 0) {
        setShortages(result.stockShortages);
        setApprovedOversellRows(result.stockShortages.map((row) => row.rowNumber));
        setError("");
        return;
      }
      if (result.missingWarrantyCount > 0 && !result.batch) {
        setMissingWarrantyCount(result.missingWarrantyCount);
        setError("");
        return;
      }
      invalidateInvoiceData();
      setLastResult({
        imported: result.batch!.importedRecords,
        failed: result.batch!.failedRecords,
        batchId: result.batch!.batchId,
        batchNumber: result.batch!.invoiceNumber ?? result.batch!.batchNumber ?? "Invoice unavailable",
      });
      setShortages([]);
      setApprovedOversellRows([]);
      setMissingWarrantyCount(0);
      setSelectedFile(null);
      setError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (err: unknown) => setError(apiErrorMessage(err, "Upload failed")),
  });

  const updateInvoiceMutation = useMutation({
    mutationFn: ({ batchId, invoice, date }: { batchId: string; invoice: string; date?: string }) =>
      salesService.updateInvoice(batchId, invoice, date),
    onSuccess: (updatedBatch) => {
      queryClient.setQueryData(["sales-batches", page], (current: typeof invoicePage) =>
        current ? { ...current, content: current.content.map((batch) =>
          batch.batchId === updatedBatch.batchId ? { ...batch, ...updatedBatch } : batch) } : current);
      invalidateSalesInvoiceViews();
      setInvoiceUpdateSuccess(
        `Invoice updated to ${updatedBatch.invoiceNumber}. All linked sales, inventory, device history, reports, and search results have been synchronized.`
      );
      setEditingInvoiceBatchId(null);
      setEditInvoiceNumber("");
      setEditInvoiceDate("");
      setEditInvoiceError("");
    },
    onError: (err: unknown) => setEditInvoiceError(apiErrorMessage(err, "Failed to update invoice")),
    onSettled: () => { invoiceSubmitLockedRef.current = false; },
  });

  const handleSaveInvoice = () => {
    const trimmedInvoice = editInvoiceNumber.trim();
    if (!trimmedInvoice) {
      setEditInvoiceError("Invoice number cannot be empty");
      return;
    }
    if (!editingInvoiceBatchId || invoiceSubmitLockedRef.current) return;
    invoiceSubmitLockedRef.current = true;
    setEditInvoiceError("");
    updateInvoiceMutation.mutate({
      batchId: editingInvoiceBatchId,
      invoice: trimmedInvoice,
      date: editInvoiceDate || undefined,
    });
  };

  const [reuploadProgress, setReuploadProgress] = useState("");
  const reuploadMutation = useMutation({
    mutationFn: () => withExcelImportProgress(progressId =>
      salesService.reupload(reuploadingBatchId!, reuploadFile!, progressId), setReuploadProgress),
    onSuccess: (result) => {
      invalidateInvoiceData();
      setReuploadSummary(
        `Matched ${result.totalMatched} · Resolved ${result.resolved} · Still failed ${result.stillFailed}`
      );
      setReuploadingBatchId(null);
      setReuploadFile(null);
    },
  });

  const selectReuploadBatch = (batchId: string | null) => {
    setReuploadingBatchId(batchId);
    setReuploadFile(null);
    reuploadMutation.reset();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !tradingPartnerId || !invoiceDate) {
      setError("Please select a customer, invoice date, and a file");
      return;
    }
    setLastResult(null);
    setShortages([]);
    uploadMutation.mutate({ allowOversellRows: [], allowMissingWarranty: false });
  };

  const handleContinueImport = () => {
    const rowNumbers = shortages.map((s) => s.rowNumber);
    setApprovedOversellRows(rowNumbers);
    uploadMutation.mutate({ allowOversellRows: rowNumbers, allowMissingWarranty: false });
  };

  const handleCancelImport = () => {
    setShortages([]);
    setApprovedOversellRows([]);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const partnerName = (id: string) => partners?.find((p) => p.id === id)?.name ?? id;

  return (
    <AppLayout title="Sales">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Sales</h2>
        <p className="text-gray-500">Manage Excel sales, manual sales and customer returns.</p>
      </div>

      <TransactionSectionNav items={SALES_SECTION_ITEMS} />

      {reuploadSummary && (
        <div className="bg-gray-100 text-gray-800 text-sm px-4 py-3 rounded-lg">
          {reuploadSummary}
        </div>
      )}

      {invoiceUpdateSuccess && (
        <div className="bg-green-50 border border-green-200 text-green-800 text-sm px-4 py-3 rounded-lg flex justify-between items-center">
          <span>{invoiceUpdateSuccess}</span>
          <button onClick={() => setInvoiceUpdateSuccess("")} className="text-green-700 font-semibold ml-4">×</button>
        </div>
      )}

      {missingWarrantyCount > 0 && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="missing-warranty-title">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <h3 id="missing-warranty-title" className="text-xl font-bold text-gray-900">Customer Warranty Missing</h3>
            <p className="mt-3 text-sm text-gray-700">
              Warranty has not been provided for <strong>{missingWarrantyCount} serialized device{missingWarrantyCount === 1 ? "" : "s"}</strong>.
            </p>
            <p className="mt-2 text-sm text-gray-600">If you continue, the sale will be completed and these devices will remain Warranty Pending.</p>
            {uploadMutation.isPending && <p role="status" className="mt-3 text-sm text-gray-600">{importProgress}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setMissingWarrantyCount(0)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold">Go Back</button>
              <button type="button" onClick={() => uploadMutation.mutate({ allowOversellRows: approvedOversellRows, allowMissingWarranty: true })}
                disabled={uploadMutation.isPending} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                Continue Without Warranty
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stock shortage decision panel */}
      {shortages.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 space-y-4">
          <h3 className="font-semibold text-amber-800">
            Stock Shortage — {shortages.length} row(s) exceed available quantity
          </h3>
          <div className="overflow-x-auto bg-white rounded-lg border border-amber-200">
            <table className="w-full min-w-[42rem] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-2">Row</th>
                  <th className="px-4 py-2">Category</th>
                  <th className="px-4 py-2">Model</th>
                  <th className="px-4 py-2">IMEI</th>
                  <th className="px-4 py-2">Requested</th>
                  <th className="px-4 py-2">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {shortages.map((s) => (
                  <tr key={s.rowNumber}>
                    <td className="px-4 py-2">{s.rowNumber}</td>
                    <td className="px-4 py-2">{s.productCategoryName}</td>
                    <td className="px-4 py-2">{s.manufacturer} {s.model}</td>
                    <td className="px-4 py-2 font-mono text-xs">{s.imei ?? "Not Applicable"}</td>
                    <td className="px-4 py-2 font-semibold text-red-600">{s.requestedQuantity}</td>
                    <td className="px-4 py-2">{s.availableQuantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-amber-700">
            Continuing will import these rows now and mark them for stock reconciliation —
            for IMEI rows, the device will auto-complete as SOLD the moment it's purchased.
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleContinueImport}
              disabled={uploadMutation.isPending}
              className="bg-amber-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-amber-700 disabled:opacity-50"
            >
              Continue Import
            </button>
            <button
              onClick={handleCancelImport}
              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50"
            >
              Cancel Import
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload form */}
        <div className="lg:col-span-1">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4"
          >
            <h3 className="font-semibold text-gray-900">Upload Sales Excel</h3>

            {error && (
              <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>
            )}

            {lastResult && (
              <div className="bg-gray-100 text-gray-800 text-sm px-3 py-3 rounded space-y-1">
                <div className="font-semibold">Invoice Batch {lastResult.batchNumber} processed</div>
                <div>{lastResult.imported} imported successfully</div>
                {lastResult.failed > 0 && (
                  <div>
                    {lastResult.failed} failed —{" "}
                    <button
                      type="button"
                      onClick={() => salesService.downloadErrorFile(lastResult.batchId)}
                      className="underline font-medium"
                    >
                      download error file
                    </button>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">Customer *</label>
              <select
                required
                value={tradingPartnerId}
                onChange={(e) => setTradingPartnerId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              >
                <option value="">Select customer...</option>
                {partners?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Sales Invoice Number</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
              <p className="mt-1 text-xs text-gray-500">Leave blank if the sales invoice is not available yet. The system will generate a temporary pending invoice number that you can update later.</p>
              {invoicePreview?.exists && <div className="mt-2 rounded-lg bg-gray-100 p-3 text-xs text-gray-700">
                <strong>{invoicePreview.pendingInvoice ? "Pending invoice batch found." : "Existing invoice batch found."}</strong>
                <div>New records will be added to {invoicePreview.batchNumber}. Current uploaded reports: {invoicePreview.uploadedReports}; total records: {invoicePreview.totalUnits}.</div>
                {invoicePreview.tradingPartnerId !== tradingPartnerId && tradingPartnerId && <div className="mt-1 text-red-700">The selected customer does not match this invoice batch.</div>}
              </div>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Sales Invoice Date *</label>
              <input type="date" required value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Sales Excel *</label>
              <input
                ref={fileInputRef}
                type="file"
                required
                accept=".xlsx,.xls"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={uploadMutation.isPending}
              className="w-full bg-[#111827] text-white rounded-lg py-2 font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {uploadMutation.isPending ? "Uploading..." : "Upload & Import"}
            </button>
            {uploadMutation.isPending && <p role="status" className="text-sm text-gray-600">{importProgress}</p>}

            <button
              type="button"
              onClick={() => salesService.downloadTemplate()}
              className="w-full text-sm text-[#111827] hover:underline"
            >
              Download Excel Template
            </button>
          </form>
        </div>

        {/* Batch history */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Sales Invoice Batches</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Invoice Number</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Customer</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Records</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Sales Invoice Number</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Warranty Status</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoading && (
                    <tr>
                      <td colSpan={6} className="px-6 py-6 text-center text-gray-400">
                        Loading...
                      </td>
                    </tr>
                  )}
                  {!isLoading && batches?.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-6 text-center text-gray-400">
                        No sales invoices yet.
                      </td>
                    </tr>
                  )}
                  {batches?.map((b) => (
                    <tr key={b.batchId} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-mono text-sm font-bold">
                        <Link
                          to={`/sales/batch/${b.batchId}`}
                          className="font-medium text-gray-900 hover:underline"
                        >
                          {b.invoiceNumber ?? b.batchNumber ?? "Invoice unavailable"}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-sm">{partnerName(b.tradingPartnerId)}</td>
                      <td className="px-6 py-4 text-sm">
                        {b.importedRecords} / {b.totalRecords}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {editingInvoiceBatchId === b.batchId ? (
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              placeholder="Actual Sales Invoice Number"
                              aria-label="Sales invoice number"
                              value={editInvoiceNumber}
                              onChange={(e) => setEditInvoiceNumber(e.target.value)}
                              className="border border-gray-300 rounded px-2 py-1 text-xs"
                            />
                            <input
                              type="date"
                              aria-label="Sales invoice date"
                              value={editInvoiceDate}
                              onChange={(e) => setEditInvoiceDate(e.target.value)}
                              className="border border-gray-300 rounded px-2 py-1 text-xs"
                            />
                            {editInvoiceError && <div role="alert" className="text-xs text-red-700">{editInvoiceError}</div>}
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={handleSaveInvoice}
                                disabled={updateInvoiceMutation.isPending}
                                className="text-xs bg-[#111827] text-white px-2 py-1 rounded disabled:opacity-50"
                              >
                                {updateInvoiceMutation.isPending ? "Saving..." : "Save"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingInvoiceBatchId(null);
                                  setEditInvoiceNumber("");
                                  setEditInvoiceDate("");
                                  setEditInvoiceError("");
                                }}
                                disabled={updateInvoiceMutation.isPending}
                                className="text-xs border border-gray-300 px-2 py-1 rounded"
                              >
                                Cancel
                              </button>
                              <Link
                                to={`/sales/returns?batchId=${b.batchId}`}
                                className="text-xs text-[#111827] underline self-center"
                              >
                                Return
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (updateInvoiceMutation.isPending) return;
                              setEditingInvoiceBatchId(b.batchId);
                              setEditInvoiceNumber(b.invoiceNumber ?? b.batchNumber ?? "");
                              setEditInvoiceDate(b.invoiceDate ?? "");
                              setEditInvoiceError("");
                              setInvoiceUpdateSuccess("");
                            }}
                            disabled={updateInvoiceMutation.isPending}
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              b.pendingInvoice
                                ? "bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                                : "bg-green-50 text-green-700 hover:bg-green-100 cursor-pointer"
                            }`}
                          >
                            {b.pendingInvoice ? "Pending Invoice — Update" : b.invoiceNumber}
                          </button>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <WarrantyStatusBadge
                          status={b.warrantyStatus}
                          updatedCount={b.warrantyUpdatedCount}
                          totalCount={b.warrantyTotalCount}
                          durationConfiguredCount={b.warrantyDurationConfiguredCount}
                          onClick={() => navigate(`/sales/batch/${b.batchId}`)}
                          ariaLabel={`Customer warranty status for invoice ${b.invoiceNumber ?? b.batchNumber ?? "unavailable"}`}
                        />                      </td>
                      <td className="px-6 py-4 text-right">
                        {b.failedRecords > 0 ? (
                          <div className="flex flex-col items-end gap-1">
                            <button
                              onClick={() => salesService.downloadErrorFile(b.batchId)}
                              className="text-sm text-red-600 hover:underline"
                            >
                              {b.failedRecords} failed
                            </button>
                            {reuploadingBatchId === b.batchId ? (
                              <div className="flex flex-col items-end gap-1">
                                <input
                                  type="file"
                                  accept=".xlsx,.xls"
                                  aria-label="Corrected Excel file"
                                  disabled={reuploadMutation.isPending}
                                  onChange={(e) => {
                                    setReuploadFile(e.target.files?.[0] ?? null);
                                    reuploadMutation.reset();
                                  }}
                                  className="text-xs"
                                />
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => reuploadMutation.mutate()}
                                    disabled={!reuploadFile || reuploadMutation.isPending}
                                    className="text-xs bg-gray-900 text-white px-2 py-1 rounded disabled:opacity-50"
                                  >
                                    {reuploadMutation.isPending ? "Processing…" : "Submit"}
                                  </button>
                                  {reuploadMutation.isPending && <span role="status">{reuploadProgress}</span>}
                                  <button
                                    onClick={() => selectReuploadBatch(null)}
                                    disabled={reuploadMutation.isPending}
                                    className="text-xs border border-gray-300 px-2 py-1 rounded"
                                  >
                                    Cancel
                                  </button>
                                </div>
                                {reuploadMutation.isError && (
                                  <p role="alert" className="text-xs text-red-700">
                                    {apiErrorMessage(reuploadMutation.error, "Unable to upload the corrected Excel file. Please try again.")}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <button
                                onClick={() => selectReuploadBatch(b.batchId)}
                                disabled={reuploadMutation.isPending}
                                className="text-xs text-[#111827] hover:underline"
                              >
                                Reupload Corrected
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-gray-500">Not Available</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {isError && (
              <button type="button" onClick={() => void refetch()} className="m-4 text-sm underline">
                Could not load invoices. Retry
              </button>
            )}
            {invoicePage && (invoicePage.totalPages > 1 || page > 0) && (
              <div className="flex items-center justify-end gap-3 px-4 py-3 text-sm">
                <button type="button" className="disabled:opacity-40" disabled={page === 0}
                  onClick={() => setPage((previous) => previous - 1)}>Previous</button>
                <span>Page {page + 1} of {invoicePage.totalPages}</span>
                <button type="button" className="disabled:opacity-40" disabled={invoicePage.last}
                  onClick={() => setPage((previous) => previous + 1)}>Next</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
