import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { displayValue, formatDate, formatQuantity, formatStatus, statusClass } from "../lib/formatters";
import {
  warrantyStatusBadgeClass,
  warrantyStatusLabel,
  formatWarrantyRemaining,
  computeWarrantyCoverage,
  formatLiability,
  calculateWarrantyEndDate,
  formatWarrantyBoundary
} from "../lib/warrantyDisplay";
import { apiErrorMessage } from "../lib/apiError";
import { useAuth } from "../context/AuthContext";
import { inventoryService } from "../services/inventoryService";
import { inventoryTransactionService } from "../services/inventoryTransactionService";
import { warrantyService } from "../services/warrantyService";
import type { WarrantySummary } from "../types/warranty";
import type { InventoryTransactionEntry } from "../types/inventoryTransaction";

function SummaryCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="panel px-4 py-3">
      <div className="data-label">{label}</div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: unknown }) {
  return <div><div className="data-label">{label}</div><div className="data-value">{displayValue(value)}</div></div>;
}

/** Route for the batch/return/adjustment this ledger event belongs to. batchId is
 *  always the internal id and is never shown to the user directly. */
function eventRoute(event: InventoryTransactionEntry): string | null {
  switch (event.transactionType) {
    case "PURCHASE":
    case "PURCHASE_RETURN":
      return `/purchase/batch/${event.batchId}`;
    case "SALE":
    case "SALES_RETURN":
      return `/sales/batch/${event.batchId}`;
    case "ADJUSTMENT_IN":
    case "ADJUSTMENT_OUT":
      return `/adjustments/${event.batchId}`;
    default:
      return null;
  }
}

function EventLink({ to, children }: { to: string | null; children: React.ReactNode }) {
  if (!to) return <span className="text-sm text-gray-400">{children}</span>;
  return <Link to={to} className="text-sm font-medium text-slate-700 hover:text-slate-900 hover:underline">{children}</Link>;
}

function LifecycleRow({ event, title, isSerialized }: { event: InventoryTransactionEntry; title: string; isSerialized: boolean }) {
  const partner = event.tradingPartnerName;
  const route = eventRoute(event);

  const invoiceLabel =
    event.transactionType === "SALES_RETURN" ? "Original Sales Invoice" :
    event.transactionType === "PURCHASE_RETURN" ? "Original Purchase Invoice" :
    event.transactionType === "SALE" ? "Sales Invoice" :
    event.transactionType === "PURCHASE" ? "Purchase Invoice" : null;

  const documentLabel =
    event.documentType === "CREDIT_NOTE" ? "Credit Note" :
    event.documentType === "DEBIT_NOTE" ? "Debit Note" : null;

  return (
    <div className="relative pl-8">
      <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-gray-400 bg-white" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
        <span className="text-xs text-gray-500">{formatDate(event.eventDate ?? event.createdAt)}</span>
      </div>
      <div className="mt-1.5 grid gap-x-6 gap-y-1 text-sm text-gray-600 sm:grid-cols-2">
        {partner && <div>{event.transactionType === "PURCHASE" || event.transactionType === "PURCHASE_RETURN" ? "Supplier" : "Customer"}: <span className="font-medium text-gray-900">{partner}</span></div>}
        {invoiceLabel && (event.currentInvoiceNumber || event.invoiceReferenceAtEvent) && (
          <div>{invoiceLabel}: <EventLink to={route}>{event.currentInvoiceNumber ?? event.invoiceReferenceAtEvent}</EventLink></div>
        )}
        {documentLabel && (
          <div>{documentLabel}: {event.documentNumber ? <EventLink to={route}>{event.documentNumber}</EventLink> : <span className="text-sm text-amber-600">Pending</span>}</div>
        )}
        {!isSerialized && <div>Quantity: <span className="font-medium text-gray-900">{formatQuantity(event.quantity)}</span></div>}
        {event.reason && <div>Reason: <span className="font-medium text-gray-900">{event.reason}</span></div>}
      </div>
      {event.remark && <p className="mt-1.5 text-sm italic text-gray-500">{event.remark}</p>}
    </div>
  );
}

/** Phase 2 — Warranty Start Date entry/edit control. Duration is always read-only, sourced
 *  from the WarrantyRecord (uploaded via Excel) — never entered here. `requireRemark` is true
 *  only when correcting an already-assigned start date (first assignment needs none). */
function SetWarrantyStartDateForm({
  durationMonths,
  currentStartDate,
  requireRemark,
  onSubmit,
  onCancel,
  isSaving,
  errorMessage,
}: {
  durationMonths: number;
  currentStartDate: string | null;
  requireRemark: boolean;
  onSubmit: (startDate: string, remark?: string) => void;
  onCancel: () => void;
  isSaving: boolean;
  errorMessage: string | null;
}) {
  const [startDate, setStartDate] = useState(currentStartDate ?? "");
  const [remark, setRemark] = useState("");
  const isValidDate = startDate.length > 0 && !Number.isNaN(new Date(startDate).getTime());
  const remarkOk = !requireRemark || remark.trim().length > 0;
  const previewEnd = useMemo(
    () => (startDate ? calculateWarrantyEndDate(startDate, durationMonths) : null),
    [startDate, durationMonths]
  );

  return (
    <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <div className="data-label">Warranty Duration</div>
          <div className="data-value">{durationMonths} months</div>
        </div>
        <div>
          <label className="data-label" htmlFor="warranty-start-date">Warranty Start Date *</label>
          <input
            id="warranty-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1 text-sm"
          />
        </div>
      </div>
      {requireRemark && (
        <div className="mt-2">
          <label className="data-label" htmlFor="warranty-remark">Reason for changing warranty start date *</label>
          <input
            id="warranty-remark"
            type="text"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1 text-sm"
          />
        </div>
      )}
      <div className="mt-2 text-xs text-gray-500">
        {previewEnd ? <>Expires <span className="font-medium text-gray-700">{formatWarrantyBoundary(previewEnd, "END")}</span></> : "Select a start date to preview the expiry date."}
      </div>
      {errorMessage && <p className="mt-2 text-xs text-red-600">{errorMessage}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={!isValidDate || !remarkOk || isSaving}
          onClick={() => onSubmit(startDate, requireRemark ? remark.trim() : undefined)}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSaving ? "Saving…" : "Save Start Date"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function WarrantySideDetail({ label, warranty, pendingMessage }: { label: string; warranty: WarrantySummary | null; pendingMessage: string }) {
  if (!warranty) {
    return <div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-gray-700">{label}</span>
        <span className="text-xs text-gray-400">{pendingMessage}</span>
      </div>
    </div>;
  }
  const startDatePending = warranty.dateStatus === "START_DATE_PENDING";
  return <div>
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${warrantyStatusBadgeClass(warranty.dateStatus)}`}>{warrantyStatusLabel(warranty.dateStatus)}</span>
    </div>
    <div className="mt-1 text-sm text-gray-900">{displayValue(warranty.partnerName)}</div>
    {startDatePending ? (
      <div className="text-xs text-gray-500">{warranty.durationMonths} months · Start date not yet selected</div>
    ) : (
      <div className="text-xs text-gray-500">{warranty.durationMonths} months · {formatWarrantyBoundary(warranty.startDate, "START")} → {formatWarrantyBoundary(warranty.endDate, "END")} · {formatWarrantyRemaining(warranty.endDate, warranty.dateStatus)}</div>
    )}
  </div>;
}

export default function DeviceDetails() {
  const { deviceId } = useParams<{ deviceId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [editingWarranty, setEditingWarranty] = useState<"SUPPLIER" | "CUSTOMER" | null>(null);
  const [warrantyError, setWarrantyError] = useState<string | null>(null);

  const canEditWarranty = user?.role !== "TRADING_PARTNER";

  const deviceQuery = useQuery({ queryKey: ["device-details", deviceId], queryFn: () => inventoryService.getById(deviceId!), enabled: Boolean(deviceId) });
  const historyQuery = useQuery({ queryKey: ["device-complete-history", deviceQuery.data?.imeiOrSerialNumber], queryFn: () => inventoryTransactionService.getByImei(deviceQuery.data!.imeiOrSerialNumber!), enabled: Boolean(deviceQuery.data?.imeiOrSerialNumber) });

  // Separate loading/error boundary from the rest of Device Details — a Warranty API
  // failure must never blank the whole page.
  const isSerialized = Boolean(deviceQuery.data?.imeiOrSerialNumber);
  const warrantyQuery = useQuery({
    queryKey: ["device-warranty-history", deviceQuery.data?.id],
    queryFn: () => warrantyService.getDeviceHistory(deviceQuery.data!.id),
    enabled: Boolean(deviceQuery.data?.id) && isSerialized,
  });

  // Phase 2 fix: the Warranty Start Date belongs to the whole Purchase/Sales Invoice,
  // never a single device — so this now calls the invoice-scoped batch endpoints
  // (keyed by the stable purchaseBatchId/salesBatchId, not the invoice-number text).
  const warrantyMutation = useMutation({
    mutationFn: ({ type, startDate, remark }: { type: "SUPPLIER" | "CUSTOMER"; startDate: string; remark?: string }) => {
      if (type === "SUPPLIER") {
        const purchaseBatchId = deviceQuery.data?.purchaseBatchId;
        if (!purchaseBatchId) throw new Error("This device has no purchase invoice to attach a supplier warranty to.");
        return warrantyService.setSupplierWarrantyStartDateForBatch(purchaseBatchId, startDate, remark);
      }
      const salesBatchId = deviceQuery.data?.salesBatchId;
      if (!salesBatchId) throw new Error("This device has no sales invoice to attach a customer warranty to.");
      return warrantyService.setCustomerWarrantyStartDateForBatch(salesBatchId, startDate, remark);
    },
    onSuccess: () => {
      setEditingWarranty(null);
      setWarrantyError(null);
      // Broad invalidation: this update can affect every device on the invoice and
      // the Warranty Report's pending/complete counts, not just this one device.
      queryClient.invalidateQueries({ queryKey: ["device-warranty-history"] });
      queryClient.invalidateQueries({ queryKey: ["warranty-monitor"] });
    },
    onError: (err: unknown) => {
      setWarrantyError(apiErrorMessage(err, "Failed to update warranty start date."));
    },
  });

  // Chronological order by real event date (business date when available), with
  // "Resold" derived purely from event order — never fabricated per-event status.
  const timeline = useMemo(() => {
    const events = [...(historyQuery.data ?? [])].sort(
      (a, b) => new Date(a.eventDate ?? a.createdAt).getTime() - new Date(b.eventDate ?? b.createdAt).getTime()
    );
    let hadReturn = false;
    return events.map((event) => {
      let title: string;
      switch (event.transactionType) {
        case "PURCHASE": title = "Purchased and added to inventory"; break;
        case "SALE": title = hadReturn ? "Resold" : "Sold"; break;
        case "SALES_RETURN": title = "Sales Return"; hadReturn = true; break;
        case "PURCHASE_RETURN": title = "Purchase Return"; break;
        case "ADJUSTMENT_IN": title = "Adjustment Increase"; break;
        case "ADJUSTMENT_OUT": title = "Adjustment Decrease"; break;
        default: title = formatStatus(event.transactionType);
      }
      return { event, title };
    });
  }, [historyQuery.data]);

  // Latest return event (either direction) for the conditional header Return card.
  // Complete return history remains visible in the Lifecycle regardless.
  const latestReturn = useMemo(() => {
    const returns = (historyQuery.data ?? []).filter(
      (e) => e.transactionType === "SALES_RETURN" || e.transactionType === "PURCHASE_RETURN"
    );
    if (returns.length === 0) return null;
    return returns.reduce((latest, e) =>
      new Date(e.eventDate ?? e.createdAt).getTime() > new Date(latest.eventDate ?? latest.createdAt).getTime() ? e : latest
    );
  }, [historyQuery.data]);

  if (deviceQuery.isLoading) return <AppLayout title="Device Details"><div className="panel loading-state">Loading device details...</div></AppLayout>;
  if (deviceQuery.isError || !deviceQuery.data) return <AppLayout title="Device Details"><div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center text-sm text-red-700">Unable to load device details.</div></AppLayout>;
  const device = deviceQuery.data;

  const hasSaleInvoice = Boolean(device.currentSalesInvoiceNumber ?? device.saleInvoiceNumber);
  const hasPurchaseInvoice = Boolean(device.currentPurchaseInvoiceNumber);
  const purchaseInvoiceDate = device.purchaseInvoiceDate ?? device.purchaseDate;
  const salesInvoiceDate = device.salesInvoiceDate ?? device.saleDate;

  const customerWarranty = warrantyQuery.data?.currentCustomerWarranty ?? null;
  const supplierWarranty = warrantyQuery.data?.supplierWarranty ?? null;

  const coverage = computeWarrantyCoverage(supplierWarranty?.endDate ?? null, customerWarranty?.endDate ?? null);
  const liabilityText = formatLiability(coverage, user?.organizationName ?? "Dhundhoo");

  // Phase 2 — three states per side:
  //  1. durationMissing:  no WarrantyRecord at all yet (Excel Warranty column not uploaded)
  //  2. startDatePending: WarrantyRecord exists with a duration, startDate not yet selected
  //  3. complete:         WarrantyRecord has both duration and startDate
  const supplierDurationMissing = hasPurchaseInvoice && !supplierWarranty;
  const supplierStartDatePending = supplierWarranty?.dateStatus === "START_DATE_PENDING";
  const customerDurationMissing = hasSaleInvoice && !customerWarranty;
  const customerStartDatePending = customerWarranty?.dateStatus === "START_DATE_PENDING";

  function copyImei() {
    if (!device.imeiOrSerialNumber || !navigator.clipboard) return;
    navigator.clipboard.writeText(device.imeiOrSerialNumber).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function startEditingWarranty(type: "SUPPLIER" | "CUSTOMER") {
    setWarrantyError(null);
    setEditingWarranty(type);
  }

  return <AppLayout title="Device Details">
    <div className="mb-5">
      <Link to="/inventory" className="text-sm text-gray-500 hover:underline">← Inventory</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h2 className="page-title">{displayValue(device.imeiOrSerialNumber)}</h2>
        {isSerialized && (
          <button type="button" onClick={copyImei} className="rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50">
            {copied ? "Copied" : "Copy"}
          </button>
        )}
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(device.status)}`}>{formatStatus(device.status)}</span>
      </div>
      <p className="mt-1 text-sm text-gray-500">{[device.productCategoryName, device.manufacturer, device.modelVersion].filter(Boolean).join(" • ")}</p>
    </div>

    {/* Responsive summary-card grid — cards wrap and reflow based on which are present. */}
    <div className="mb-4 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
      <SummaryCard label="Current Status">
        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(device.status)}`}>{formatStatus(device.status)}</span>
      </SummaryCard>

      {hasPurchaseInvoice && (
        <SummaryCard label="Purchase Invoice">
          <Link to={`/purchase/batch/${device.purchaseBatchId}`} className="text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline">
            {device.currentPurchaseInvoiceNumber}
          </Link>
          <div className="mt-0.5 text-xs text-gray-500">{formatDate(purchaseInvoiceDate)}</div>
          {device.purchaseTradingPartnerName && (
            <div className="mt-0.5 truncate text-xs text-gray-500">Supplier: <span className="text-gray-700">{device.purchaseTradingPartnerName}</span></div>
          )}
        </SummaryCard>
      )}

      {hasSaleInvoice && (
        <SummaryCard label="Sale Invoice">
          <Link to={`/sales/batch/${device.salesBatchId}`} className="text-sm font-semibold text-slate-700 hover:text-slate-900 hover:underline">
            {device.currentSalesInvoiceNumber ?? device.saleInvoiceNumber}
          </Link>
          <div className="mt-0.5 text-xs text-gray-500">{formatDate(salesInvoiceDate)}</div>
          {device.saleTradingPartnerName && (
            <div className="mt-0.5 truncate text-xs text-gray-500">Customer: <span className="text-gray-700">{device.saleTradingPartnerName}</span></div>
          )}
        </SummaryCard>
      )}

      {latestReturn && (
        <SummaryCard label={latestReturn.transactionType === "SALES_RETURN" ? "Latest Sales Return" : "Latest Purchase Return"}>
          {latestReturn.documentNumber ? (
            <EventLink to={eventRoute(latestReturn)}>
              {latestReturn.transactionType === "SALES_RETURN" ? "Credit Note: " : "Debit Note: "}{latestReturn.documentNumber}
            </EventLink>
          ) : (
            <span className="text-sm text-amber-600">
              {latestReturn.transactionType === "SALES_RETURN" ? "Credit Note Pending" : "Debit Note Pending"}
            </span>
          )}
          <div className="mt-0.5 text-xs text-gray-500">{formatDate(latestReturn.eventDate ?? latestReturn.createdAt)}</div>
          {latestReturn.tradingPartnerName && (
            <div className="mt-0.5 truncate text-xs text-gray-500">
              {latestReturn.transactionType === "SALES_RETURN" ? "Customer: " : "Supplier: "}
              <span className="text-gray-700">{latestReturn.tradingPartnerName}</span>
            </div>
          )}
        </SummaryCard>
      )}
    </div>

    {/* Single current warranty summary — supersedes the old separate bordered panel. */}
    {isSerialized && (
      <div className="panel mb-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="section-title">Warranty</h3>
          <div className="flex items-center gap-3">
            <Link to="/reports?tab=warranty" className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline">Warranty Report →</Link>
            {warrantyQuery.data && warrantyQuery.data.customerWarrantyHistory.length > 1 && (
              <Link to={`/warranty/monitor?device=${device.id}`} className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline">Warranty History →</Link>
            )}
          </div>
        </div>

        {warrantyQuery.isLoading && <div className="mt-3 text-sm text-gray-500">Loading warranty…</div>}
        {warrantyQuery.isError && <div className="mt-3 text-sm text-red-700">Unable to load warranty information.</div>}

        {!warrantyQuery.isLoading && !warrantyQuery.isError && (
          <>
            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              <div>
                <WarrantySideDetail label="Supplier Warranty" warranty={supplierWarranty} pendingMessage="Not Assigned" />
                {supplierDurationMissing && (
                  <p className="mt-2 text-xs text-amber-700">
                    Warranty duration is missing. Update the Warranty value through the invoice Excel warranty workflow before selecting a start date.
                  </p>
                )}
                {canEditWarranty && supplierWarranty && editingWarranty !== "SUPPLIER" && (
                  <button type="button" onClick={() => startEditingWarranty("SUPPLIER")} className="mt-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:underline">
                    {supplierStartDatePending ? "Save Start Date" : "Edit Start Date"}
                  </button>
                )}
                {editingWarranty === "SUPPLIER" && supplierWarranty && (
                  <SetWarrantyStartDateForm
                    durationMonths={supplierWarranty.durationMonths}
                    currentStartDate={supplierWarranty.startDate}
                    requireRemark={!supplierStartDatePending}
                    isSaving={warrantyMutation.isPending}
                    errorMessage={warrantyError}
                    onCancel={() => { setEditingWarranty(null); setWarrantyError(null); }}
                    onSubmit={(startDate, remark) => warrantyMutation.mutate({ type: "SUPPLIER", startDate, remark })}
                  />
                )}
              </div>

              <div>
                <WarrantySideDetail
                  label="Customer Warranty"
                  warranty={customerWarranty}
                  pendingMessage={hasSaleInvoice ? "Not Assigned" : "Starts after sale"}
                />
                {customerDurationMissing && (
                  <p className="mt-2 text-xs text-amber-700">
                    Warranty duration is missing. Update the Warranty value through the invoice Excel warranty workflow before selecting a start date.
                  </p>
                )}
                {canEditWarranty && customerWarranty && editingWarranty !== "CUSTOMER" && (
                  <button type="button" onClick={() => startEditingWarranty("CUSTOMER")} className="mt-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:underline">
                    {customerStartDatePending ? "Save Start Date" : "Edit Start Date"}
                  </button>
                )}
                {editingWarranty === "CUSTOMER" && customerWarranty && (
                  <SetWarrantyStartDateForm
                    durationMonths={customerWarranty.durationMonths}
                    currentStartDate={customerWarranty.startDate}
                    requireRemark={!customerStartDatePending}
                    isSaving={warrantyMutation.isPending}
                    errorMessage={warrantyError}
                    onCancel={() => { setEditingWarranty(null); setWarrantyError(null); }}
                    onSubmit={(startDate, remark) => warrantyMutation.mutate({ type: "CUSTOMER", startDate, remark })}
                  />
                )}
              </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-3 text-sm">
              {coverage.kind === "incomplete" && <span className="text-gray-500">Warranty details incomplete</span>}
              {coverage.kind === "covered" && <span className="font-medium text-green-700">Covered under supplier warranty</span>}
              {coverage.kind === "liability" && <span className="font-medium text-red-700">{liabilityText}</span>}
            </div>
          </>
        )}
      </div>
    )}

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
      <section className="panel overflow-hidden">
        <div className="border-b border-gray-200 px-6 py-4"><h3 className="section-title">Device Lifecycle</h3></div>
        {historyQuery.isLoading && <div className="loading-state">Loading lifecycle...</div>}
        {historyQuery.isError && <div className="empty-state text-red-700">Unable to load device history.</div>}
        {!historyQuery.isLoading && !historyQuery.isError && timeline.length === 0 && <div className="empty-state">No lifecycle events recorded for this device.</div>}
        {timeline.length > 0 && (
          <div className="space-y-5 px-6 py-5">
            {timeline.map(({ event, title }, idx) => (
              <div key={event.id} className={idx < timeline.length - 1 ? "border-l border-gray-200 pb-5 -ml-px" : ""}>
                <LifecycleRow event={event} title={title} isSerialized={isSerialized} />
              </div>
            ))}
          </div>
        )}
      </section>

      <aside>
        <div className="panel p-6">
          <h3 className="section-title">Device Information</h3>
          <div className="mt-4 grid gap-4">
            <Field label="IMEI/Serial Number" value={device.imeiOrSerialNumber} />
            <Field label="Category" value={device.productCategoryName} />
            <Field label="Manufacturer" value={device.manufacturer} />
            <Field label="Model/Version" value={device.modelVersion} />
          </div>
        </div>
      </aside>
    </div>
  </AppLayout>;
}
