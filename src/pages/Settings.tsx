import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { settingsService, type CompanySettings } from "../services/settingsService";

export default function Settings() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Partial<CompanySettings> | null>(null);
  const [saved, setSaved] = useState(false);
  const [validationError, setValidationError] = useState("");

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
    const timeline = form?.returnRevertTimelineDays ?? 3;
    if (!Number.isInteger(timeline) || timeline < 0 || timeline > 30) {
      setValidationError("Return Revert Timeline must be a whole number from 0 to 30 days.");
      return;
    }
    setValidationError("");
    if (form) updateMutation.mutate({ ...form, returnRevertTimelineDays: timeline });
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
        {validationError ? <div role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{validationError}</div> : null}
        {updateMutation.isError ? <div role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">Settings could not be saved. Try again.</div> : null}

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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
              <label className="block text-sm font-medium mb-1" htmlFor="return-revert-days">Return Revert Timeline (Days)</label>
              <input id="return-revert-days" type="number" min={0} max={30} step={1}
                value={form.returnRevertTimelineDays ?? 3}
                onChange={(e) => setForm({ ...form, returnRevertTimelineDays: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]" />
              <p className="mt-1 text-xs text-gray-500">0 confirms new Returns immediately; they cannot be reverted. Changes affect new Returns only.</p>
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
          <h3 className="font-semibold text-gray-900">Partner Portal / Customer Support</h3>
          <p className="text-sm text-gray-500">
            Shown to Trading Partners on their portal sidebar. Leave blank to hide.
          </p>

          <div>
            <label className="block text-sm font-medium mb-1">Greeting Message</label>
            <textarea
              value={form.partnerGreetingMessage ?? ""}
              onChange={(e) => setForm({ ...form, partnerGreetingMessage: e.target.value })}
              rows={3}
              placeholder="Welcome back! We're happy to have you with us."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-1">Support Email</label>
              <input
                type="email"
                value={form.partnerSupportEmail ?? ""}
                onChange={(e) => setForm({ ...form, partnerSupportEmail: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Support Contact Number</label>
              <input
                type="tel"
                value={form.partnerSupportPhone ?? ""}
                onChange={(e) => setForm({ ...form, partnerSupportPhone: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Support Address</label>
            <textarea
              value={form.partnerSupportAddress ?? ""}
              onChange={(e) => setForm({ ...form, partnerSupportAddress: e.target.value })}
              rows={3}
              placeholder={"Dhundhoo Pvt Ltd\nM. Example Building\nMale', Maldives"}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
            />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4">
          <h3 className="font-semibold text-gray-900">System Preferences</h3>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
