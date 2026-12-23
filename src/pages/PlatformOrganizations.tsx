import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { platformOrganizationService, type CreateOrganizationPayload, type OrganizationPage, type PlatformOrganization } from "../services/platformOrganizationService";
import { PasswordInput } from "../components/common/PasswordInput";

const emptyForm: CreateOrganizationPayload = {
  organizationName: "",
  organizationSlug: "",
  initialAdminName: "",
  initialAdminUsername: "",
  initialAdminEmail: "",
  initialAdminTemporaryPassword: "",
};

function apiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const code = error.response?.data?.code;
    if (code === "USERNAME_NOT_AVAILABLE") return "Username is not available";
    if (code === "EMAIL_ALREADY_REGISTERED") return "Email is already registered";
    return error.response?.data?.error || "The request could not be completed.";
  }
  return "The request could not be completed.";
}

export default function PlatformOrganizations() {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [deletionTarget, setDeletionTarget] = useState<PlatformOrganization | null>(null);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const queryKey = ["platform", "organizations", page];
  const organizations = useQuery({ queryKey, queryFn: () => platformOrganizationService.list(page) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["platform", "organizations"] });
  const totalPages = organizations.data?.totalPages;

  useEffect(() => {
    if (totalPages !== undefined && page >= totalPages && page > 0) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, totalPages]);

  const create = useMutation({
    mutationFn: platformOrganizationService.create,
    onSuccess: () => { setForm(emptyForm); setError(""); refresh(); },
    onError: (requestError) => setError(apiError(requestError)),
  });
  const lifecycle = useMutation({
    mutationFn: ({ action, id }: { action: "suspend" | "reactivate" | "retry"; id: string }) =>
      platformOrganizationService[action](id),
    onSuccess: refresh,
    onError: (requestError) => setError(apiError(requestError)),
  });
  const deletion = useMutation({
    mutationFn: ({ id, slug }: { id: string; slug: string }) => platformOrganizationService.delete(id, slug),
    onSuccess: (_, { id }) => {
      queryClient.setQueryData<OrganizationPage>(queryKey, (current) => current && ({
        ...current, organizations: current.organizations.filter((organization) => organization.id !== id),
      }));
      setDeletionTarget(null);
      return refresh();
    },
    onError: () => { void refresh(); },
  });

  const selectForDeletion = (organization: PlatformOrganization) => {
    setError("");
    deletion.reset();
    setDeletionTarget(organization);
  };

  const update = (field: keyof CreateOrganizationPayload, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    create.mutate({ ...form, organizationSlug: form.organizationSlug?.trim() || undefined });
  };
  const signOut = async () => { await logout(); navigate("/login", { replace: true }); };

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h1 className="text-2xl font-semibold text-slate-950">Organizations</h1><p className="text-sm text-slate-500">Provision and manage organization access.</p></div>
          <button onClick={signOut} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium">Logout</button>
        </header>
        {error && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Create organization</h2>
          <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
            <Field label="Organization name" value={form.organizationName} onChange={(v) => update("organizationName", v)} />
            <Field label="Organization slug (optional)" value={form.organizationSlug || ""} onChange={(v) => update("organizationSlug", v)} required={false} />
            <Field label="Initial admin name" value={form.initialAdminName} onChange={(v) => update("initialAdminName", v)} />
            <Field label="Initial admin username" value={form.initialAdminUsername} onChange={(v) => update("initialAdminUsername", v)} />
            <Field label="Initial admin email" type="email" value={form.initialAdminEmail} onChange={(v) => update("initialAdminEmail", v)} />
            <label className="text-sm font-medium text-slate-700">Temporary password
              <PasswordInput value={form.initialAdminTemporaryPassword} onChange={(event) => update("initialAdminTemporaryPassword", event.target.value)} minLength={12} required autoComplete="new-password" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <p className="text-xs text-slate-500 md:col-span-2">Use at least 12 characters with uppercase, lowercase, number, and special character.</p>
            <button disabled={create.isPending} className="rounded-lg bg-slate-950 px-4 py-2 font-medium text-white disabled:opacity-50 md:col-span-2">{create.isPending ? "Creating..." : "Create organization"}</button>
          </form>
        </section>

        <section className="space-y-3" aria-label="Organization list">
          {organizations.isLoading && <p>Loading organizations...</p>}
          {organizations.isError && <p className="text-red-700">Unable to load organizations.</p>}
          {organizations.data?.organizations.map((organization) => (
            <OrganizationCard key={organization.id} organization={organization}
              busy={lifecycle.isPending || deletion.isPending}
              act={(action) => lifecycle.mutate({ action, id: organization.id })}
              onDelete={() => selectForDeletion(organization)}
            />
          ))}
          {organizations.data?.organizations.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">No organizations yet.</p>}
          {totalPages !== undefined && totalPages > 1 && (
            <nav aria-label="Organization pages" className="flex items-center justify-end gap-3 text-sm">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button>
              <span>Page {page + 1} of {totalPages}</span>
              <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button>
            </nav>
          )}
        </section>
      </div>
      {deletionTarget && (
        <DeleteOrganizationDialog
          key={deletionTarget.id}
          organization={deletionTarget}
          pending={deletion.isPending}
          error={deletion.isError ? apiError(deletion.error) : ""}
          onCancel={() => setDeletionTarget(null)}
          onDelete={(slug) => deletion.mutate({ id: deletionTarget.id, slug })}
        />
      )}
    </main>
  );
}

function Field({ label, value, onChange, type = "text", required = true }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean }) {
  return <label className="text-sm font-medium text-slate-700">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>;
}

function OrganizationCard({ organization, busy, act, onDelete }: {
  organization: PlatformOrganization;
  busy: boolean;
  act: (action: "suspend" | "reactivate" | "retry") => void;
  onDelete: () => void;
}) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-4 sm:flex sm:items-start sm:justify-between sm:gap-4">
    <div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-950">{organization.name}</h3><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium">{organization.status === "DELETING" ? "Deletion pending" : organization.status}</span></div><p className="mt-1 text-sm text-slate-500">{organization.slug} · {organization.provisioningStep || "Not started"}</p>{organization.provisioningFailureReason && <p className="mt-2 text-sm text-red-700">{organization.provisioningFailureReason}</p>}</div>
    <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
      {organization.status === "ACTIVE" && <button disabled={busy} onClick={() => act("suspend")} className="rounded-lg border px-3 py-2 text-sm">Suspend</button>}
      {organization.status === "SUSPENDED" && <button disabled={busy} onClick={() => act("reactivate")} className="rounded-lg border px-3 py-2 text-sm">Reactivate</button>}
      {organization.status === "PROVISIONING_FAILED" && <button disabled={busy} onClick={() => act("retry")} className="rounded-lg bg-slate-950 px-3 py-2 text-sm text-white">Retry provisioning</button>}
      <button type="button" disabled={busy} onClick={onDelete} className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-40">
        {organization.status === "DELETING" ? "Retry deletion" : "Delete"}
      </button>
    </div>
  </article>;
}

function DeleteOrganizationDialog({ organization, pending, error, onCancel, onDelete }: {
  organization: PlatformOrganization;
  pending: boolean;
  error: string;
  onCancel: () => void;
  onDelete: (slug: string) => void;
}) {
  const [slug, setSlug] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmed = slug === organization.slug;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.open = true;
    }
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="delete-organization-title" aria-describedby="delete-organization-warning"
      onCancel={(event) => { event.preventDefault(); if (!pending) onCancel(); }}
      className="w-[calc(100%_-_2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-950/50">
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (confirmed && !pending) onDelete(slug);
      }}>
        <h2 id="delete-organization-title" className="text-lg font-semibold text-slate-950">Delete {organization.name}?</h2>
        <p id="delete-organization-warning" className="text-sm text-slate-700">
          This permanently removes this organization and its database records, including user accounts. This action cannot be undone.
        </p>
        <label className="block text-sm font-medium text-slate-700">
          Type <span className="font-mono font-semibold">{organization.slug}</span> to confirm
          <input autoFocus autoComplete="off" spellCheck={false} value={slug} disabled={pending}
            onChange={(event) => setSlug(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={pending} onClick={onCancel} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Cancel</button>
          <button type="submit" disabled={!confirmed || pending} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-40">
            {pending ? "Deleting..." : "Permanently delete"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
