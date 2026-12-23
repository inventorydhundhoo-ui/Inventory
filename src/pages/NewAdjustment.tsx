import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { adjustmentService } from "../services/adjustmentService";
import { productCategoryService } from "../services/productCategoryService";
import { getApiErrorMessage } from "../lib/apiError";
import { useInvalidateInventoryQueries } from "../hooks/useInvalidateInventoryQueries";
import {
  STOCK_IN_REASONS,
  STOCK_OUT_REASONS,
  type AdjustmentAction,
  type AdjustmentLineValidationRow,
  type AdjustmentPreviewResponse,
  type AdjustmentResponse,
  type ExcelAdjustmentPreviewResponse,
} from "../types/adjustment";

type Tab = "manual" | "excel";

interface QuantityLineDraft {
  productCategoryId: string;
  categoryName: string;
  manufacturerId: string;
  manufacturerName: string;
  modelId: string;
  modelName: string;
  quantity: number;
}

export default function NewAdjustment() {
  const [tab, setTab] = useState<Tab>("manual");

  return (
    <AppLayout title="New Adjustment">
      <div>
        <Link to="/adjustments" className="text-sm text-gray-500 hover:underline">← Back to Adjustments</Link>
        <h2 className="text-2xl font-bold text-gray-900 mt-1">New Adjustment</h2>
        <p className="text-gray-500">Correct physical inventory differences — never a substitute for Purchase, Sale, or Return.</p>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {(["manual", "excel"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px ${
              tab === t ? "border-[#111827] text-[#111827]" : "border-transparent text-gray-400 hover:text-gray-600"
            }`}>
            {t === "manual" ? "Manual Entry" : "Excel Upload"}
          </button>
        ))}
      </div>

      {tab === "manual" ? <ManualAdjustmentPanel /> : <ExcelAdjustmentPanel />}
    </AppLayout>
  );
}

function reasonsFor(action: AdjustmentAction): string[] {
  return action === "STOCK_IN" ? STOCK_IN_REASONS : STOCK_OUT_REASONS;
}

function ManualAdjustmentPanel() {
  const navigate = useNavigate();
  const invalidateInventoryQueries = useInvalidateInventoryQueries();

  const [action, setAction] = useState<AdjustmentAction>("STOCK_OUT");
  const [reason, setReason] = useState(STOCK_OUT_REASONS[0]);
  const [remark, setRemark] = useState("");
  const [imeiInput, setImeiInput] = useState("");
  const [imeiLines, setImeiLines] = useState<string[]>([]);
  const [quantityLines, setQuantityLines] = useState<QuantityLineDraft[]>([]);

  const [draftCategoryId, setDraftCategoryId] = useState("");
  const [draftManufacturerId, setDraftManufacturerId] = useState("");
  const [draftModelId, setDraftModelId] = useState("");
  const [draftQuantity, setDraftQuantity] = useState(1);

  const [preview, setPreview] = useState<AdjustmentPreviewResponse | null>(null);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<AdjustmentResponse | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const { data: categories } = useQuery({ queryKey: ["product-categories"], queryFn: productCategoryService.getAll });
  const selectedCategory = categories?.find((c) => c.id === draftCategoryId);
  const selectedManufacturer = selectedCategory?.manufacturers.find((m) => m.id === draftManufacturerId);

  const changeAction = (next: AdjustmentAction) => {
    setAction(next);
    setReason(reasonsFor(next)[0]);
    setPreview(null);
    setConfirmed(null);
  };

  const buildRequest = () => ({
    action,
    reason,
    remark: remark.trim() || undefined,
    imeiLines: imeiLines.map((imeiOrSerialNumber) => ({ imeiOrSerialNumber })),
    quantityLines: quantityLines.map((l) => ({
      productCategoryId: l.productCategoryId,
      manufacturerId: l.manufacturerId,
      modelId: l.modelId,
      quantity: l.quantity,
    })),
  });

  const previewMutation = useMutation({
    mutationFn: () => adjustmentService.previewManual(buildRequest()),
    onSuccess: (data) => { setPreview(data); setError(""); },
    onError: (err: unknown) => setError(getApiErrorMessage(err, "Failed to validate the adjustment.")),
  });

  const confirmMutation = useMutation({
    mutationFn: () => adjustmentService.confirmManual(buildRequest()),
    onSuccess: (data) => {
      invalidateInventoryQueries();
      setConfirmed(data);
      setShowConfirm(false);
      setImeiLines([]);
      setQuantityLines([]);
      setPreview(null);
      setError("");
    },
    onError: (err: unknown) => {
      setShowConfirm(false);
      setError(getApiErrorMessage(err, "Failed to confirm the adjustment."));
    },
  });

  const addImei = () => {
    const value = imeiInput.trim();
    if (!value) return;
    if (imeiLines.includes(value)) {
      setError("This IMEI / Serial number is already selected.");
      setImeiInput("");
      return;
    }
    setImeiLines((p) => [...p, value]);
    setImeiInput("");
    setPreview(null);
    setError("");
  };

  const addQuantityLine = () => {
    if (!selectedCategory || !selectedManufacturer || !draftModelId) {
      setError("Select a category, manufacturer, and model before adding a quantity row.");
      return;
    }
    if (!Number.isInteger(draftQuantity) || draftQuantity <= 0) {
      setError("Quantity must be a whole number greater than zero.");
      return;
    }
    const model = selectedManufacturer.models.find((m) => m.id === draftModelId);
    if (!model) return;
    setQuantityLines((current) => {
      const duplicate = current.findIndex((line) => line.productCategoryId === selectedCategory.id
        && line.manufacturerId === selectedManufacturer.id && line.modelId === model.id);
      if (duplicate < 0) return [...current, {
        productCategoryId: selectedCategory.id, categoryName: selectedCategory.name,
        manufacturerId: selectedManufacturer.id, manufacturerName: selectedManufacturer.name,
        modelId: model.id, modelName: model.name, quantity: draftQuantity,
      }];
      return current.map((line, index) => index === duplicate
        ? { ...line, quantity: line.quantity + draftQuantity }
        : line);
    });
    setDraftCategoryId(""); setDraftManufacturerId(""); setDraftModelId(""); setDraftQuantity(1);
    setPreview(null);
    setError("");
  };

  const hasLines = imeiLines.length > 0 || quantityLines.length > 0;

  const previewAdjustment = () => {
    if (!hasLines) {
      setError("Add at least one IMEI or quantity product before previewing.");
      return;
    }
    if (reason === "Other" && !remark.trim()) {
      setError('Remarks are required when Reason is "Other".');
      return;
    }
    previewMutation.mutate();
  };

  return (
    <div className="max-w-4xl space-y-4">
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium mb-1">Action *</label>
          <div className="flex gap-2">
            {(["STOCK_OUT", "STOCK_IN"] as AdjustmentAction[]).map((a) => (
              <button key={a} type="button" onClick={() => changeAction(a)}
                className={`flex-1 border rounded-lg py-2 text-sm font-semibold ${
                  action === a ? "bg-[#111827] text-white border-[#111827]" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}>
                {a === "STOCK_OUT" ? "Stock Out" : "Stock In"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Reason *</label>
          <select value={reason} onChange={(e) => { setReason(e.target.value); setPreview(null); }}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]">
            {reasonsFor(action).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="block text-sm font-medium mb-1">
            Remarks {reason === "Other" && <span className="text-red-600">*</span>}
          </label>
          <input value={remark} onChange={(e) => { setRemark(e.target.value); setPreview(null); }}
            placeholder={reason === "Other" ? "Required when Reason is \"Other\"" : "Optional"}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {confirmed && (
        <div className="bg-green-50 text-green-800 text-sm px-4 py-3 rounded-lg flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>Adjustment {confirmed.adjustmentReference} recorded successfully.</span>
          <div className="flex gap-3">
            <button onClick={() => navigate(`/adjustments/${confirmed.adjustmentReference}`)} className="underline font-medium">View Adjustment</button>
            <button onClick={() => navigate("/adjustments")} className="underline">Back to Adjustments</button>
          </div>
        </div>
      )}

      {/* IMEI lines */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 text-sm">Serialized (IMEI) Devices</h3>
          <span className="text-xs text-gray-500">{imeiLines.length} selected</span>
        </div>
        <div className="flex gap-2">
          <input value={imeiInput} onChange={(e) => setImeiInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addImei(); } }}
            placeholder="Enter IMEI / Serial number and press Enter"
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
          <button type="button" onClick={addImei} className="bg-white border border-gray-300 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50">
            Add
          </button>
        </div>
        {imeiLines.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {imeiLines.map((imei) => (
              <span key={imei} className="inline-flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1 text-sm font-mono">
                {imei}
                <button onClick={() => { setImeiLines((p) => p.filter((i) => i !== imei)); setPreview(null); }} className="text-gray-500 hover:text-red-600">×</button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Quantity lines */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3">
        <h3 className="font-semibold text-gray-900 text-sm">Non-Serialized (Quantity) Products</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <select value={draftCategoryId} onChange={(e) => { setDraftCategoryId(e.target.value); setDraftManufacturerId(""); setDraftModelId(""); }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]">
            <option value="">Category...</option>
            {categories?.filter((c) => !c.imeiRequired).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={draftManufacturerId} onChange={(e) => { setDraftManufacturerId(e.target.value); setDraftModelId(""); }}
            disabled={!selectedCategory} className="border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50">
            <option value="">Manufacturer...</option>
            {selectedCategory?.manufacturers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select value={draftModelId} onChange={(e) => setDraftModelId(e.target.value)}
            disabled={!selectedManufacturer} className="border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50">
            <option value="">Model...</option>
            {selectedManufacturer?.models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <div className="flex gap-2">
            <input type="number" min={1} value={draftQuantity} onChange={(e) => setDraftQuantity(Number(e.target.value))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
            <button type="button" onClick={addQuantityLine}
              className="bg-white border border-gray-300 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 disabled:opacity-40">
              Add
            </button>
          </div>
        </div>
        {quantityLines.length > 0 && (
          <div className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
            {quantityLines.map((l, i) => (
              <div key={i} className="flex flex-col gap-1 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="break-words">{l.categoryName} — {l.manufacturerName} {l.modelName}</span>
                <span className="flex items-center gap-3">
                  <span className="text-gray-500">Qty: {l.quantity}</span>
                  <button onClick={() => { setQuantityLines((p) => p.filter((_, idx) => idx !== i)); setPreview(null); }} className="text-red-600 hover:underline">Remove</button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={previewAdjustment} disabled={previewMutation.isPending || confirmMutation.isPending}
          className="w-full sm:w-auto bg-white border border-gray-300 text-gray-800 px-6 py-2 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-50">
          {previewMutation.isPending ? "Validating..." : "Preview"}
        </button>
        {preview?.allValid && (
          <button onClick={() => setShowConfirm(true)} disabled={confirmMutation.isPending}
            className="w-full sm:w-auto bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {confirmMutation.isPending ? "Confirming..." : `Confirm Adjustment (${preview.totalQuantity} units)`}
          </button>
        )}
      </div>

      {preview && <PreviewTable preview={preview} />}

      {showConfirm && preview?.allValid && (
        <ConfirmationDialog
          title="Confirm Inventory Adjustment"
          confirmLabel="Confirm Adjustment"
          pendingLabel="Confirming..."
          pending={confirmMutation.isPending}
          onCancel={() => setShowConfirm(false)}
          onConfirm={() => confirmMutation.mutate()}
        >
          <p>This will update inventory and create permanent inventory history.</p>
          <ConfirmationSummary action={action} reason={reason} quantity={preview.totalQuantity} />
        </ConfirmationDialog>
      )}
    </div>
  );
}

function PreviewTable({ preview }: { preview: AdjustmentPreviewResponse | ExcelAdjustmentPreviewResponse }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">Preview</h3>
        <span className={`text-sm font-medium ${"allValid" in preview ? (preview.allValid ? "text-green-700" : "text-red-700") : "text-gray-600"}`}>
          {"allValid" in preview
            ? (preview.allValid ? "All lines valid — ready to confirm" : "Some lines have errors — fix or remove them before confirming")
            : `${preview.validRows} valid · ${preview.errorRows} error(s) — valid rows will still be imported`}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product / IMEI</th>
              <th className="px-6 py-3 text-xs text-gray-400 uppercase">Current</th>
              <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Adjustment</th>
              <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Projected</th>
              <th className="px-6 py-3 text-xs text-gray-400 uppercase">Validation Status</th>
              <th className="px-6 py-3 text-xs text-gray-400 uppercase">Error Message</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {preview.lines.map((line: AdjustmentLineValidationRow, i: number) => (
              <tr key={i} className={line.valid ? "" : "bg-red-50/50"}>
                <td className="px-6 py-3 text-sm">
                  {line.type === "IMEI" ? (
                    <span className="font-mono">{line.imeiOrSerialNumber}</span>
                  ) : (
                    <span>{line.manufacturer} {line.modelVersion}</span>
                  )}
                  {line.productCategoryName && <div className="text-xs text-gray-500">{line.productCategoryName}</div>}
                </td>
                <td className="px-6 py-3 text-sm">{line.type === "IMEI" ? (line.currentStatus ?? "—") : (line.currentQuantity ?? "—")}</td>
                <td className="px-6 py-3 text-sm text-right">{line.adjustmentQuantity}</td>
                <td className="px-6 py-3 text-sm text-right">{line.type === "QUANTITY" ? (line.projectedQuantity ?? "—") : "—"}</td>
                <td className="px-6 py-3 text-sm">
                  <span className={line.valid ? "text-green-700" : "text-red-700"}>{line.valid ? "Valid" : "Invalid"}</span>
                </td>
                <td className="px-6 py-3 text-sm text-red-700">{line.errorMessage ?? "Not Applicable"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ExcelAdjustmentPanel() {
  const navigate = useNavigate();
  const invalidateInventoryQueries = useInvalidateInventoryQueries();
  const [action, setAction] = useState<AdjustmentAction>("STOCK_OUT");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ExcelAdjustmentPreviewResponse | null>(null);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<AdjustmentResponse | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const previewMutation = useMutation({
    mutationFn: () => adjustmentService.previewExcel(file!, action),
    onSuccess: (data) => { setPreview(data); setError(""); },
    onError: (err: unknown) => setError(getApiErrorMessage(err, "Failed to validate the file.")),
  });

  const confirmMutation = useMutation({
    mutationFn: () => adjustmentService.confirmExcel(file!, action),
    onSuccess: (data) => {
      invalidateInventoryQueries();
      setConfirmed(data);
      setShowConfirm(false);
      setFile(null);
      setPreview(null);
      setError("");
    },
    onError: (err: unknown) => {
      setShowConfirm(false);
      setError(getApiErrorMessage(err, "Failed to import the file."));
    },
  });

  return (
    <div className="max-w-4xl space-y-4">
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Action *</label>
          <div className="flex gap-2">
            {(["STOCK_OUT", "STOCK_IN"] as AdjustmentAction[]).map((a) => (
              <button key={a} type="button" onClick={() => { setAction(a); setPreview(null); }}
                className={`flex-1 border rounded-lg py-2 text-sm font-semibold ${
                  action === a ? "bg-[#111827] text-white border-[#111827]" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}>
                {a === "STOCK_OUT" ? "Stock Out" : "Stock In"}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-1">Each row in the file carries its own Reason (and Remarks, mandatory when Reason is "Other").</p>
          <p className="text-xs text-gray-500 mt-1">Columns: Product Category, Manufacturer, Model, IMEI/Serial Number, Quantity, Reason, Remarks.</p>
        </div>

        <button onClick={() => adjustmentService.downloadTemplate()} className="text-sm text-[#111827] underline">
          Download Excel template
        </button>

        <input type="file" accept=".xlsx,.xls" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); setConfirmed(null); }}
          className="w-full border border-gray-300 rounded-lg px-3 py-2" />
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
      {confirmed && (
        <div className="bg-green-50 text-green-800 text-sm px-4 py-3 rounded-lg space-y-2">
          <div>Adjustment {confirmed.adjustmentReference} recorded successfully.</div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => navigate(`/adjustments/${confirmed.adjustmentReference}`)} className="underline font-medium">View Adjustment</button>
            <button onClick={() => navigate("/adjustments")} className="underline">Back to Adjustments</button>
            {confirmed.hasErrorFile && (
              <button onClick={() => adjustmentService.downloadErrorFile(confirmed.adjustmentReference)} className="underline">Download Error Excel</button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={() => previewMutation.mutate()} disabled={!file || previewMutation.isPending || confirmMutation.isPending}
          className="w-full sm:w-auto bg-white border border-gray-300 text-gray-800 px-6 py-2 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-50">
          {previewMutation.isPending ? "Validating..." : "Preview"}
        </button>
        {preview && preview.validRows > 0 && (
          <button onClick={() => setShowConfirm(true)} disabled={confirmMutation.isPending}
            className="w-full sm:w-auto bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {confirmMutation.isPending ? "Importing..." : `Import ${preview.validRows} Valid Row(s)`}
          </button>
        )}
      </div>

      {preview && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Total Rows" value={preview.totalRows} />
          <Stat label="Valid Rows" value={preview.validRows} tone="valid" />
          <Stat label="Error Rows" value={preview.errorRows} tone={preview.errorRows > 0 ? "error" : undefined} />
        </div>
      )}

      {preview && <PreviewTable preview={preview} />}

      {showConfirm && preview && preview.validRows > 0 && (
        <ConfirmationDialog
          title="Confirm Excel Adjustment"
          confirmLabel="Confirm Valid Rows"
          pendingLabel="Confirming..."
          pending={confirmMutation.isPending}
          onCancel={() => setShowConfirm(false)}
          onConfirm={() => confirmMutation.mutate()}
        >
          <p>{preview.validRows} valid row(s) will be imported.</p>
          {preview.errorRows > 0 && <p>{preview.errorRows} invalid row(s) will not affect inventory and will be available in the Error Excel.</p>}
          <p>This will update inventory and create permanent inventory history.</p>
        </ConfirmationDialog>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "valid" | "error" }) {
  const valueClass = tone === "valid" ? "text-green-700" : tone === "error" ? "text-red-700" : "text-gray-900";
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs font-semibold uppercase text-gray-500">{label}</div>
      <div className={`mt-1 text-xl font-bold ${valueClass}`}>{value}</div>
    </div>
  );
}

function ConfirmationSummary({ action, reason, quantity }: { action: AdjustmentAction; reason: string; quantity: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:grid-cols-3">
      <div><div className="text-xs uppercase text-gray-500">Action</div><div className="font-medium">{action === "STOCK_IN" ? "Stock In" : "Stock Out"}</div></div>
      <div><div className="text-xs uppercase text-gray-500">Reason</div><div className="font-medium">{reason}</div></div>
      <div><div className="text-xs uppercase text-gray-500">Affected Quantity</div><div className="font-medium">{quantity}</div></div>
    </div>
  );
}

function ConfirmationDialog({ title, confirmLabel, pendingLabel, pending, onCancel, onConfirm, children }: {
  title: string;
  confirmLabel: string;
  pendingLabel: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="adjustment-confirm-title">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="border-b border-gray-200 px-6 py-4">
          <h3 id="adjustment-confirm-title" className="font-semibold text-gray-900">{title}</h3>
        </div>
        <div className="space-y-4 px-6 py-5 text-sm text-gray-700">
          {children}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onCancel} disabled={pending} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={onConfirm} disabled={pending} className="rounded-lg bg-[#111827] px-4 py-2 font-semibold text-white hover:opacity-90 disabled:opacity-50">
              {pending ? pendingLabel : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
