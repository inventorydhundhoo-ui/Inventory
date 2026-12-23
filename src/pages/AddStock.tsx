import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { purchaseService } from "../services/purchaseService";
import { tradingPartnerService } from "../services/tradingPartnerService";
import { productCategoryService } from "../services/productCategoryService";
import { TransactionSectionNav, PURCHASE_SECTION_ITEMS } from "../components/layout/TransactionSectionNav";
import type { ManualPurchaseLine } from "../types/manualPurchase";
import type { CategoryManufacturer, CategoryModel } from "../types/productCategory";
import { apiErrorMessage } from "../lib/apiError";

const emptyLine: ManualPurchaseLine = {
  productCategoryId: "",
  manufacturerId: "",
  modelId: "",
  quantity: 1,
};

export default function AddStock() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tradingPartnerId, setTradingPartnerId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [lines, setLines] = useState<ManualPurchaseLine[]>([{ ...emptyLine }]);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ batchId: string; batchNumber: string; invoiceNumber: string | null; imported: number; failed: number } | null>(null);

  const { data: partners } = useQuery({
    queryKey: ["trading-partners"],
    queryFn: tradingPartnerService.getAll,
  });

  const { data: categories } = useQuery({
    queryKey: ["product-categories"],
    queryFn: productCategoryService.getAll,
  });

  // Only quantity-based, fully-configured categories are valid here — serialized devices
  // must go through Excel (they need individual IMEIs, which this form doesn't collect),
  // and a category with no models yet can't be selected until it's finished being set up.
  const quantityCategories = (categories ?? []).filter((c) => !c.imeiRequired && !c.setupIncomplete);

  const submitMutation = useMutation({
    mutationFn: () =>
      purchaseService.createManualPurchase({
        tradingPartnerId,
        invoiceNumber: invoiceNumber || undefined,
        invoiceDate,
        lines,
      }),
    onSuccess: (batch) => {
      queryClient.invalidateQueries({ queryKey: ["purchase-batches"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-grouped"] });
      setResult({
        batchId: batch.batchId,
        batchNumber: batch.batchNumber ?? batch.batchId,
        invoiceNumber: batch.invoiceNumber,
        imported: batch.importedRecords,
        failed: batch.failedRecords,
      });
      setError("");
    },
    onError: (err: unknown) => setError(apiErrorMessage(err, "Failed to add stock")),
  });

  const updateLine = (index: number, patch: Partial<ManualPurchaseLine>) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  };

  // Changing category clears manufacturer + model; changing manufacturer clears model —
  // each product card keeps its own independent selections (spec §13).
  const handleCategoryChange = (index: number, productCategoryId: string) => {
    updateLine(index, { productCategoryId, manufacturerId: "", modelId: "" });
  };

  const handleManufacturerChange = (index: number, manufacturerId: string) => {
    updateLine(index, { manufacturerId, modelId: "" });
  };

  const addLine = () => setLines((prev) => [...prev, { ...emptyLine }]);
  const removeLine = (index: number) => setLines((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tradingPartnerId) {
      setError("Please select a trading partner");
      return;
    }
    for (const l of lines) {
      if (!l.productCategoryId) return setError("Please select a category.");
      if (!l.manufacturerId) return setError("Please select a manufacturer.");
      if (!l.modelId) return setError("Please select a model.");
      if (l.quantity <= 0) return setError("Quantity must be greater than zero.");
    }
    setError("");
    setResult(null);
    submitMutation.mutate();
  };

  if (categories && quantityCategories.length === 0) {
    return (
      <AppLayout title="Add Stock">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Purchase</h2>
          <p className="text-gray-500">Manage purchases, manual stock entries and supplier returns.</p>
        </div>

        <TransactionSectionNav items={PURCHASE_SECTION_ITEMS} />

        <div className="bg-orange-50 text-orange-700 p-4 rounded-lg text-sm">
          No ready-to-use, quantity-based product categories exist yet. Create one under Product
          Categories (with "IMEI Required" turned off, and at least one manufacturer/model configured)
          before adding stock directly here.
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Add Stock">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Purchase</h2>
        <p className="text-gray-500">Manage purchases, manual stock entries and supplier returns.</p>
      </div>

      <TransactionSectionNav items={PURCHASE_SECTION_ITEMS} />

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
        {error && (
          <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>
        )}

        {result && (
          <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-lg space-y-1">
            <div className="font-semibold">Invoice Batch {result.batchNumber ?? result.invoiceNumber ?? result.batchId} updated</div>
            <div>✅ {result.imported} product line(s) added</div>
            {result.failed > 0 && <div>⚠️ {result.failed} failed — check the batch for details</div>}
            <button
              type="button"
              onClick={() => navigate("/purchase")}
              className="underline font-medium"
            >
              View Purchase Invoice
            </button>
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-1">Trading Partner *</label>
              <select
                required
                value={tradingPartnerId}
                onChange={(e) => setTradingPartnerId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              >
                <option value="">Select supplier...</option>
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
              <label className="block text-sm font-medium mb-1">Purchase Invoice Date *</label>
              <input type="date" required value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {lines.map((line, i) => (
            <ProductLineCard
              key={i}
              index={i}
              line={line}
              categories={quantityCategories}
              canRemove={lines.length > 1}
              onChangeCategory={(categoryId) => handleCategoryChange(i, categoryId)}
              onChangeManufacturer={(manufacturerId) => handleManufacturerChange(i, manufacturerId)}
              onChangeModel={(modelId) => updateLine(i, { modelId })}
              onChangeQuantity={(quantity) => updateLine(i, { quantity })}
              onChangePrice={(price) => updateLine(i, { price })}
              onRemove={() => removeLine(i)}
            />
          ))}

          <button
            type="button"
            onClick={addLine}
            className="text-sm text-[#111827] hover:underline"
          >
            + Add another product
          </button>
        </div>

        <button
          type="submit"
          disabled={submitMutation.isPending}
          className="bg-[#111827] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {submitMutation.isPending ? "Adding Stock..." : "Add Stock"}
        </button>
      </form>
    </AppLayout>
  );
}

/** One product card with its own independent Category → Manufacturer → Model dependent
 *  dropdowns (spec §10–§13). Manufacturers/models are fetched per-card so switching Product 1
 *  never resets Product 2. */
function ProductLineCard({
  index,
  line,
  categories,
  canRemove,
  onChangeCategory,
  onChangeManufacturer,
  onChangeModel,
  onChangeQuantity,
  onChangePrice,
  onRemove,
}: {
  index: number;
  line: ManualPurchaseLine;
  categories: { id: string; name: string }[];
  canRemove: boolean;
  onChangeCategory: (categoryId: string) => void;
  onChangeManufacturer: (manufacturerId: string) => void;
  onChangeModel: (modelId: string) => void;
  onChangeQuantity: (quantity: number) => void;
  onChangePrice: (price: number | undefined) => void;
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

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3">
      <div className="flex justify-between items-center">
        <span className="text-sm font-semibold text-gray-500">Product {index + 1}</span>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="text-xs text-red-600 hover:underline"
          >
            Remove
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select
          value={line.productCategoryId}
          onChange={(e) => onChangeCategory(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
        >
          <option value="">Category...</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={line.manufacturerId}
          onChange={(e) => onChangeManufacturer(e.target.value)}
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
          onChange={(e) => onChangeModel(e.target.value)}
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
          min={1}
          placeholder="Quantity"
          value={line.quantity}
          onChange={(e) => onChangeQuantity(Number(e.target.value))}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
        />
        <input
          type="number"
          min={0}
          step="0.01"
          placeholder="Unit Price (optional)"
          value={line.price ?? ""}
          onChange={(e) => onChangePrice(e.target.value ? Number(e.target.value) : undefined)}
          className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] sm:col-span-2"
        />
      </div>
    </div>
  );
}
