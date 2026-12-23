import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { apiErrorMessage } from "../lib/apiError";
import { productCategoryService } from "../services/productCategoryService";
import type {
  ProductCategory,
  ProductCategoryPayload,
  ManufacturerPayload,
  ModelPayload,
} from "../types/productCategory";

let tempIdCounter = 0;
/** Client-only key so React can track manufacturer/model rows before they have a real id.
 *  Never sent to the backend — see stripTempIds(). */
const tempId = () => `temp-${++tempIdCounter}`;

type ModelForm = ModelPayload & { _key: string };
type ManufacturerForm = Omit<ManufacturerPayload, "models"> & { _key: string; models: ModelForm[] };

const emptyModel = (): ModelForm => ({
  _key: tempId(),
  name: "",
  lowStockThreshold: undefined,
});

const emptyManufacturer = (): ManufacturerForm => ({
  _key: tempId(),
  name: "",
  models: [emptyModel()],
});

const emptyForm = (): { name: string; description: string; manufacturers: ManufacturerForm[]; imeiRequired: boolean } => ({
  name: "",
  description: "",
  manufacturers: [emptyManufacturer()],
  imeiRequired: false,
});

type FormState = ReturnType<typeof emptyForm>;

/** Strips the client-only `_key` fields before sending to the API, but keeps real `id`s so
 *  renames preserve identity (spec §8). Threshold travels with each model — Warranty is
 *  entered through Purchase/Sales Excel, not configured here. */
function stripTempIds(form: FormState): ProductCategoryPayload {
  return {
    name: form.name,
    description: form.description,
    imeiRequired: form.imeiRequired,
    manufacturers: form.manufacturers.map((m) => ({
      id: m.id,
      name: m.name,
      models: m.models.map((mo) => ({
        id: mo.id,
        name: mo.name,
        lowStockThreshold: mo.lowStockThreshold,
      })),
    })),
  };
}

export default function ProductCategories() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: categories, isLoading } = useQuery({
    queryKey: ["product-categories"],
    queryFn: productCategoryService.getAll,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["product-categories"] });

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setError("");
  };

  const createMutation = useMutation({
    mutationFn: productCategoryService.create,
    onSuccess: () => {
      invalidate();
      resetForm();
    },
    onError: (err: unknown) => setError(apiErrorMessage(err, "Failed to create category")),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ProductCategoryPayload }) =>
      productCategoryService.update(id, payload),
    onSuccess: () => {
      invalidate();
      resetForm();
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to update category"),
  });

  const toggleMutation = useMutation({
    mutationFn: productCategoryService.toggleActive,
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: productCategoryService.remove,
    onSuccess: invalidate,
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to delete category"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) return setError("Category Name is required.");
    if (form.manufacturers.length === 0) return setError("At least one manufacturer must be added.");
    for (const m of form.manufacturers) {
      if (!m.name.trim()) return setError("Manufacturer is required.");
      if (m.models.length === 0) return setError(`At least one model is required for manufacturer "${m.name}".`);
      for (const mo of m.models) {
        if (!mo.name.trim()) return setError("Model name is required.");
        if (mo.lowStockThreshold === undefined || mo.lowStockThreshold === null) {
          return setError(`Low-stock threshold is required for model "${mo.name}".`);
        }
        if (mo.lowStockThreshold < 0) {
          return setError(`Low-stock threshold cannot be negative for model "${mo.name}".`);
        }
      }
    }

    const payload = stripTempIds(form);

    if (editingId) {
      updateMutation.mutate({ id: editingId, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const startEdit = (cat: ProductCategory) => {
    setForm({
      name: cat.name,
      description: cat.description ?? "",
      manufacturers: cat.manufacturers.length
        ? cat.manufacturers.map((m) => ({
            _key: tempId(),
            id: m.id,
            name: m.name,
            models: m.models.length
              ? m.models.map((mo) => ({
                  _key: tempId(),
                  id: mo.id,
                  name: mo.name,
                  lowStockThreshold: mo.lowStockThreshold ?? undefined,
                }))
              : [emptyModel()],
          }))
        : [emptyManufacturer()],
      imeiRequired: cat.imeiRequired,
    });
    setEditingId(cat.id);
    setError("");
  };

  // ---- manufacturer/model row helpers ----

  const updateManufacturerName = (index: number, name: string) => {
    setForm((prev) => ({
      ...prev,
      manufacturers: prev.manufacturers.map((m, i) => (i === index ? { ...m, name } : m)),
    }));
  };

  const addManufacturer = () => {
    setForm((prev) => ({ ...prev, manufacturers: [...prev.manufacturers, emptyManufacturer()] }));
  };

  const removeManufacturer = (index: number) => {
    setForm((prev) => ({
      ...prev,
      manufacturers: prev.manufacturers.filter((_, i) => i !== index),
    }));
  };

  const updateModelField = (
    mIndex: number,
    moIndex: number,
    field: "name" | "lowStockThreshold",
    value: string | number | undefined
  ) => {
    setForm((prev) => ({
      ...prev,
      manufacturers: prev.manufacturers.map((m, i) =>
        i === mIndex
          ? { ...m, models: m.models.map((mo, j) => (j === moIndex ? { ...mo, [field]: value } : mo)) }
          : m
      ),
    }));
  };

  const addModel = (mIndex: number) => {
    setForm((prev) => ({
      ...prev,
      manufacturers: prev.manufacturers.map((m, i) =>
        i === mIndex ? { ...m, models: [...m.models, emptyModel()] } : m
      ),
    }));
  };

  const removeModel = (mIndex: number, moIndex: number) => {
    setForm((prev) => ({
      ...prev,
      manufacturers: prev.manufacturers.map((m, i) =>
        i === mIndex ? { ...m, models: m.models.filter((_, j) => j !== moIndex) } : m
      ),
    }));
  };

  return (
    <AppLayout title="Product Categories">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Product Categories</h2>
        <p className="text-gray-500">
          Standardized categories, manufacturers and models used across Purchase, Sales and Add Stock.
          Low Stock Threshold is configured per model. Warranty is entered per serialized device through Purchase or Sales Excel.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-1">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4"
          >
            <h3 className="font-semibold text-gray-900">
              {editingId ? "Edit Category" : "Add Category"}
            </h3>

            {error && (
              <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
                placeholder="e.g. GPS Tracker"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Manufacturers and Models *</label>
              <div className="space-y-3">
                {form.manufacturers.map((m, mIndex) => (
                  <div
                    key={m._key ?? m.id ?? mIndex}
                    className="border border-gray-200 rounded-lg p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder={`Manufacturer ${mIndex + 1} *`}
                        value={m.name}
                        onChange={(e) => updateManufacturerName(mIndex, e.target.value)}
                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]"
                      />
                      {form.manufacturers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeManufacturer(mIndex)}
                          className="text-xs text-red-600 hover:underline whitespace-nowrap"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="pl-3 space-y-3">
                      {m.models.map((mo, moIndex) => (
                        <div
                          key={mo._key ?? mo.id ?? moIndex}
                          className="border border-gray-100 rounded-lg p-2 space-y-2 bg-gray-50/50"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder={`Model ${moIndex + 1} *`}
                              value={mo.name}
                              onChange={(e) => updateModelField(mIndex, moIndex, "name", e.target.value)}
                              className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]"
                            />
                            {m.models.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeModel(mIndex, moIndex)}
                                className="text-xs text-red-600 hover:underline whitespace-nowrap"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs text-gray-500 mb-0.5">Low Stock Threshold *</label>
                            <input
                              type="number"
                              min={0}
                              required
                              placeholder="Required"
                              value={mo.lowStockThreshold ?? ""}
                              onChange={(e) =>
                                updateModelField(
                                  mIndex,
                                  moIndex,
                                  "lowStockThreshold",
                                  e.target.value ? Number(e.target.value) : undefined
                                )
                              }
                              className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#D3D3D3]"
                            />
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => addModel(mIndex)}
                        className="text-xs text-[#111827] hover:underline"
                      >
                        + Add Model
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addManufacturer}
                  className="text-sm text-[#111827] hover:underline"
                >
                  + Add Another Manufacturer
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.imeiRequired}
                onChange={(e) => setForm({ ...form, imeiRequired: e.target.checked })}
                className="rounded"
              />
              IMEI/Serial Number Required
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1 bg-[#111827] text-white rounded-lg py-2 font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {editingId ? "Update" : "Add Category"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* List */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Name</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Manufacturers</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Models</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI Req.</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Actions</th>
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
                  {!isLoading && categories?.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-6 text-center text-gray-400">
                        No categories yet — add your first one.
                      </td>
                    </tr>
                  )}
                  {categories?.map((cat) => (
                    <Fragment key={cat.id}>
                      <tr className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expandedId === cat.id ? null : cat.id)}
                            className="font-medium text-gray-900 hover:underline text-left"
                          >
                            {cat.name}
                          </button>
                          {cat.setupIncomplete && (
                            <div className="text-xs text-amber-600 mt-1">
                              Category setup incomplete. Please add at least one model before using this category for new stock.
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">{cat.manufacturersCount}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">{cat.modelsCount}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className="px-2 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                            {cat.imeiRequired ? "Yes" : "No"}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <button
                            onClick={() => toggleMutation.mutate(cat.id)}
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              cat.active ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
                            }`}
                          >
                            {cat.active ? "Active" : "Disabled"}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => startEdit(cat)}
                            className="text-sm text-[#111827] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete category "${cat.name}"?`)) {
                                deleteMutation.mutate(cat.id);
                              }
                            }}
                            className="text-sm text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                      {expandedId === cat.id && (
                        <tr className="bg-gray-50">
                          <td colSpan={6} className="px-6 py-4">
                            {cat.manufacturers.length === 0 ? (
                              <div className="text-sm text-gray-400">No manufacturers configured.</div>
                            ) : (
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                                {cat.manufacturers.map((m) => (
                                  <div key={m.id}>
                                    <div className="text-sm font-semibold text-gray-900">{m.name}</div>
                                    {m.models.length === 0 ? (
                                      <div className="text-xs text-gray-400">No models configured</div>
                                    ) : (
                                      <ul className="text-xs text-gray-600 mt-1 space-y-1">
                                        {m.models.map((mo) => (
                                          <li key={mo.id}>
                                            <span className="text-gray-800">- {mo.name}</span>
                                            <div className="text-gray-500 pl-3">
                                              Threshold: {mo.lowStockThreshold ?? "—"}
                                            </div>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
