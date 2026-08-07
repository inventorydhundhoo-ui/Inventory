import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { salesService } from "../services/salesService";
import { tradingPartnerService } from "../services/tradingPartnerService";
import { productCategoryService } from "../services/productCategoryService";
import { inventoryService } from "../services/inventoryService";
import type { ManualSaleLine, SelectedDevice } from "../types/manualSale";
import type { CategoryManufacturer, CategoryModel, ProductCategory } from "../types/productCategory";
import type { GroupedInventoryItem, InventoryItemDetail } from "../types/inventoryItem";

const emptyLine = (): ManualSaleLine => ({
  productCategoryId: "",
  productCategoryName: "",
  manufacturerId: "",
  manufacturerName: "",
  modelId: "",
  modelVersion: "",
  imeiRequired: false,
  selectedDevices: [],
  quantity: 1,
});

// Two lines refer to the "same product" when category + manufacturer + model all match.
const isSameProduct = (a: ManualSaleLine, b: ManualSaleLine) =>
  !!a.productCategoryId &&
  a.productCategoryId === b.productCategoryId &&
  a.manufacturerId === b.manufacturerId &&
  a.modelId === b.modelId;

export default function ManualSale() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remark, setRemark] = useState("");
  const [lines, setLines] = useState<ManualSaleLine[]>([emptyLine()]);
  const [error, setError] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState<{ batchId: string; batchNumber: string; invoiceNumber: string | null; imported: number; failed: number } | null>(null);

  const { data: partners } = useQuery({
    queryKey: ["trading-partners"],
    queryFn: tradingPartnerService.getAll,
  });

  const { data: categories } = useQuery({
    queryKey: ["product-categories"],
    queryFn: productCategoryService.getAll,
  });

  const readyCategories = (categories ?? []).filter((c) => c.active && !c.setupIncomplete);

  const invalidateInvoiceData = () => {
    ["sales-batches", "sales-batch-detail", "sales-import-reports", "dashboard", "inventory-grouped",
      "inventory-devices", "inventory-history-imei", "reports", "global-search", "sales-invoice-lookup"]
      .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  const submitMutation = useMutation({
    mutationFn: () =>
      salesService.createManualSale({
        tradingPartnerId,
        invoiceNumber: invoiceNumber || undefined,
        saleDate: saleDate || undefined,
        remark: remark || undefined,
        lines: lines.map((l) => ({
          productCategoryId: l.productCategoryId,
          manufacturerId: l.manufacturerId,
          modelId: l.modelId,
          imeiOrSerialNumbers: l.imeiRequired
            ? l.selectedDevices.map((d) => d.imeiOrSerialNumber)
            : undefined,
          quantity: l.imeiRequired ? undefined : l.quantity,
          price: l.price,
        })),
      }),
    onSuccess: (batch) => {
      invalidateInvoiceData();
      setResult({
        batchId: batch.batchId,
        batchNumber: batch.batchNumber ?? batch.batchId,
        invoiceNumber: batch.invoiceNumber,
        imported: batch.importedRecords,
        failed: batch.failedRecords,
      });
      setShowConfirm(false);
      setError("");
    },
    onError: (err: any) => {
      setShowConfirm(false);
      setError(err?.response?.data?.error ?? "Failed to record sale");
    },
  });

  const updateLine = (index: number, patch: Partial<ManualSaleLine>) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  };

  const handleCategoryChange = (
    index: number,
    productCategoryId: string,
    productCategoryName: string,
    imeiRequired: boolean
  ) => {
    updateLine(index, {
      productCategoryId,
      productCategoryName,
      manufacturerId: "",
      manufacturerName: "",
      modelId: "",
      modelVersion: "",
      imeiRequired,
      selectedDevices: [],
      quantity: imeiRequired ? undefined : 1,
    });
  };

  const handleManufacturerChange = (index: number, manufacturerId: string, manufacturerName: string) => {
    updateLine(index, { manufacturerId, manufacturerName, modelId: "", modelVersion: "", selectedDevices: [] });
  };

  const handleModelChange = (index: number, modelId: string, modelVersion: string) => {
    updateLine(index, { modelId, modelVersion, selectedDevices: [], quantity: lines[index].imeiRequired ? undefined : 1 });
  };

  const addLine = () => setLines((prev) => [...prev, emptyLine()]);
  const removeLine = (index: number) => setLines((prev) => prev.filter((_, i) => i !== index));

  // Device IDs already selected in every OTHER row — used so a row never offers
  // (or keeps checked) a device someone already picked elsewhere in this sale.
  const selectedDeviceIdsElsewhere = (index: number): Set<string> => {
    const ids = new Set<string>();
    lines.forEach((l, i) => {
      if (i === index) return;
      l.selectedDevices.forEach((d) => ids.add(d.inventoryItemId));
    });
    return ids;
  };

  // Quantity already committed to the same product (category+manufacturer+model)
  // in every OTHER row — a row's remaining sellable quantity must subtract this.
  const quantityUsedElsewhere = (index: number): number => {
    const current = lines[index];
    return lines.reduce((sum, l, i) => {
      if (i === index || l.imeiRequired) return sum;
      if (isSameProduct(l, current)) return sum + (l.quantity ?? 0);
      return sum;
    }, 0);
  };

  const duplicateOfEarlierRow = (index: number): boolean => {
    const current = lines[index];
    if (!current.productCategoryId || !current.manufacturerId || !current.modelId) return false;
    return lines.some((l, i) => i < index && isSameProduct(l, current));
  };

  const validate = (): string | null => {
    if (!tradingPartnerId) return "Please select a customer";
    if (lines.length === 0) return "At least one product is required";
    for (const l of lines) {
      if (!l.productCategoryId) return "Please select a category for every product.";
      if (!l.manufacturerId) return "Please select a manufacturer for every product.";
      if (!l.modelId) return "Please select a model for every product.";
      if (l.imeiRequired && l.selectedDevices.length === 0) return "Select at least one device for each serialized product.";
      if (!l.imeiRequired && (!l.quantity || l.quantity <= 0)) return "Quantity must be greater than zero.";
    }
    // Belt-and-braces: the UI already prevents this by construction (each row excludes
    // devices selected elsewhere), but keep the check since it mirrors the backend rule.
    const allDeviceIds = lines.flatMap((l) => l.selectedDevices.map((d) => d.inventoryItemId));
    if (new Set(allDeviceIds).size !== allDeviceIds.length) return "The same device is selected more than once in this sale.";
    return null;
  };

  const handleReviewSale = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setResult(null);
    setShowConfirm(true);
  };

  const productLineCount = lines.length;
  const serializedDeviceCount = lines.reduce((sum, l) => sum + (l.imeiRequired ? l.selectedDevices.length : 0), 0);
  const nonSerializedQuantity = lines.reduce((sum, l) => sum + (l.imeiRequired ? 0 : l.quantity ?? 0), 0);
  const totalUnits = serializedDeviceCount + nonSerializedQuantity;
  const totalAmount = lines.reduce((sum, l) => {
    const price = l.price ?? 0;
    const units = l.imeiRequired ? l.selectedDevices.length : l.quantity ?? 0;
    return sum + price * units;
  }, 0);
  const customerName = partners?.find((p) => p.id === tradingPartnerId)?.name ?? "";

  return (
    <AppLayout title="Manual Sale">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Manual Sale</h2>
        <p className="text-gray-500">Sell products directly without importing an Excel file.</p>
      </div>

      <form onSubmit={handleReviewSale} className="max-w-3xl space-y-6">
        {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}

        {result && (
          <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg space-y-1">
            <div className="font-semibold">Invoice Batch {result.batchNumber ?? result.invoiceNumber ?? result.batchId} updated</div>
            <div>✅ {result.imported} item(s) sold</div>
            {result.failed > 0 && <div>⚠️ {result.failed} failed — check the batch for details</div>}
            <button type="button" onClick={() => navigate("/sales")} className="underline font-medium">
              View Sales Invoice
            </button>
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4">
          <h3 className="font-semibold text-gray-900">Sale Information</h3>
          <div className="grid grid-cols-2 gap-4">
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
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Invoice Number <span className="text-gray-400 font-normal">(if available)</span>
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Sale Date</label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Remarks</label>
            <textarea
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            />
          </div>
        </div>

        <div className="space-y-3">
          {lines.map((line, i) => (
            <SaleLineCard
              key={i}
              index={i}
              line={line}
              categories={readyCategories}
              canRemove={lines.length > 1}
              excludedDeviceIds={selectedDeviceIdsElsewhere(i)}
              quantityUsedElsewhere={quantityUsedElsewhere(i)}
              isDuplicateOfEarlierRow={duplicateOfEarlierRow(i)}
              onChangeCategory={(categoryId, categoryName, imeiRequired) =>
                handleCategoryChange(i, categoryId, categoryName, imeiRequired)
              }
              onChangeManufacturer={(manufacturerId, manufacturerName) =>
                handleManufacturerChange(i, manufacturerId, manufacturerName)
              }
              onChangeModel={(modelId, modelVersion) => handleModelChange(i, modelId, modelVersion)}
              onChangeQuantity={(quantity) => updateLine(i, { quantity })}
              onChangePrice={(price) => updateLine(i, { price })}
              onChangeDevices={(selectedDevices) => updateLine(i, { selectedDevices })}
              onRemove={() => removeLine(i)}
            />
          ))}

          <button type="button" onClick={addLine} className="text-sm text-[#111827] hover:underline">
            + Add Product
          </button>
        </div>

        <button
          type="submit"
          className="bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90"
        >
          Review Sale
        </button>
      </form>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Confirm Sale</h3>
            </div>
            <div className="px-6 py-5 space-y-4 text-sm">
              <p className="text-gray-700">You are about to sell the selected products. This action will update inventory and sales history.</p>
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 grid grid-cols-2 gap-2">
                <div><span className="text-gray-400 uppercase text-xs">Customer</span><div className="font-medium">{customerName}</div></div>
                <div>
                  <span className="text-gray-400 uppercase text-xs">Invoice Number</span>
                  <div className="font-medium">
                    {invoiceNumber || "Will be auto-generated as a pending sales invoice"}
                  </div>
                </div>
                <div><span className="text-gray-400 uppercase text-xs">Sale Date</span><div className="font-medium">{saleDate}</div></div>
                <div><span className="text-gray-400 uppercase text-xs">Product Lines</span><div className="font-medium">{productLineCount}</div></div>
                <div><span className="text-gray-400 uppercase text-xs">Serialized Devices</span><div className="font-medium">{serializedDeviceCount}</div></div>
                <div><span className="text-gray-400 uppercase text-xs">Non-Serialized Quantity</span><div className="font-medium">{nonSerializedQuantity}</div></div>
                <div><span className="text-gray-400 uppercase text-xs">Total Units</span><div className="font-medium">{totalUnits}</div></div>
                {totalAmount > 0 && (
                  <div><span className="text-gray-400 uppercase text-xs">Total Amount</span><div className="font-medium">₹{totalAmount.toFixed(2)}</div></div>
                )}
                {remark && <div className="col-span-2"><span className="text-gray-400 uppercase text-xs">Remarks</span><div className="font-medium">{remark}</div></div>}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b">
                      <th className="px-2 py-2">Category</th>
                      <th className="px-2 py-2">Manufacturer</th>
                      <th className="px-2 py-2">Model</th>
                      <th className="px-2 py-2">IMEI / Serial or Qty</th>
                      <th className="px-2 py-2">Unit Price</th>
                      <th className="px-2 py-2">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {lines.map((l, i) => {
                      const units = l.imeiRequired ? l.selectedDevices.length : l.quantity ?? 0;
                      const lineTotal = l.price != null ? l.price * units : null;
                      return (
                        <tr key={i}>
                          <td className="px-2 py-2">{l.productCategoryName || "—"}</td>
                          <td className="px-2 py-2">{l.manufacturerName || "—"}</td>
                          <td className="px-2 py-2">{l.modelVersion || "—"}</td>
                          <td className="px-2 py-2">
                            {l.imeiRequired ? (
                              <DeviceListCell devices={l.selectedDevices} />
                            ) : (
                              `Qty: ${l.quantity ?? 0}`
                            )}
                          </td>
                          <td className="px-2 py-2">{l.price != null ? `₹${l.price.toFixed(2)}` : "—"}</td>
                          <td className="px-2 py-2">{lineTotal != null ? `₹${lineTotal.toFixed(2)}` : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowConfirm(false)} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">
                  Cancel
                </button>
                <button
                  onClick={() => submitMutation.mutate()}
                  disabled={submitMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#111827] text-white font-semibold hover:bg-black disabled:opacity-50"
                >
                  {submitMutation.isPending ? "Recording Sale..." : "Confirm Sale"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

// Same normalization the backend now applies when matching manufacturer/model
// (trim + case-insensitive) — keeps the two grouped-quantity lookups aligned.
const namesMatch = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

function SaleLineCard({
  index,
  line,
  categories,
  canRemove,
  excludedDeviceIds,
  quantityUsedElsewhere,
  isDuplicateOfEarlierRow,
  onChangeCategory,
  onChangeManufacturer,
  onChangeModel,
  onChangeQuantity,
  onChangePrice,
  onChangeDevices,
  onRemove,
}: {
  index: number;
  line: ManualSaleLine;
  categories: ProductCategory[];
  canRemove: boolean;
  /** Device IDs already selected in some OTHER product row in this sale. */
  excludedDeviceIds: Set<string>;
  /** Quantity of this exact product already entered in some OTHER row. */
  quantityUsedElsewhere: number;
  isDuplicateOfEarlierRow: boolean;
  onChangeCategory: (categoryId: string, categoryName: string, imeiRequired: boolean) => void;
  onChangeManufacturer: (manufacturerId: string, manufacturerName: string) => void;
  onChangeModel: (modelId: string, modelVersion: string) => void;
  onChangeQuantity: (quantity: number) => void;
  onChangePrice: (price: number | undefined) => void;
  onChangeDevices: (devices: SelectedDevice[]) => void;
  onRemove: () => void;
}) {
  const { data: manufacturers } = useQuery<CategoryManufacturer[]>({
    queryKey: ["category-manufacturers", line.productCategoryId],
    queryFn: () => productCategoryService.getManufacturers(line.productCategoryId),
    enabled: !!line.productCategoryId,
  });

  const { data: models } = useQuery<CategoryModel[]>({
    queryKey: ["category-models", line.productCategoryId, line.manufacturerId],
    queryFn: () => productCategoryService.getModels(line.productCategoryId, line.manufacturerId),
    enabled: !!line.productCategoryId && !!line.manufacturerId,
  });

  const category = categories.find((c) => c.id === line.productCategoryId);

  const { data: rawAvailableDevices, isLoading: loadingDevices } = useQuery<InventoryItemDetail[]>({
    queryKey: ["inventory-devices", line.productCategoryId, line.manufacturerName, line.modelVersion, "AVAILABLE"],
    queryFn: () =>
      inventoryService.getDevicesForGroup(line.productCategoryId, line.manufacturerName, line.modelVersion, "AVAILABLE"),
    enabled: line.imeiRequired && !!line.manufacturerName && !!line.modelVersion,
  });

  // Quantity-based products: pull the grouped stock summary for this category and
  // find the row matching this manufacturer+model, so we know how much is actually
  // left in stock (before subtracting what other rows in this sale already claim).
  const { data: groupedForCategory } = useQuery<GroupedInventoryItem[]>({
    queryKey: ["inventory-grouped", line.productCategoryId],
    queryFn: () => inventoryService.getGrouped(line.productCategoryId),
    enabled: !line.imeiRequired && !!line.productCategoryId,
  });
  const backendAvailableQuantity = !line.imeiRequired
    ? groupedForCategory?.find(
        (g) => namesMatch(g.manufacturer, line.manufacturerName) && namesMatch(g.modelVersion, line.modelVersion)
      )?.availableCount ?? null
    : null;

  // The devices this row is allowed to show: whatever the backend says is available,
  // minus anything already claimed by another row in this sale — except a device this
  // row itself has selected must stay visible (and checked) here.
  const availableDevices = (rawAvailableDevices ?? []).filter(
    (d) => !excludedDeviceIds.has(d.id) || line.selectedDevices.some((sd) => sd.inventoryItemId === d.id)
  );
  const allConsumedElsewhere =
    line.imeiRequired && !loadingDevices && (rawAvailableDevices?.length ?? 0) > 0 && availableDevices.length === 0;

  const remainingQuantity =
    backendAvailableQuantity != null ? Math.max(backendAvailableQuantity - quantityUsedElsewhere, 0) : null;
  const quantityFullyClaimedElsewhere =
    backendAvailableQuantity != null && backendAvailableQuantity > 0 && remainingQuantity === 0;

  const toggleDevice = (device: InventoryItemDetail) => {
    if (!device.imeiOrSerialNumber) return;
    const alreadySelected = line.selectedDevices.some((d) => d.inventoryItemId === device.id);
    onChangeDevices(
      alreadySelected
        ? line.selectedDevices.filter((d) => d.inventoryItemId !== device.id)
        : [
            ...line.selectedDevices,
            {
              inventoryItemId: device.id,
              imeiOrSerialNumber: device.imeiOrSerialNumber,
              purchaseInvoiceNumber: device.currentPurchaseInvoiceNumber,
            },
          ]
    );
  };

  const removeDevice = (inventoryItemId: string) => {
    onChangeDevices(line.selectedDevices.filter((d) => d.inventoryItemId !== inventoryItemId));
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3">
      <div className="flex justify-between items-center">
        <span className="text-sm font-semibold text-gray-500">Product {index + 1}</span>
        {canRemove && (
          <button type="button" onClick={onRemove} className="text-xs text-red-600 hover:underline">
            Remove
          </button>
        )}
      </div>

      {isDuplicateOfEarlierRow && (
        <div className="bg-amber-50 text-amber-800 text-xs px-3 py-2 rounded-lg">
          This product is already added above. Consider updating the existing product row instead — quantities and
          devices below are shared with it and will be filtered accordingly.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <select
          value={line.productCategoryId}
          onChange={(e) => {
            const cat = categories.find((c) => c.id === e.target.value);
            onChangeCategory(e.target.value, cat?.name ?? "", !!cat?.imeiRequired);
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
        >
          <option value="">Category...</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={line.manufacturerId}
          onChange={(e) => {
            const mfr = manufacturers?.find((m) => m.id === e.target.value);
            onChangeManufacturer(e.target.value, mfr?.name ?? "");
          }}
          disabled={!line.productCategoryId}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50 disabled:text-gray-400"
        >
          <option value="">Select manufacturer...</option>
          {manufacturers?.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>

        <select
          value={line.modelId}
          onChange={(e) => {
            const model = models?.find((m) => m.id === e.target.value);
            onChangeModel(e.target.value, model?.name ?? "");
          }}
          disabled={!line.manufacturerId}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50 disabled:text-gray-400"
        >
          <option value="">Select model...</option>
          {models?.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>

        <input
          type="number"
          min={0}
          step="0.01"
          placeholder="Selling Price (optional)"
          value={line.price ?? ""}
          onChange={(e) => onChangePrice(e.target.value ? Number(e.target.value) : undefined)}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
        />
      </div>

      {line.productCategoryId && !category && (
        <div className="text-xs text-gray-400">Loading category info...</div>
      )}

      {line.imeiRequired ? (
        line.modelId ? (
          <div className="border border-gray-200 rounded-lg">
            <div className="px-3 py-2 border-b border-gray-200 text-xs font-semibold text-gray-500">
              Available Devices {loadingDevices ? "(loading...)" : `(${availableDevices.length})`}
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-gray-100">
              {availableDevices.map((d) => (
                <label key={d.id} className="flex items-center gap-3 px-3 py-2 text-xs hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={line.selectedDevices.some((sd) => sd.inventoryItemId === d.id)}
                    onChange={() => toggleDevice(d)}
                  />
                  <span className="font-mono">{d.imeiOrSerialNumber}</span>
                  <span className="text-gray-400">Inv: {d.currentPurchaseInvoiceNumber ?? "—"}</span>
                  <span className="text-gray-400">{d.purchaseTradingPartnerName ?? "—"}</span>
                  <span className="text-gray-400">{d.warranty ?? "No warranty"}</span>
                </label>
              ))}
              {!loadingDevices && allConsumedElsewhere && (
                <div className="px-3 py-3 text-xs text-gray-400">
                  No quantity available. All available devices for this product are already selected in this sale.
                </div>
              )}
              {!loadingDevices && !allConsumedElsewhere && availableDevices.length === 0 && (
                <div className="px-3 py-3 text-xs text-gray-400">No available devices for this product.</div>
              )}
            </div>
            {line.selectedDevices.length > 0 && (
              <div className="px-3 py-2 border-t border-gray-200 flex flex-wrap gap-1">
                {line.selectedDevices.map((d) => (
                  <span key={d.inventoryItemId} className="inline-flex items-center gap-1 bg-gray-100 text-xs px-2 py-1 rounded-full">
                    {d.imeiOrSerialNumber}
                    <button type="button" onClick={() => removeDevice(d.inventoryItemId)} className="text-gray-500 hover:text-red-600">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-gray-400">Select a model to see available devices.</div>
        )
      ) : (
        <div className="grid grid-cols-2 gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              Quantity to Sell
              {remainingQuantity != null && (
                <span className="text-gray-400 font-normal"> (Available Quantity: {remainingQuantity})</span>
              )}
            </label>
            <input
              type="number"
              min={1}
              max={remainingQuantity ?? undefined}
              value={line.quantity ?? 1}
              onChange={(e) => {
                const value = Number(e.target.value);
                onChangeQuantity(remainingQuantity != null ? Math.min(value, remainingQuantity) : value);
              }}
              disabled={quantityFullyClaimedElsewhere}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] disabled:bg-gray-50 disabled:text-gray-400"
            />
            {quantityFullyClaimedElsewhere && (
              <div className="text-xs text-gray-400 mt-1">
                No quantity available. The complete available stock is already included in this sale.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Compact IMEI/serial list for the confirmation table — shows all values inline up
 *  to a handful, otherwise collapses to a count with an expandable full list. */
function DeviceListCell({ devices }: { devices: SelectedDevice[] }) {
  const [expanded, setExpanded] = useState(false);
  if (devices.length === 0) return <span className="text-gray-400">—</span>;
  if (devices.length <= 3) {
    return <span className="font-mono">{devices.map((d) => d.imeiOrSerialNumber).join(", ")}</span>;
  }
  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="text-[#111827] underline decoration-dotted"
      >
        {devices.length} devices {expanded ? "(hide)" : "(show)"}
      </button>
      {expanded && (
        <div className="mt-1 max-h-24 overflow-y-auto font-mono text-[11px] leading-relaxed">
          {devices.map((d) => d.imeiOrSerialNumber).join(", ")}
        </div>
      )}
    </div>
  );
}