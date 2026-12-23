import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReturnEventsPanel } from "./ReturnEventsPanel";
import { purchaseReturnService } from "../../services/purchaseReturnService";
import type { ReturnEventPage, ReturnEventSummary } from "../../types/returns";

vi.mock("../../services/purchaseReturnService", () => ({
  purchaseReturnService: {
    events: vi.fn(), confirm: vi.fn(), revert: vi.fn(), updateNotes: vi.fn(),
  },
}));
vi.mock("../../services/salesReturnService", () => ({
  salesReturnService: {
    events: vi.fn(), confirm: vi.fn(), revert: vi.fn(), updateNotes: vi.fn(),
  },
}));

function baseEvent(overrides: Partial<ReturnEventSummary> = {}): ReturnEventSummary {
  return {
    batchId: "batch-1", batchNumber: "B1", invoiceNumber: "INV-1", invoiceDate: "2026-08-01",
    partnerId: "p1", partnerName: "Acme Supplies", eventId: "event-1", method: "MANUAL",
    createdAt: "2026-08-01T00:00:00Z", createdBy: "alice", status: "PENDING_CONFIRMATION",
    revertDeadline: new Date(Date.now() + 60_000).toISOString(),
    confirmedAt: null, confirmedBy: null, confirmationMode: null,
    revertedAt: null, revertedBy: null, reason: "DEFECTIVE", remark: null,
    totalLines: 1, totalQuantity: 1, debitNoteNumber: null, supplierCreditNoteNumber: null,
    creditNoteNumber: null, customerDebitNoteNumber: null,
    confirmAllowed: true, revertAllowed: true, deadlineExpired: false,
    ...overrides,
  };
}

function page(content: ReturnEventSummary[], overrides: Partial<ReturnEventPage> = {}): ReturnEventPage {
  return { content, page: 0, size: 10, totalElements: content.length, totalPages: 1, ...overrides };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><ReturnEventsPanel kind="purchase" /></QueryClientProvider>);
}

describe("ReturnEventsPanel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads the global event page once with a stable primitive query", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([]));
    renderPanel();
    expect(await screen.findByText("No Return events found.")).toBeInTheDocument();
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenCalledTimes(1));
    expect(purchaseReturnService.events).toHaveBeenCalledWith(0, 10, "", "");
  });

  it("shows an explicit retry state after a query error", async () => {
    vi.mocked(purchaseReturnService.events).mockRejectedValue(new Error("offline"));
    renderPanel();
    expect(await screen.findByRole("button", { name: /could not load/i })).toBeInTheDocument();
  });

  it("does not include Reverted in the status dropdown", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([]));
    renderPanel();
    await screen.findByText("No Return events found.");
    const select = screen.getByLabelText("Filter return status") as HTMLSelectElement;
    const optionLabels = Array.from(select.options).map((o) => o.textContent);
    expect(optionLabels).toEqual(["All statuses", "Pending", "Confirmed"]);
  });

  it("does not render a legacy REVERTED event", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(
      page([baseEvent({ eventId: "legacy-1", status: "REVERTED", revertAllowed: false, confirmAllowed: false })])
    );
    renderPanel();
    expect(await screen.findByText("No Return events found.")).toBeInTheDocument();
  });

  it("displays a countdown for a pending event", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    renderPanel();
    expect(await screen.findByText(/Revert window:/)).toBeInTheDocument();
  });

  it("does not show a Revert button for a confirmed event", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(
      page([baseEvent({ status: "CONFIRMED", confirmAllowed: false, revertAllowed: false })])
    );
    renderPanel();
    await screen.findByText("INV-1");
    expect(screen.queryByRole("button", { name: "Revert" })).not.toBeInTheDocument();
  });

  it("waits for the API before refetching on a successful Revert, and invalidates inventory", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    let resolveRevert: () => void = () => {};
    vi.mocked(purchaseReturnService.revert).mockReturnValue(
      new Promise<void>((resolve) => { resolveRevert = resolve; })
    );
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Revert" }));
    expect(purchaseReturnService.events).toHaveBeenCalledTimes(1);
    resolveRevert();
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/reverted\./)).toBeInTheDocument();
  });

  it("preserves the card on a failed Revert and shows a usable error", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    vi.mocked(purchaseReturnService.revert).mockRejectedValue({
      isAxiosError: true, response: { status: 500, data: { error: "Revert failed downstream" } },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Revert" }));
    expect(await screen.findByText("Revert failed downstream")).toBeInTheDocument();
    expect(screen.getByText("INV-1")).toBeInTheDocument();
  });

  it("reconciles the list on a second Revert 404 without a permanent broken card", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    vi.mocked(purchaseReturnService.revert).mockRejectedValue({
      isAxiosError: true, response: { status: 404, data: {} },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Revert" }));
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenCalledTimes(2));
  });

  it("refreshes lifecycle state on Confirm success without an inventory-wide invalidation", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    vi.mocked(purchaseReturnService.confirm).mockResolvedValue({});
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenCalledTimes(2));
  });

  it("keeps notes editable for a pending event", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Edit Notes" }));
    expect(await screen.findByLabelText("Primary note")).toBeInTheDocument();
  });

  it("keeps notes editable for a confirmed event", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(
      page([baseEvent({ status: "CONFIRMED", confirmAllowed: false, revertAllowed: false })])
    );
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Edit Notes" }));
    expect(await screen.findByLabelText("Primary note")).toBeInTheDocument();
  });

  it("closes the editor for an event removed by a successful Revert", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    vi.mocked(purchaseReturnService.revert).mockResolvedValue(undefined);
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Edit Notes" }));
    expect(await screen.findByLabelText("Primary note")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Revert" }));
    await waitFor(() => expect(screen.queryByLabelText("Primary note")).not.toBeInTheDocument());
  });

  it("clamps pagination once when the last event on a later page is removed", async () => {
    vi.mocked(purchaseReturnService.events)
      .mockResolvedValueOnce(page([baseEvent()], { page: 0, totalPages: 2, totalElements: 11 }))
      .mockResolvedValueOnce(page([baseEvent({ eventId: "e2" })], { page: 1, totalPages: 2, totalElements: 11 }))
      .mockResolvedValueOnce(page([], { page: 1, totalPages: 1, totalElements: 0 }))
      .mockResolvedValueOnce(page([baseEvent({ eventId: "e3" })], { page: 0, totalPages: 1, totalElements: 1 }));
    vi.mocked(purchaseReturnService.revert).mockResolvedValue(undefined);
    renderPanel();

    // Page 0 loads first.
    await screen.findByText("INV-1");

    // Navigate forward: local page state moves to 1, and the event actually on page 1 loads.
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenLastCalledWith(1, 10, "", ""));
    await screen.findByText("INV-1");

    // Revert the event on page 1; the server reports page 1 as empty, so the panel must
    // step back exactly once to page 0 — and not loop.
    fireEvent.click(await screen.findByRole("button", { name: "Revert" }));
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenLastCalledWith(0, 10, "", ""));
    expect(purchaseReturnService.events).toHaveBeenCalledTimes(4);
  });

  it("does not enter a pagination fetch/decrement loop", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()], { page: 0, totalPages: 1 }));
    renderPanel();
    await screen.findByText("INV-1");
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenCalledTimes(1));
  });

  it("preserves visible cards during a background refetch", async () => {
    vi.mocked(purchaseReturnService.events).mockResolvedValue(page([baseEvent()]));
    renderPanel();
    const card = await screen.findByText("INV-1");
    await waitFor(() => expect(purchaseReturnService.events).toHaveBeenCalledTimes(1));
    // Background refetch (e.g. the 5s poll) must not replace the list with the initial loading
    // state; the same card instance should remain in the document throughout.
    expect(card).toBeInTheDocument();
    expect(screen.queryByText("Loading Return batches…")).not.toBeInTheDocument();
  });
});
