import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { salesService } from "../services/salesService";
import { Link } from "react-router-dom";
import { tradingPartnerService } from "../services/tradingPartnerService";
import type { StockShortageRow } from "../types/salesBatch";

export default function Sales() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const invalidateInvoiceData = () => {
    ["sales-batches", "sales-batch-detail", "sales-import-reports", "dashboard", "inventory-grouped",
      "inventory-devices", "inventory-history-imei", "reports", "global-search", "sales-invoice-lookup"]
      .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [shortages, setShortages] = useState<StockShortageRow[]>([]);
  const [lastResult, setLastResult] = useState<{ imported: number; failed: number; batchId: string; batchNumber: string } | null>(null);

  const [reuploadingBatchId, setReuploadingBatchId] = useState<string | null>(null);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [reuploadSummary, setReuploadSummary] = useState<string>("");

  const [editingInvoiceBatchId, setEditingInvoiceBatchId] = useState<string | null>(null);
  const [editInvoiceValue, setEditInvoiceValue] = useState("");
  const [invoiceUpdateSuccess, setInvoiceUpdateSuccess] = useState<string>("");

  const { data: batches, isLoading } = useQuery({
    queryKey: ["sales-batches"],
    queryFn: salesService.getAll,
  });

  const { data: partners } = useQuery({
    queryKey: ["trading-partners"],
    queryFn: tradingPartnerService.getAll,
  });
  const { data: invoicePreview } = useQuery({
    queryKey: ["sales-invoice-lookup", invoiceNumber.trim()],
    queryFn: () => salesService.lookup(invoiceNumber.trim()),
    enabled: invoiceNumber.trim().length > 1,
  });

  const uploadMutation = useMutation({
    mutationFn: (allowOversellRows: number[]) =>
      salesService.upload(selectedFile!, tradingPartnerId, invoiceNumber, invoiceDate, allowOversellRows),
    onSuccess: (result) => {
      if (result.stockShortages.length > 0) {
        setShortages(result.stockShortages);
        setError("");
        return;
      }
      invalidateInvoiceData();
      setLastResult({
        imported: result.batch!.importedRecords,
        failed: result.batch!.failedRecords,
        batchId: result.batch!.batchId,
        batchNumber: result.batch!.batchNumber ?? result.batch!.invoiceNumber ?? result.batch!.batchId,
      });
      setShortages([]);
      setSelectedFile(null);
      setError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Upload failed"),
  });

  const updateInvoiceMutation = useMutation({
    mutationFn: () => salesService.updateInvoice(editingInvoiceBatchId!, editInvoiceValue, invoiceDate),
    onSuccess: (updatedBatch) => {
      queryClient.setQueryData(["sales-batches"], (current: any) =>
        Array.isArray(current)
          ? current.map((batch) => (batch.batchId === updatedBatch.batchId ? updatedBatch : batch))
          : current
      );
      invalidateInvoiceData();
      setInvoiceUpdateSuccess(
        `Invoice updated to ${updatedBatch.invoiceNumber}. All linked sales, inventory, device history, reports, and search results have been synchronized.`
      );
      setEditingInvoiceBatchId(null);
      setEditInvoiceValue("");
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to update invoice"),
  });

  const handleSaveInvoice = () => {
    if (!editInvoiceValue.trim()) {
      setError("Invoice number cannot be empty");
      return;
    }
    const confirmed = window.confirm(
      `Replace the pending invoice with "${editInvoiceValue.trim()}"? This will update it everywhere in the application.`
    );
    if (!confirmed) return;
    setError("");
    updateInvoiceMutation.mutate();
  };

  const reuploadMutation = useMutation({
    mutationFn: () => salesService.reupload(reuploadingBatchId!, reuploadFile!),
    onSuccess: (result) => {
      invalidateInvoiceData();
      setReuploadSummary(
        `Matched ${result.totalMatched} · Resolved ${result.resolved} · Still failed ${result.stillFailed}`
      );
      setReuploadingBatchId(null);
      setReuploadFile(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !tradingPartnerId) {
      setError("Please select a trading partner and a file");
      return;
    }
    setLastResult(null);
    setShortages([]);
    uploadMutation.mutate([]);
  };

  const handleContinueImport = () => {
    const rowNumbers = shortages.map((s) => s.rowNumber);
    uploadMutation.mutate(rowNumbers);
  };

  const handleCancelImport = () => {
    setShortages([]);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const partnerName = (id: string) => partners?.find((p) => p.id === id)?.name ?? id;

  return (
    <AppLayout title="Sales">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Sales</h2>
        <p className="text-gray-500">Import sales from customer Excel files.</p>
      </div>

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

      {/* Stock shortage decision panel */}
      {shortages.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 space-y-4">
          <h3 className="font-semibold text-amber-800">
            Stock Shortage — {shortages.length} row(s) exceed available quantity
          </h3>
          <div className="overflow-x-auto bg-white rounded-lg border border-amber-200">
            <table className="w-full text-left border-collapse text-sm">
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
              <label className="block text-sm font-medium mb-1">Invoice Date</label>
              <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)}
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
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Invoice Number</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Customer</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Records</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Sales Invoice Number</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoading && (
                    <tr>
                      <td colSpan={5} className="px-6 py-6 text-center text-gray-400">
                        Loading...
                      </td>
                    </tr>
                  )}
                  {!isLoading && batches?.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-6 text-center text-gray-400">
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
                          {b.batchNumber ?? b.invoiceNumber ?? b.batchId}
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
                              value={editInvoiceValue}
                              onChange={(e) => setEditInvoiceValue(e.target.value)}
                              className="border border-gray-300 rounded px-2 py-1 text-xs"
                            />
                            <div className="flex gap-1">
                              <button
                                onClick={handleSaveInvoice}
                                disabled={updateInvoiceMutation.isPending}
                                className="text-xs bg-[#111827] text-white px-2 py-1 rounded disabled:opacity-50"
                              >
                                {updateInvoiceMutation.isPending ? "Saving..." : "Save"}
                              </button>
                              <button
                                onClick={() => {
                                  setEditingInvoiceBatchId(null);
                                  setEditInvoiceValue("");
                                }}
                                className="text-xs border border-gray-300 px-2 py-1 rounded"
                              >
                                Cancel
                              </button>
                              <Link
                                to={`/sales-return?batchId=${b.batchId}`}
                                className="text-xs text-[#111827] underline self-center"
                              >
                                Return
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              if (!b.pendingInvoice) return;
                              setEditingInvoiceBatchId(b.batchId);
                              setEditInvoiceValue(b.invoiceNumber ?? "");
                              setInvoiceUpdateSuccess("");
                            }}
                            disabled={!b.pendingInvoice}
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              b.pendingInvoice
                                ? "bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                                : "bg-green-50 text-green-700 cursor-default"
                            }`}
                          >
                            {b.pendingInvoice ? "Pending Invoice — Update" : b.invoiceNumber}
                          </button>
                        )}
                      </td>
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
                                  onChange={(e) => setReuploadFile(e.target.files?.[0] ?? null)}
                                  className="text-xs"
                                />
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => reuploadMutation.mutate()}
                                    disabled={!reuploadFile || reuploadMutation.isPending}
                                    className="text-xs bg-gray-900 text-white px-2 py-1 rounded disabled:opacity-50"
                                  >
                                    Submit
                                  </button>
                                  <button
                                    onClick={() => setReuploadingBatchId(null)}
                                    className="text-xs border border-gray-300 px-2 py-1 rounded"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => setReuploadingBatchId(b.batchId)}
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
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
