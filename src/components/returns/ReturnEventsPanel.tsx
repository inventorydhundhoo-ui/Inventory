import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { purchaseReturnService } from "../../services/purchaseReturnService";
import { salesReturnService } from "../../services/salesReturnService";
import type { ReturnEventSummary } from "../../types/returns";
import { useInvalidateInventoryQueries } from "../../hooks/useInvalidateInventoryQueries";
import { apiErrorMessage } from "../../lib/apiError";

type Kind = "purchase" | "sales";
type Operation = "confirm" | "revert";
const PAGE_SIZE = 10;

export function ReturnEventsPanel({ kind, organizationName = "Dhundhoo" }: { kind: Kind; organizationName?: string }) {
  const service = kind === "purchase" ? purchaseReturnService : salesReturnService;
  const queryClient = useQueryClient();
  const invalidateInventory = useInvalidateInventoryQueries();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [editing, setEditing] = useState<ReturnEventSummary | null>(null);
  const [details, setDetails] = useState<ReturnEventSummary | null>(null);
  const [firstNote, setFirstNote] = useState("");
  const [secondNote, setSecondNote] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [notesError, setNotesError] = useState("");

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const events = useQuery({
    queryKey: [kind + "-return", "events", page, PAGE_SIZE, status, search],
    queryFn: () => service.events(page, PAGE_SIZE, status, search),
    placeholderData: keepPreviousData,
    // Poll only while the current server page actually has something to confirm; an
    // empty or fully-confirmed page has nothing that will change on its own, so
    // polling it every minute would just be wasted traffic.
    refetchInterval: (query) => {
      const content = query.state.data?.content ?? [];
      const hasPending = content.some((event) => event.status === "PENDING_CONFIRMATION");
      return hasPending ? 60000 : false;
    },
  });

  // Defensive, temporary compatibility filter: Phase 3 legacy cleanup has not run yet, so the
  // backend may still return REVERTED events (most likely when no status filter is applied). A
  // successfully reverted return has no ledger entries left and must never be displayed as an
  // active business record. This never mutates the cached page — it only derives a display list.
  const rawContent = events.data?.content ?? [];
  const visibleEvents = rawContent.filter((event) => event.status !== "REVERTED");

  // If a real Revert removed the only event(s) on the current (later) page, the server page is
  // genuinely empty — step back exactly one page. This intentionally checks the raw server page,
  // not the legacy-filtered view: a page that only *appears* empty because legacy REVERTED events
  // were filtered out client-side should show the normal empty state instead (Phase 3 migration
  // is the permanent fix for that pagination mismatch), not trigger a crawl through every page.
  useEffect(() => {
    if (!events.data || events.isFetching) return;
    if (events.data.content.length === 0 && page > 0) {
      setPage((value) => value - 1);
    }
  }, [events.data, events.isFetching, page]);

  // If the event currently open for note editing or details disappears from the live list — e.g.
  // reverted from another session, or removed by Phase 3 legacy filtering — close it safely
  // instead of continuing to reference/retry against a record that no longer exists.
  useEffect(() => {
    if (!events.data) return;
    const stillPresent = (event: ReturnEventSummary | null) =>
      !event || events.data!.content.some((candidate) => candidate.eventId === event.eventId);
    if (editing && !stillPresent(editing)) setEditing(null);
    if (details && !stillPresent(details)) setDetails(null);
  }, [events.data, editing, details]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: [kind + "-return", "events"] });

  const action = useMutation({
    mutationFn: async ({ event, operation }: { event: ReturnEventSummary; operation: Operation }) =>
      operation === "confirm" ? service.confirm(event.batchId, event.eventId) : service.revert(event.batchId, event.eventId),
    onMutate: () => { setActionError(""); setActionMessage(""); },
    onSuccess: (_data, variables) => {
      if (variables.operation === "revert") {
        // The canonical hook already covers this kind's Return Events query (as well as
        // eligibility, preview, and every inventory-affected screen), so calling refresh() here
        // too would invalidate the same events key twice for no benefit.
        invalidateInventory();
        if (editing?.eventId === variables.event.eventId) setEditing(null);
        if (details?.eventId === variables.event.eventId) setDetails(null);
        setActionMessage(`Return ${variables.event.invoiceNumber || variables.event.batchNumber} reverted.`);
      } else {
        // Confirm only changes lifecycle/event state; the current backend Confirm implementation
        // does not touch stock, so a full inventory invalidation is unnecessary here.
        refresh();
      }
    },
    onError: (error: unknown, variables) => {
      const httpStatus = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (variables.operation === "revert" && httpStatus === 404) {
        // The event is already gone (e.g. reverted from another session moments earlier).
        // Reconcile the list instead of showing a permanent broken card or a hard error.
        refresh();
        return;
      }
      if (httpStatus === 409) {
        // Lifecycle changed under us; keep the card, show the backend's message, and refresh
        // once so the card reflects current state without polling aggressively.
        refresh();
      }
      setActionError(apiErrorMessage(error, variables.operation === "confirm" ? "Confirm failed." : "Revert failed."));
    },
  });

  const notes = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      return kind === "purchase"
        ? purchaseReturnService.updateNotes(editing.batchId, editing.eventId,
            { debitNoteNumber: firstNote, supplierCreditNoteNumber: secondNote })
        : salesReturnService.updateNotes(editing.batchId, editing.eventId,
            { creditNoteNumber: firstNote, customerDebitNoteNumber: secondNote });
    },
    onMutate: () => setNotesError(""),
    onSuccess: () => { setEditing(null); refresh(); },
    onError: (error: unknown) => setNotesError(apiErrorMessage(error, "Notes update failed.")),
  });

  const beginEdit = (event: ReturnEventSummary) => {
    setEditing(event);
    setFirstNote(kind === "purchase" ? event.debitNoteNumber ?? "" : event.creditNoteNumber ?? "");
    setSecondNote(kind === "purchase" ? event.supplierCreditNoteNumber ?? "" : event.customerDebitNoteNumber ?? "");
  };

  return (
    <aside className="min-w-0 rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-200 p-4">
        <h3 className="font-semibold text-gray-900">Return Batches</h3>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input aria-label="Search returns" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            placeholder="Search invoice, batch or note" className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          <select aria-label="Filter return status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
            <option value="">All statuses</option><option value="PENDING_CONFIRMATION">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
          </select>
        </div>
      </div>
      {events.isLoading ? <PanelState>Loading Return batches…</PanelState>
        : events.isError ? <PanelState><button onClick={() => events.refetch()} className="underline">Could not load. Retry</button></PanelState>
        : visibleEvents.length === 0 ? <PanelState>No Return events found.</PanelState>
        : <div className="max-h-[68vh] divide-y divide-gray-100 overflow-y-auto">
            {visibleEvents.map((event) => {
              const remaining = event.revertDeadline ? new Date(event.revertDeadline).getTime() - now : 0;
              const canRevert = event.revertAllowed && remaining > 0;
              return <div key={event.eventId} className="p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div><div className="font-medium text-gray-900">{event.invoiceNumber || event.batchNumber}</div>
                    <div className="text-gray-500">{event.partnerName} · {event.method} · Qty {event.totalQuantity}</div></div>
                  <span className="rounded-full bg-gray-100 px-2 py-1 text-xs">{event.status.replace("_", " ")}</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-gray-600">
                  <span>{kind === "purchase" ? "Debit" : `${organizationName} credit`}: {firstNoteValue(event, kind) || "Pending"}</span>
                  <span>{kind === "purchase" ? "Supplier credit" : "Customer debit"}: {secondNoteValue(event, kind) || "Pending"}</span>
                </div>
                {event.status === "PENDING_CONFIRMATION" ? <div className="mt-2 text-xs text-amber-700">
                  {remaining > 0 ? `Revert window: ${formatRemaining(remaining)}` : "Revert window expired; refreshing status…"}
                </div> : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {event.confirmAllowed ? <ActionButton disabled={action.isPending} onClick={() => action.mutate({ event, operation: "confirm" })}>Confirm</ActionButton> : null}
                  {canRevert ? <ActionButton disabled={action.isPending} onClick={() => action.mutate({ event, operation: "revert" })}>Revert</ActionButton> : null}
                  <ActionButton disabled={notes.isPending} onClick={() => beginEdit(event)}>Edit Notes</ActionButton>
                  <ActionButton onClick={() => setDetails(details?.eventId === event.eventId ? null : event)}>View Details</ActionButton>
                </div>
                {details?.eventId === event.eventId ? <div className="mt-3 rounded bg-gray-50 p-3 text-xs">
                  Created {new Date(event.createdAt).toLocaleString()} by {event.createdBy}. {event.reason || "No reason"}
                  {event.remark ? ` — ${event.remark}` : ""}
                </div> : null}
              </div>;
            })}
          </div>}
      {events.isFetching && !events.isLoading ? <div className="px-4 py-2 text-xs text-gray-400">Refreshing…</div> : null}
      <div className="flex items-center justify-between border-t border-gray-200 p-3 text-sm">
        <button disabled={page === 0 || events.isFetching} onClick={() => setPage((value) => value - 1)}>Previous</button>
        <span>Page {page + 1} of {Math.max(1, events.data?.totalPages ?? 1)}</span>
        <button disabled={!events.data || page + 1 >= events.data.totalPages || events.isFetching} onClick={() => setPage((value) => value + 1)}>Next</button>
      </div>
      {editing ? <div className="border-t border-gray-200 p-4">
        <h4 className="mb-2 font-medium">Edit notes</h4>
        <div className="space-y-2"><input aria-label="Primary note" value={firstNote} onChange={(e) => setFirstNote(e.target.value)} maxLength={100}
          className="w-full rounded border px-3 py-2" /><input aria-label="Secondary note" value={secondNote} onChange={(e) => setSecondNote(e.target.value)} maxLength={100}
          className="w-full rounded border px-3 py-2" /></div>
        <div className="mt-2 flex gap-2"><ActionButton disabled={notes.isPending} onClick={() => notes.mutate()}>Save</ActionButton>
          <ActionButton onClick={() => setEditing(null)}>Cancel</ActionButton></div>
        {notesError ? <div role="alert" className="mt-2 text-xs text-red-700">{notesError}</div> : null}
      </div> : null}
      {actionMessage ? <div className="border-t border-gray-200 bg-blue-50 p-3 text-sm text-blue-800">{actionMessage}</div> : null}
      {actionError ? <div role="alert" className="border-t border-red-100 bg-red-50 p-3 text-sm text-red-700">{actionError}</div> : null}
    </aside>
  );
}

function PanelState({ children }: { children: React.ReactNode }) { return <div className="p-8 text-center text-sm text-gray-500">{children}</div>; }
function ActionButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-50 disabled:opacity-50">{children}</button>;
}
function firstNoteValue(event: ReturnEventSummary, kind: Kind) { return kind === "purchase" ? event.debitNoteNumber : event.creditNoteNumber; }
function secondNoteValue(event: ReturnEventSummary, kind: Kind) { return kind === "purchase" ? event.supplierCreditNoteNumber : event.customerDebitNoteNumber; }
function formatRemaining(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(seconds / 86400), hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60), rest = seconds % 60;
  return `${days}d ${hours}h ${minutes}m ${rest}s`;
}
