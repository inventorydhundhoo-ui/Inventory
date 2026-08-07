import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { settingsService, type CompanySettings } from "../services/settingsService";

export default function Settings() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Partial<CompanySettings> | null>(null);
  const [saved, setSaved] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: settingsService.get,
  });

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<CompanySettings>) => settingsService.update(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form) updateMutation.mutate(form);
  };

  if (isLoading || !form) {
    return (
      <AppLayout title="Settings">
        <div className="text-gray-400">Loading...</div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Settings">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Settings</h2>
        <p className="text-gray-500">Company information and system preferences.</p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
        {saved && (
          <div className="bg-green-50 text-green-700 text-sm px-4 py-2 rounded-lg">
            Settings saved.
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4">
          <h3 className="font-semibold text-gray-900">Company Information</h3>

          <div>
            <label className="block text-sm font-medium mb-1">Company Name</label>
            <input
              type="text"
              value={form.companyName ?? ""}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Address</label>
            <input
              type="text"
              value={form.address ?? ""}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Contact Number</label>
              <input
                type="text"
                value={form.contactNumber ?? ""}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={form.email ?? ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">GST Number</label>
            <input
              type="text"
              value={form.gstNumber ?? ""}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4">
          <h3 className="font-semibold text-gray-900">System Preferences</h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Date Format</label>
              <select
                value={form.dateFormat ?? "DD/MM/YYYY"}
                onChange={(e) => setForm({ ...form, dateFormat: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Default Export Format</label>
              <select
                value={form.defaultExportFormat ?? "XLSX"}
                onChange={(e) => setForm({ ...form, defaultExportFormat: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              >
                <option value="XLSX">Excel (.xlsx)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Default Warranty (months)</label>
              <input
                type="number"
                min={0}
                value={form.defaultWarrantyMonths ?? 12}
                onChange={(e) => setForm({ ...form, defaultWarrantyMonths: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Low Stock Threshold</label>
              <input
                type="number"
                min={0}
                value={form.lowStockThreshold ?? 10}
                onChange={(e) => setForm({ ...form, lowStockThreshold: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="bg-[#000000] text-white px-6 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {updateMutation.isPending ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </AppLayout>
  );
}