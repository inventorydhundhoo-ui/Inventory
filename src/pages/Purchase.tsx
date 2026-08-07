import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { purchaseService } from "../services/purchaseService";
import { tradingPartnerService } from "../services/tradingPartnerService";
import { Link } from "react-router-dom";

export default function Purchase() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const invalidateInvoiceData = () => {
    ["purchase-batches", "batch-detail", "purchase-import-reports", "dashboard", "inventory-grouped",
      "inventory-devices", "inventory-history-imei", "reports", "global-search", "purchase-invoice-lookup"]
      .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [error, setError] = useState("");
  const [lastResult, setLastResult] = useState<{ imported: number; failed: number; batchId: string; batchNumber: string } | null>(null);

  const [editingInvoiceBatchId, setEditingInvoiceBatchId] = useState<string | null>(null);
  const [editInvoiceValue, setEditInvoiceValue] = useState("");

  const [reuploadingBatchId, setReuploadingBatchId] = useState<string | null>(null);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [reuploadSummary, setReuploadSummary] = useState<string>("");

  const { data: batches, isLoading } = useQuery({
    queryKey: ["purchase-batches"],
    queryFn: purchaseService.getAll,
  });

  const { data: partners } = useQuery({
    queryKey: ["trading-partners"],
    queryFn: tradingPartnerService.getAll,
  });
  const { data: invoicePreview } = useQuery({
    queryKey: ["purchase-invoice-lookup", invoiceNumber.trim()],
    queryFn: () => purchaseService.lookup(invoiceNumber.trim()),
    enabled: invoiceNumber.trim().length > 1,
  });

  const uploadMutation = useMutation({
    mutationFn: () => purchaseService.upload(selectedFile!, tradingPartnerId, invoiceNumber, invoiceDate),
    onSuccess: (batch) => {
      invalidateInvoiceData();
      setLastResult({
        imported: batch.importedRecords,
        failed: batch.failedRecords,
        batchId: batch.batchId,
        batchNumber: batch.batchNumber ?? batch.invoiceNumber ?? batch.batchId,
      });
      setSelectedFile(null);
      setInvoiceNumber("");
      setInvoiceDate("");
      setError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Upload failed"),
  });

  const updateInvoiceMutation = useMutation({
    mutationFn: () => purchaseService.updateInvoice(editingInvoiceBatchId!, editInvoiceValue, invoiceDate),
    onSuccess: (updatedBatch) => {
      queryClient.setQueryData(["purchase-batches"], (current: any) =>
        Array.isArray(current) ? current.map((batch) => batch.batchId === updatedBatch.batchId ? updatedBatch : batch) : current);
      invalidateInvoiceData();
      setEditingInvoiceBatchId(null);
      setEditInvoiceValue("");
    },
  });

  const reuploadMutation = useMutation({
    mutationFn: () => purchaseService.reupload(reuploadingBatchId!, reuploadFile!),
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
    uploadMutation.mutate();
  };

  const partnerName = (id: string) => partners?.find((p) => p.id === id)?.name ?? id;

  return (
    <AppLayout title="Purchase">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Purchase</h2>
        <p className="text-gray-500">Import stock from supplier Excel files.</p>
      </div>

      {reuploadSummary && (
        <div className="bg-gray-100 text-gray-800 text-sm px-4 py-3 rounded-lg">
          {reuploadSummary}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload form */}
        <div className="lg:col-span-1">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4"
          >
            <h3 className="font-semibold text-gray-900">Upload Purchase Excel</h3>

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
                      onClick={() => purchaseService.downloadErrorFile(lastResult.batchId)}
                      className="underline font-medium"
                    >
                      download error file
                    </button>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">Supplier *</label>
              <select
                required
                value={tradingPartnerId}
                onChange={(e) => setTradingPartnerId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              >
                <option value="">Select supplier...</option>
                {partners?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Purchase Excel *</label>
              <input
                ref={fileInputRef}
                type="file"
                required
                accept=".xlsx,.xls"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Purchase Invoice Number <span className="text-gray-400 font-normal">(if available)</span>
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
              <p className="mt-1 text-xs text-gray-500">Leave blank if the supplier invoice is not available. The system will generate a temporary pending invoice number.</p>
              {invoicePreview?.exists && <div className="mt-2 rounded-lg bg-gray-100 p-3 text-xs text-gray-700">
                <strong>{invoicePreview.pendingInvoice ? "Pending invoice batch found." : "Existing invoice batch found."}</strong>
                <div>New records will be added to {invoicePreview.batchNumber}. Current uploaded reports: {invoicePreview.uploadedReports}; total records: {invoicePreview.totalUnits}.</div>
                {invoicePreview.tradingPartnerId !== tradingPartnerId && tradingPartnerId && <div className="mt-1 text-red-700">The selected supplier does not match this invoice batch.</div>}
              </div>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Invoice Date</label>
              <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2" />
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
              onClick={() => purchaseService.downloadTemplate()}
              className="w-full text-sm text-[#000000] hover:underline"
            >
              Download Excel Template
            </button>
          </form>
        </div>

        {/* Batch history */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Purchase Invoice Batches</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Invoice Number</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Supplier</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Records</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Purchase Invoice Number</th>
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
                        No purchase invoices yet.
                      </td>
                    </tr>
                  )}
                  {batches?.map((b) => (
                    <tr key={b.batchId} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-mono text-sm font-bold">
                        <Link
                          to={`/purchase/batch/${b.batchId}`}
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
                              placeholder="Purchase Invoice Number"
                              value={editInvoiceValue}
                              onChange={(e) => setEditInvoiceValue(e.target.value)}
                              className="border border-gray-300 rounded px-2 py-1 text-xs"
                            />
                            <div className="flex gap-1">
                              <button
                                onClick={() => updateInvoiceMutation.mutate()}
                                disabled={updateInvoiceMutation.isPending}
                                className="text-xs bg-[#000000] text-white px-2 py-1 rounded disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingInvoiceBatchId(null)}
                                className="text-xs border border-gray-300 px-2 py-1 rounded"
                              >
                                Cancel
                              </button>
                              <Link
                                to={`/purchase-return?batchId=${b.batchId}`}
                                className="text-xs text-[#111827] underline"
                              >
                                Return
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingInvoiceBatchId(b.batchId);
                              setEditInvoiceValue(b.invoiceNumber ?? "");
                            }}
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              b.invoiceStatus === "INVOICE_AVAILABLE" || b.invoiceStatus === "UPLOADED"
                                ? "bg-green-50 text-green-700 hover:bg-green-100"
                                : "bg-amber-50 text-amber-700 hover:bg-amber-100"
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
                              onClick={() => purchaseService.downloadErrorFile(b.batchId)}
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
                                    className="text-xs bg-[#000000] text-white px-2 py-1 rounded disabled:opacity-50"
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
                                className="text-xs font-medium text-gray-900 hover:underline"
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
