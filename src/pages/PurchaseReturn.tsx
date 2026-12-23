import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { TransactionSectionNav, PURCHASE_SECTION_ITEMS } from "../components/layout/TransactionSectionNav";
import { purchaseReturnService } from "../services/purchaseReturnService";
import { useInvalidateInventoryQueries } from "../hooks/useInvalidateInventoryQueries";
import type { EligibleReturnItem } from "../types/returns";
import type { PurchaseBatch } from "../types/purchaseBatch";
import { ReturnEventsPanel } from "../components/returns/ReturnEventsPanel";
import { apiErrorMessage } from "../lib/apiError";
import { useOptionalAuth } from "../context/AuthContext";

type Tab = "manual" | "excel" | "batch";
const REASONS = ["DEFECTIVE", "EXCESS_STOCK", "WRONG_ITEM", "OTHER"];

export default function PurchaseReturnPage() {
  const { user } = useOptionalAuth() ?? { user: null };
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get("method") as Tab) || "manual");
  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [batchId, setBatchId] = useState(params.get("batchId") || "");

  const { data: partners } = useQuery({ queryKey: ["purchase-return", "eligible-partners"], queryFn: purchaseReturnService.eligiblePartners, enabled: tab !== "batch" });
  const { data: invoices } = useQuery({
    queryKey: ["purchase-return", "eligible-invoices", tradingPartnerId],
    queryFn: () => purchaseReturnService.eligibleInvoices(tradingPartnerId),
    enabled: tab !== "batch" && !!tradingPartnerId,
  });
  const { data: items } = useQuery({
    queryKey: ["returnable-purchase-items", batchId],
    queryFn: () => purchaseReturnService.eligibleItems(batchId),
    enabled: tab === "manual" && !!batchId,
  });

  return (
    <AppLayout title="Purchase Return">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Purchase</h2>
        <p className="text-gray-500">Manage purchases, manual stock entries and supplier returns.</p>
      </div>

      <TransactionSectionNav items={PURCHASE_SECTION_ITEMS} />

      <div className="flex gap-2 border-b border-gray-200">
        {(["manual", "batch", "excel"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px ${
              tab === t ? "border-[#111827] text-[#111827]" : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-10 xl:grid-cols-[minmax(0,3fr)_minmax(480px,3fr)]">
       <div className="min-w-0 space-y-4">
        {tab !== "batch" ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Supplier *</label>
            <select
              value={tradingPartnerId}
              onChange={(e) => { setTradingPartnerId(e.target.value); setBatchId(""); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            >
              <option value="">Select supplier...</option>
              {partners?.map((p) => <option key={p.tradingPartnerId} value={p.tradingPartnerId}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Invoice *</label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              disabled={!tradingPartnerId}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50"
            >
              <option value="">Select invoice...</option>
              {invoices?.map((inv) => (
                <option key={inv.batchId} value={inv.batchId}>
                  {inv.invoiceNumber || inv.batchNumber} ({inv.eligibleSerializedCount + inv.eligibleQuantityUnits} eligible)
                </option>
              ))}
            </select>
          </div>
        </div> : null}

        {tab === "manual" && <ManualPanel key={batchId} batchId={batchId} items={items} />}
        {tab === "batch" && <BatchPanel />}
        {tab === "excel" && <ExcelPanel batchId={batchId} />}
       </div>
       <ReturnEventsPanel kind="purchase" organizationName={user?.organizationName} />
      </div>
    </AppLayout>
  );
}

function noteFields(
  reason: string, setReason: (v: string) => void,
  debitNoteNumber: string, setDebitNoteNumber: (v: string) => void,
  supplierCreditNoteNumber: string, setSupplierCreditNoteNumber: (v: string) => void,
  remark: string, setRemark: (v: string) => void
) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label className="block text-sm font-medium mb-1">Reason</label>
        <select value={reason} onChange={(e) => setReason(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]">
          {REASONS.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Debit Note Number</label>
        <input value={debitNoteNumber} onChange={(e) => setDebitNoteNumber(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Supplier Credit Note Number</label>
        <input value={supplierCreditNoteNumber} onChange={(e) => setSupplierCreditNoteNumber(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Remark</label>
        <input value={remark} onChange={(e) => setRemark(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
      </div>
    </div>
  );
}

export function ManualPanel({ batchId, items }: { batchId: string; items?: EligibleReturnItem[] }) {
  const [reason, setReason] = useState("DEFECTIVE");
  const [debitNoteNumber, setDebitNoteNumber] = useState("");
  const [supplierCreditNoteNumber, setSupplierCreditNoteNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [lines, setLines] = useState<{ item: EligibleReturnItem; quantity: number }[]>([]);
  const [error, setError] = useState("");
  const invalidateInventory = useInvalidateInventoryQueries();
  const [result, setResult] = useState<PurchaseBatch | null>(null);

  const submit = useMutation({
    mutationFn: () => purchaseReturnService.createManual({
      batchId, reason, debitNoteNumber: debitNoteNumber || undefined,
      supplierCreditNoteNumber: supplierCreditNoteNumber || undefined, remark: remark || undefined,
      lines: lines.map((l) => ({ inventoryItemId: l.item.inventoryItemId, quantity: l.quantity })),
    }),
    onSuccess: (data) => {
      invalidateInventory();
      setResult(data); setLines([]); setError("");
    },
    onError: (error: unknown) => setError(apiErrorMessage(error, "Failed to record the return")),
  });

  const available = (items ?? []).filter((it) => !lines.some((l) => l.item.inventoryItemId === it.inventoryItemId));

  return (
    <div className="space-y-4">
      {noteFields(reason, setReason, debitNoteNumber, setDebitNoteNumber, supplierCreditNoteNumber, setSupplierCreditNoteNumber, remark, setRemark)}
      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {result && <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg">✅ Return recorded on invoice {result.invoiceNumber || result.batchId}</div>}

      {!batchId ? (
        <div className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg px-3 py-2">Select a supplier and invoice first</div>
      ) : (
        <>
          <select
            aria-label="Item to return"
            onChange={(e) => { const it = available.find((a) => a.inventoryItemId === e.target.value); if (it) setLines((p) => [...p, { item: it, quantity: 1 }]); e.target.value = ""; }}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
          >
            <option value="">Add item to return...</option>
            {available.map((it) => (
              <option key={it.inventoryItemId} value={it.inventoryItemId}>
                {it.manufacturer} {it.modelVersion}{it.imeiOrSerialNumber ? ` — IMEI ${it.imeiOrSerialNumber}` : ` (${it.eligibleQuantity} eligible)`}
              </option>
            ))}
          </select>

          {lines.map((line, i) => (
            <div key={line.item.inventoryItemId} className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-gray-900 truncate">
                  {line.item.manufacturer} {line.item.modelVersion}
                  {line.item.imeiOrSerialNumber && <span className="text-gray-400 font-normal"> — IMEI {line.item.imeiOrSerialNumber}</span>}
                </div>
                <div className="text-xs text-gray-500">{line.item.productCategoryName}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {!line.item.imeiOrSerialNumber && (
                  <input type="number" min={1} max={line.item.eligibleQuantity} value={line.quantity}
                    onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, quantity: Number(e.target.value) } : l)))}
                    className="w-20 border border-gray-300 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
                )}
                <button onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="text-xs text-red-600 hover:underline">Remove</button>
              </div>
            </div>
          ))}

          <button onClick={() => { setResult(null); submit.mutate(); }} disabled={lines.length === 0 || submit.isPending || lines.some(({ item, quantity }) =>
              !Number.isInteger(quantity) || quantity < 1 || quantity > item.eligibleQuantity)}
            className="bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {submit.isPending ? "Recording..." : "Record Return"}
          </button>
        </>
      )}
    </div>
  );
}

export function BatchPanel() {
  const invalidateInventory = useInvalidateInventoryQueries();
  const [batchId, setBatchId] = useState("");
  const [reason, setReason] = useState("DEFECTIVE");
  const [debitNoteNumber, setDebitNoteNumber] = useState("");
  const [supplierCreditNoteNumber, setSupplierCreditNoteNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [error, setError] = useState("");
  const batches = useQuery({ queryKey: ["purchase-return", "eligible-batches", 0, 50], queryFn: purchaseReturnService.eligibleBatches });
  const preview = useQuery({ queryKey: ["purchase-return", "preview", batchId], queryFn: () => purchaseReturnService.preview(batchId), enabled: !!batchId });
  const submit = useMutation({
    mutationFn: () => purchaseReturnService.createBatch({ batchId, reason,
      debitNoteNumber: debitNoteNumber || undefined, supplierCreditNoteNumber: supplierCreditNoteNumber || undefined,
      remark: remark || undefined }),
    onSuccess: () => { invalidateInventory(); setBatchId(""); setError(""); },
    onError: () => setError("Failed to record the Return. Refresh the preview and try again."),
  });
  return <div className="space-y-4">
    {noteFields(reason, setReason, debitNoteNumber, setDebitNoteNumber, supplierCreditNoteNumber, setSupplierCreditNoteNumber, remark, setRemark)}
    {error ? <div role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div> : null}
    {batches.isLoading ? <div className="text-sm text-gray-500">Loading eligible batches…</div>
      : batches.isError ? <button onClick={() => batches.refetch()} className="text-sm underline">Could not load batches. Retry</button>
      : <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2">
          <option value="">Select an eligible invoice batch…</option>
          {batches.data?.map((batch) => <option key={batch.batchId} value={batch.batchId}>{batch.invoiceNumber || batch.batchNumber} — {batch.tradingPartnerName} ({batch.eligibleSerializedCount + batch.eligibleQuantityUnits} eligible)</option>)}
        </select>}
    {preview.isFetching ? <div className="text-sm text-gray-500">Loading server preview…</div> : null}
    {preview.data ? <div className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <div className="font-medium">{preview.data.currentInvoiceNumber} · {preview.data.tradingPartnerName}</div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-gray-600"><span>Eligible: {preview.data.eligibleSerializedCount + preview.data.eligibleQuantityUnits}</span><span>Unavailable: {preview.data.unavailableSerializedCount + preview.data.unavailableQuantityUnits}</span></div>
      {preview.data.messages.map((message) => <div key={message} className="mt-1 text-amber-700">{message}</div>)}
      <div className="mt-4 flex gap-2"><button onClick={() => submit.mutate()} disabled={!preview.data.canProceed || submit.isPending} className="rounded-lg bg-[#111827] px-5 py-2 font-semibold text-white disabled:opacity-50">{submit.isPending ? "Recording…" : "Proceed"}</button>
        <button onClick={() => setBatchId("")} disabled={submit.isPending} className="rounded-lg border px-5 py-2">Decline</button></div>
    </div> : null}
  </div>;
}



export function ExcelPanel({ batchId }: { batchId: string }) {
  const invalidateInventory = useInvalidateInventoryQueries();
  const [reason, setReason] = useState("DEFECTIVE");
  const [debitNoteNumber, setDebitNoteNumber] = useState("");
  const [supplierCreditNoteNumber, setSupplierCreditNoteNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PurchaseBatch | null>(null);

  const submit = useMutation({
    mutationFn: () => purchaseReturnService.importExcel(batchId, file!, debitNoteNumber || undefined, supplierCreditNoteNumber || undefined, reason, remark || undefined),
    onSuccess: (data) => {
      // Fires regardless of partial row failures — the request still succeeded at the HTTP
      // level and any successful rows already changed stock. The row-summary/error-file UI
      // below is untouched by this.
      invalidateInventory();
      setResult(data); setFile(null); setError("");
    },
    onError: (error: unknown) => setError(apiErrorMessage(error, "Failed to import the return")),
  });

  const lastEvent = result?.returnEvents?.[result.returnEvents.length - 1];

  return (
    <div className="space-y-4">
      {noteFields(reason, setReason, debitNoteNumber, setDebitNoteNumber, supplierCreditNoteNumber, setSupplierCreditNoteNumber, remark, setRemark)}
      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {result && lastEvent && (
        <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg space-y-1">
          <div>✅ {lastEvent.totalLines} row(s) returned, {lastEvent.failedRows} error(s)</div>
          {lastEvent.hasErrorFile && <div className="text-red-700">Some rows failed — download the error file to correct and re-upload.</div>}
        </div>
      )}
      <button onClick={() => purchaseReturnService.downloadTemplate()} className="text-sm text-[#111827] underline">Download Excel template</button>

      {!batchId ? (
        <div className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg px-3 py-2">Select a supplier and invoice first</div>
      ) : (
        <>
          <input type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2" />
          <button onClick={() => { setResult(null); submit.mutate(); }} disabled={!file || submit.isPending}
            className="bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {submit.isPending ? "Uploading..." : "Upload & Record Returns"}
          </button>
        </>
      )}
    </div>
  );
}
