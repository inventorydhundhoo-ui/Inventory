import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { salesReturnService } from "../services/salesReturnService";
import { salesService } from "../services/salesService";
import { tradingPartnerService } from "../services/tradingPartnerService";
import { inventoryService } from "../services/inventoryService";
import type { InventoryItemDetail } from "../types/inventoryItem";
import type { SalesBatch } from "../types/salesBatch";

type Tab = "manual" | "excel" | "batch";
const REASONS = ["DEFECTIVE", "WRONG_ITEM", "NOT_NEEDED", "OTHER"];

export default function SalesReturnPage() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get("method") as Tab) || "manual");
  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [batchId, setBatchId] = useState(params.get("batchId") || "");

  const { data: partners } = useQuery({ queryKey: ["trading-partners"], queryFn: tradingPartnerService.getAll });
  const { data: invoices } = useQuery({
    queryKey: ["sales-invoices", tradingPartnerId],
    queryFn: () => salesService.getByPartner(tradingPartnerId),
    enabled: !!tradingPartnerId,
  });
  const { data: items } = useQuery({
    queryKey: ["returnable-sales-items", batchId],
    queryFn: () => inventoryService.search({ salesBatchId: batchId, status: "SOLD" }),
    enabled: !!batchId,
  });

  return (
    <AppLayout title="Sales Return">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Sales Return</h2>
        <p className="text-gray-500">Take back stock from a customer, against one sales invoice.</p>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {(["manual", "batch", "excel"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px ${tab === t ? "border-[#111827] text-[#111827]" : "border-transparent text-gray-400 hover:text-gray-600"}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="max-w-3xl space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Customer *</label>
            <select value={tradingPartnerId} onChange={(e) => { setTradingPartnerId(e.target.value); setBatchId(""); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]">
              <option value="">Select customer...</option>
              {partners?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Invoice *</label>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)} disabled={!tradingPartnerId}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50">
              <option value="">Select invoice...</option>
              {invoices?.map((inv) => (
                <option key={inv.batchId} value={inv.batchId}>{inv.currentInvoiceNumber || inv.currentBatchNumber} ({inv.totalRecords} items)</option>
              ))}
            </select>
          </div>
        </div>

        {tab === "manual" && <ManualPanel batchId={batchId} items={items} />}
        {tab === "batch" && <BatchPanel batchId={batchId} items={items} />}
        {tab === "excel" && <ExcelPanel batchId={batchId} />}
      </div>
    </AppLayout>
  );
}

function noteFields(
  reason: string, setReason: (v: string) => void,
  creditNoteNumber: string, setCreditNoteNumber: (v: string) => void,
  remark: string, setRemark: (v: string) => void
) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 grid grid-cols-3 gap-4">
      <div>
        <label className="block text-sm font-medium mb-1">Reason</label>
        <select value={reason} onChange={(e) => setReason(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]">
          {REASONS.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Credit Note Number</label>
        <input value={creditNoteNumber} onChange={(e) => setCreditNoteNumber(e.target.value)}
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

function ManualPanel({ batchId, items }: { batchId: string; items?: InventoryItemDetail[] }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("DEFECTIVE");
  const [creditNoteNumber, setCreditNoteNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [lines, setLines] = useState<{ item: InventoryItemDetail; quantity: number; resellable: boolean; conditionRemark: string }[]>([]);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SalesBatch | null>(null);

  const submit = useMutation({
    mutationFn: () => salesReturnService.createManual({
      batchId, reason, creditNoteNumber: creditNoteNumber || undefined, remark: remark || undefined,
      lines: lines.map((l) => ({ inventoryItemId: l.item.id, quantity: l.quantity, resellable: l.resellable, conditionRemark: l.conditionRemark || undefined })),
    }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["returnable-sales-items", batchId] });
      queryClient.invalidateQueries({ queryKey: ["inventory-grouped"] });
      setResult(data); setLines([]); setError("");
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to record the return"),
  });

  const available = (items ?? []).filter((it) => !lines.some((l) => l.item.id === it.id));

  return (
    <div className="space-y-4">
      {noteFields(reason, setReason, creditNoteNumber, setCreditNoteNumber, remark, setRemark)}
      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {result && <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg">✅ Return recorded on invoice {result.invoiceNumber || result.batchId}</div>}

      {!batchId ? (
        <div className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg px-3 py-2">Select a customer and invoice first</div>
      ) : (
        <>
          <select
            onChange={(e) => { const it = available.find((a) => a.id === e.target.value); if (it) setLines((p) => [...p, { item: it, quantity: 1, resellable: true, conditionRemark: "" }]); e.target.value = ""; }}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
          >
            <option value="">Add item to return...</option>
            {available.map((it) => (
              <option key={it.id} value={it.id}>
                {it.manufacturer} {it.modelVersion}{it.imeiOrSerialNumber ? ` — IMEI ${it.imeiOrSerialNumber}` : ` (${it.soldQuantity} sold)`}
              </option>
            ))}
          </select>

          {lines.map((line, i) => (
            <div key={line.item.id} className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 truncate">
                    {line.item.manufacturer} {line.item.modelVersion}
                    {line.item.imeiOrSerialNumber && <span className="text-gray-400 font-normal"> — IMEI {line.item.imeiOrSerialNumber}</span>}
                  </div>
                  <div className="text-xs text-gray-500">{line.item.productCategoryName}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {!line.item.imeiOrSerialNumber && (
                    <input type="number" min={1} value={line.quantity}
                      onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, quantity: Number(e.target.value) } : l)))}
                      className="w-20 border border-gray-300 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
                  )}
                  <button onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="text-xs text-red-600 hover:underline">Remove</button>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={line.resellable}
                  onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, resellable: e.target.checked } : l)))} />
                Resellable — return to available stock
              </label>
              {!line.resellable && (
                <input type="text" placeholder="Condition note (optional)" value={line.conditionRemark}
                  onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, conditionRemark: e.target.value } : l)))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
              )}
            </div>
          ))}

          <button onClick={() => { setResult(null); submit.mutate(); }} disabled={lines.length === 0 || submit.isPending}
            className="bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {submit.isPending ? "Recording..." : "Record Return"}
          </button>
        </>
      )}
    </div>
  );
}

function BatchPanel({ batchId, items }: { batchId: string; items?: InventoryItemDetail[] }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("DEFECTIVE");
  const [creditNoteNumber, setCreditNoteNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [selected, setSelected] = useState<Record<string, { quantity: number; resellable: boolean }>>({});
  const [error, setError] = useState("");
  const [result, setResult] = useState<SalesBatch | null>(null);

  const submit = useMutation({
    mutationFn: () => salesReturnService.createBatch({
      batchId, reason, creditNoteNumber: creditNoteNumber || undefined, remark: remark || undefined,
      lines: Object.entries(selected).map(([inventoryItemId, v]) => ({ inventoryItemId, quantity: v.quantity, resellable: v.resellable })),
    }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["returnable-sales-items", batchId] });
      queryClient.invalidateQueries({ queryKey: ["inventory-grouped"] });
      setResult(data); setSelected({}); setError("");
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to record the return"),
  });

  return (
    <div className="space-y-4">
      {noteFields(reason, setReason, creditNoteNumber, setCreditNoteNumber, remark, setRemark)}
      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {result && <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg">✅ Return recorded on invoice {result.invoiceNumber || result.batchId}</div>}

      {!batchId ? (
        <div className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg px-3 py-2">Select a customer and invoice first</div>
      ) : (items ?? []).length === 0 ? (
        <div className="text-sm text-gray-400">No sold items on this invoice.</div>
      ) : (
        <>
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm divide-y divide-gray-100">
            {items!.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <label className="flex items-center gap-3 min-w-0 cursor-pointer">
                  <input type="checkbox" checked={it.id in selected}
                    onChange={(e) => setSelected((p) => { const n = { ...p }; if (e.target.checked) n[it.id] = { quantity: 1, resellable: true }; else delete n[it.id]; return n; })} />
                  <div className="min-w-0">
                    <div className="font-medium text-gray-900 truncate">
                      {it.manufacturer} {it.modelVersion}{it.imeiOrSerialNumber && <span className="text-gray-400 font-normal"> — IMEI {it.imeiOrSerialNumber}</span>}
                    </div>
                    <div className="text-xs text-gray-500">{it.productCategoryName}</div>
                  </div>
                </label>
                {it.id in selected && (
                  <div className="flex items-center gap-3">
                    {!it.imeiOrSerialNumber && (
                      <input type="number" min={1} value={selected[it.id].quantity}
                        onChange={(e) => setSelected((p) => ({ ...p, [it.id]: { ...p[it.id], quantity: Number(e.target.value) } }))}
                        className="w-20 border border-gray-300 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
                    )}
                    <label className="flex items-center gap-1 text-xs">
                      <input type="checkbox" checked={selected[it.id].resellable}
                        onChange={(e) => setSelected((p) => ({ ...p, [it.id]: { ...p[it.id], resellable: e.target.checked } }))} />
                      Resellable
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>
          <button onClick={() => { setResult(null); submit.mutate(); }} disabled={Object.keys(selected).length === 0 || submit.isPending}
            className="bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {submit.isPending ? "Recording..." : `Record Return (${Object.keys(selected).length} items)`}
          </button>
        </>
      )}
    </div>
  );
}

function ExcelPanel({ batchId }: { batchId: string }) {
  const [reason, setReason] = useState("DEFECTIVE");
  const [creditNoteNumber, setCreditNoteNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SalesBatch | null>(null);

  const submit = useMutation({
    mutationFn: () => salesReturnService.importExcel(batchId, file!, creditNoteNumber || undefined, reason, remark || undefined),
    onSuccess: (data) => { setResult(data); setFile(null); setError(""); },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to import the return"),
  });

  const lastEvent = result?.returnEvents?.[result.returnEvents.length - 1];

  return (
    <div className="space-y-4">
      {noteFields(reason, setReason, creditNoteNumber, setCreditNoteNumber, remark, setRemark)}
      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {result && lastEvent && (
        <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg space-y-1">
          <div>✅ {lastEvent.totalLines} row(s) returned, {lastEvent.failedRows} error(s)</div>
          {lastEvent.errorFilePath && <div className="text-red-700">Some rows failed — download the error file to correct and re-upload.</div>}
        </div>
      )}
      <button onClick={() => salesReturnService.downloadTemplate()} className="text-sm text-[#111827] underline">Download Excel template</button>

      {!batchId ? (
        <div className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg px-3 py-2">Select a customer and invoice first</div>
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
