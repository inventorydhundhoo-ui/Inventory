import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { apiErrorMessage } from "../lib/apiError";
import { tradingPartnerService } from "../services/tradingPartnerService";
import type { TemporaryPasswordRequest, TradingPartner, TradingPartnerPayload } from "../types/tradingPartner";
import {
  TemporaryCredentialModal,
  type CredentialOperation,
} from "../components/tradingPartner/TemporaryCredentialModal";
import {
  OneTimeCredentialModal,
  type OneTimeCredential,
} from "../components/tradingPartner/OneTimeCredentialModal";

const emptyForm: TradingPartnerPayload = {
  name: "",
  organizationName: "",
  mobileNumber: "",
  alternateMobileNumber: "",
  email: "",
  gstNumber: "",
  address: "",
  city: "",
  state: "",
  country: "",
  pincode: "",
  remarks: "",
};

export default function TradingPartners() {
  const [searchParams] = useSearchParams();
  const searchParam = searchParams.get("search") ?? "";
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TradingPartnerPayload>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(searchParam);
  const [credentialOperation, setCredentialOperation] = useState<{
    partner: TradingPartner;
    operation: CredentialOperation;
  } | null>(null);
  const [credentialSubmitting, setCredentialSubmitting] = useState(false);
  const credentialSubmittingRef = useRef(false);
  const [credentialError, setCredentialError] = useState("");
  const [issuedCredential, setIssuedCredential] = useState<OneTimeCredential | null>(null);

  useEffect(() => setSearch(searchParam), [searchParam]);
  useEffect(() => () => setIssuedCredential(null), []);

  const { data: partners, isLoading } = useQuery({
    queryKey: ["trading-partners"],
    queryFn: tradingPartnerService.getAll,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["trading-partners"] });

  const createMutation = useMutation({
    mutationFn: tradingPartnerService.create,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      setError("");
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to create partner"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TradingPartnerPayload }) =>
      tradingPartnerService.update(id, payload),
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      setEditingId(null);
      setError("");
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Failed to update partner"),
  });

  const toggleMutation = useMutation({
    mutationFn: tradingPartnerService.toggleStatus,
    onSuccess: invalidate,
  });

  const revokeAccessMutation = useMutation({
    mutationFn: tradingPartnerService.revokeAccess,
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: tradingPartnerService.remove,
    onSuccess: invalidate,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, payload: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const startEdit = (id: string) => {
    const p = partners?.find((x) => x.id === id);
    if (!p) return;
    setForm({
      name: p.name,
      organizationName: p.organizationName ?? "",
      mobileNumber: p.mobileNumber,
      alternateMobileNumber: p.alternateMobileNumber ?? "",
      email: p.email ?? "",
      gstNumber: p.gstNumber ?? "",
      address: p.address ?? "",
      city: p.city ?? "",
      state: p.state ?? "",
      country: p.country ?? "",
      pincode: p.pincode ?? "",
      remarks: p.remarks ?? "",
    });
    setEditingId(id);
  };

  const cancelEdit = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  };

  const openCredentialOperation = (partner: TradingPartner, operation: CredentialOperation) => {
    setIssuedCredential(null);
    setCredentialError("");
    setCredentialOperation({ partner, operation });
  };

  const issueCredential = async (request: TemporaryPasswordRequest) => {
    if (!credentialOperation || credentialSubmittingRef.current) return;
    credentialSubmittingRef.current = true;
    setCredentialSubmitting(true);
    setCredentialError("");
    try {
      const response = credentialOperation.operation === "allow"
        ? await tradingPartnerService.allowAccess(credentialOperation.partner.id, request)
        : await tradingPartnerService.resetTemporaryPassword(credentialOperation.partner.id, request);
      if (!response.passwordIssued || !response.temporaryPassword) {
        throw new Error("The server did not return the one-time password.");
      }
      setIssuedCredential({
        customerName: response.partner.name,
        username: response.username,
        temporaryPassword: response.temporaryPassword,
      });
      setCredentialOperation(null);
      await invalidate();
    } catch (requestError: unknown) {
      setCredentialError(apiErrorMessage(requestError, "Unable to issue customer credentials."));
    } finally {
      credentialSubmittingRef.current = false;
      setCredentialSubmitting(false);
    }
  };

  const filtered = partners?.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.organizationName?.toLowerCase().includes(search.toLowerCase()) ||
      p.mobileNumber.includes(search)
  );

  return (
    <AppLayout title="Trading Partners">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Trading Partners</h2>
        <p className="text-gray-500">
          Single master for all suppliers, customers, dealers, and distributors.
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
              {editingId ? "Edit Partner" : "Add Trading Partner"}
            </h3>

            {error && (
              <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Organization</label>
              <input
                type="text"
                value={form.organizationName}
                onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Mobile Number *</label>
              <input
                type="text"
                required
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">GST Number</label>
              <input
                type="text"
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Alternate Mobile</label>
              <input
                type="text"
                value={form.alternateMobileNumber}
                onChange={(e) => setForm({ ...form, alternateMobileNumber: e.target.value })}
                className="form-control"
              />
            </div>

            <div className="pt-2 border-t border-gray-100">
              <label className="block text-sm font-medium mb-1">Address</label>
              <textarea
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                rows={2}
                className="form-control"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="City"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="form-control"
              />
              <input
                type="text"
                placeholder="State"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="form-control"
              />
              <input
                type="text"
                placeholder="Country"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="form-control"
              />
              <input
                type="text"
                placeholder="Pincode"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="form-control"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Remarks</label>
              <input
                type="text"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="form-control"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1 bg-[#111827] text-white rounded-lg py-2 font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {editingId ? "Update" : "Add Partner"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="px-4 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* List */}
        <div className="lg:col-span-2 space-y-3">
          <input
            type="text"
            placeholder="Search by name, organization, or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#D3D3D3] bg-white"
          />

          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[54rem] text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Name</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Mobile</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">City</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                    <th className="px-6 py-3 text-xs text-gray-400 uppercase">Access</th>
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
                  {!isLoading && filtered?.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-6 text-center text-gray-400">
                        No trading partners yet.
                      </td>
                    </tr>
                  )}
                  {filtered?.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{p.name}</div>
                        {p.organizationName && (
                          <div className="text-xs text-gray-400">{p.organizationName}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm">{p.mobileNumber}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{p.city ?? "Not Available"}</td>
                      <td className="px-6 py-4 text-sm">
                        <button
                          onClick={() => toggleMutation.mutate(p.id)}
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            p.status === "ACTIVE"
                              ? "bg-green-50 text-green-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {p.status === "ACTIVE" ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            p.accessStatus === "ALLOWED"
                              ? "bg-green-50 text-green-700"
                              : p.accessStatus === "PENDING"
                              ? "bg-yellow-50 text-yellow-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {p.accessStatus === "ALLOWED"
                            ? "Allowed"
                            : p.accessStatus === "PENDING"
                            ? "Pending"
                            : "Not Allowed"}
                        </span>
                        {p.accessRemark && (
                          <div className="text-xs text-gray-400 mt-1">{p.accessRemark}</div>
                        )}
                        <div className="mt-1">
                          {p.accessStatus === "ALLOWED" ? (
                            <div className="flex flex-col items-start gap-1">
                              <button
                                onClick={() => openCredentialOperation(p, "reset")}
                                className="text-xs text-slate-700 hover:underline"
                              >
                                Reset Temporary Password
                              </button>
                              <button
                                onClick={() => revokeAccessMutation.mutate(p.id)}
                                className="text-xs text-red-600 hover:underline"
                              >
                                Revoke Access
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => openCredentialOperation(p, "allow")}
                              className="text-xs text-[#111827] hover:underline"
                            >
                              Allow Access
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        <button
                          onClick={() => startEdit(p.id)}
                          className="text-sm text-[#111827] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${p.name}"?`)) {
                              deleteMutation.mutate(p.id);
                            }
                          }}
                          className="text-sm text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      {credentialOperation && (
        <TemporaryCredentialModal
          partner={credentialOperation.partner}
          operation={credentialOperation.operation}
          submitting={credentialSubmitting}
          serverError={credentialError}
          onCancel={() => {
            if (!credentialSubmittingRef.current) {
              setCredentialError("");
              setCredentialOperation(null);
            }
          }}
          onSubmit={issueCredential}
        />
      )}
      {issuedCredential && (
        <OneTimeCredentialModal
          credential={issuedCredential}
          onClose={() => setIssuedCredential(null)}
        />
      )}
    </AppLayout>
  );
}
