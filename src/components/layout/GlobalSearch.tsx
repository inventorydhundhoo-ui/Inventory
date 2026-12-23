import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { displayValue, formatDate, formatDateTime, formatQuantity, formatStatus, statusClass } from "../../lib/formatters";
import { warrantyStatusLabel } from "../../lib/warrantyDisplay";
import { searchService } from "../../services/searchService";
import type { SearchResultItem, SearchResultType } from "../../types/search";

const GROUPS: { type: SearchResultType; label: string; key: keyof ReturnTypeShape }[] = [
  { type: "DEVICE", label: "Devices", key: "devices" },
  { type: "QUANTITY_PRODUCT", label: "Quantity-Based Products", key: "quantityProducts" },
  { type: "PURCHASE_BATCH", label: "Purchase Invoices", key: "purchaseBatches" },
  { type: "SALES_BATCH", label: "Sales Invoices", key: "salesBatches" },
  { type: "PURCHASE_INVOICE", label: "Purchase Invoices", key: "purchaseInvoices" },
  { type: "SALES_INVOICE", label: "Sales Invoices", key: "salesInvoices" },
  { type: "ADJUSTMENT", label: "Adjustments", key: "adjustments" },
  { type: "TRADING_PARTNER", label: "Trading Partners", key: "tradingPartners" },
];

type ReturnTypeShape = Awaited<ReturnType<typeof searchService.search>>;

function Field({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</div>
      <div className="truncate text-xs text-gray-700">{displayValue(value)}</div>
    </div>
  );
}

/** Compact one-line-per-side Warranty summary for DEVICE results — mirrors backend's
 *  supplierWarrantyStatus/customerWarrantyStatus (already resolved server-side, no extra
 *  request here). Keeps parity with the shared warrantyStatusLabel() wording used across
 *  Device Details / Warranty Monitor / Dashboard. */
function warrantySearchLine(status: SearchResultItem["supplierWarrantyStatus"] | SearchResultItem["customerWarrantyStatus"], endDate: string | null) {
  if (status === "NOT_ASSIGNED") return "Not Assigned";
  if (status === "STARTS_ON_SALE") return "Starts on Sale";
  if (status === "NONE") return "None";
  if (!status) return "—";
  const label = warrantyStatusLabel(status as "ACTIVE" | "EXPIRING_SOON" | "EXPIRED");
  if (status === "EXPIRED" || status === "ACTIVE" || status === "EXPIRING_SOON") {
    return endDate ? `${label} · ends ${formatDate(endDate)}` : label;
  }
  return label;
}

function ResultDetails({ item }: { item: SearchResultItem }) {
  if (item.type === "ADJUSTMENT") {
    return <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      <Field label="Reference" value={item.adjustmentReference} />
      <Field label="Action" value={item.adjustmentAction === "STOCK_IN" ? "Stock In" : "Stock Out"} />
      <Field label="Reason" value={item.adjustmentReason} />
      <Field label="Source" value={item.adjustmentSource} />
      <Field label="Products" value={formatQuantity(item.totalProducts)} />
      <Field label="Quantity" value={formatQuantity(item.totalQuantity)} />
      <Field label="Created By" value={item.createdBy} />
      <Field label="Created At" value={formatDateTime(item.uploadedAt)} />
    </div>;
  }

  if (item.type === "TRADING_PARTNER") {
    return <div className="mt-2 grid grid-cols-3 gap-x-4 gap-y-2">
      <Field label="Name" value={item.tradingPartnerName} />
      <Field label="Organization" value={item.organizationName} />
      <Field label="Mobile Number" value={item.mobileNumber} />
    </div>;
  }

  if (["PURCHASE_BATCH", "PURCHASE_INVOICE", "SALES_BATCH", "SALES_INVOICE"].includes(item.type)) {
    const purchase = item.type.startsWith("PURCHASE");
    return <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      <Field label="Batch ID" value={item.batchId} />
      <Field label={purchase ? "Current Purchase Invoice" : "Current Sales Invoice"} value={item.currentInvoiceNumber ?? (purchase ? item.purchaseInvoiceNumber : item.salesInvoiceNumber)} />
      <Field label="Previous Reference" value={item.previousReferences?.join(", ")} />
      <Field label={purchase ? "Supplier" : "Customer"} value={purchase ? item.supplierName : item.customerName} />
      <Field label="Uploaded" value={formatDateTime(item.uploadedAt)} />
      <Field label="Source File" value={item.sourceFileName} />
      <Field label="Total Records" value={formatQuantity(item.totalRecords)} />
      <Field label="Imported" value={formatQuantity(item.importedRecords)} />
      <Field label="Failed" value={formatQuantity(item.failedRecords)} />
    </div>;
  }

  const quantity = item.type === "QUANTITY_PRODUCT";
  return <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
    <Field label="Product Category" value={item.productCategoryName} />
    <Field label="Manufacturer" value={item.manufacturer} />
    <Field label="Model" value={item.modelVersion} />
    <Field label="IMEI/Serial Number" value={quantity ? "Not Applicable" : item.imeiOrSerialNumber} />
    <Field label="Current Status" value={formatStatus(item.status)} />
    {quantity && <Field label="Available Quantity" value={formatQuantity(item.availableQuantity)} />}
    {quantity && <Field label="Sold Quantity" value={formatQuantity(item.soldQuantity)} />}
    {quantity && <Field label="Stock Threshold" value={formatQuantity(item.lowStockThreshold)} />}
    {quantity && <Field label="Stock Difference" value={formatQuantity(item.stockDifference)} />}
    <Field label="Purchase Invoice" value={item.currentPurchaseInvoiceNumber} />
    <Field label="Purchase Import Reference" value={item.currentPurchaseBatchNumber} />
    <Field label="Supplier" value={item.supplierName} />
    <Field label="Purchase Invoice Date" value={formatDate(item.purchaseDate)} />
    <Field label="Purchase Price" value={item.purchasePrice} />
    <Field label="Sales Invoice" value={item.currentSalesInvoiceNumber} />
    <Field label="Sales Import Reference" value={item.currentSalesBatchNumber} />
    <Field label="Customer" value={item.customerName} />
    <Field label="Sales Invoice Date" value={formatDate(item.saleDate)} />
    <Field label="Sale Price" value={item.salePrice} />
    <Field label={quantity ? "Adjustment Information" : "Return Information"} value="Not Applicable" />
    {!quantity && (
      <>
        <Field label="Supplier Warranty" value={warrantySearchLine(item.supplierWarrantyStatus, item.supplierWarrantyEndDate)} />
        <Field label="Customer Warranty" value={warrantySearchLine(item.customerWarrantyStatus, item.customerWarrantyEndDate)} />
      </>
    )}
  </div>;
}

export function GlobalSearch() {
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), 300);
    return () => clearTimeout(timer);
  }, [term]);

  const { data, isError, isFetching } = useQuery({
    queryKey: ["global-search", debounced],
    queryFn: ({ signal }) => searchService.search(debounced, signal),
    enabled: debounced.length >= 2,
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const groups = data
    ? GROUPS.map((group) => ({ ...group, items: data[group.key] })).filter((group) => group.items.length > 0)
    : [];

  const select = (item: SearchResultItem) => {
    setOpen(false);
    setTerm("");
    navigate(item.navigationPath);
  };

  return <div ref={containerRef} className="relative w-full max-w-md">
    <input
      type="search"
      aria-label="Global search"
      placeholder="Search IMEI, product, adjustment, invoice, batch, partner..."
      value={term}
      onChange={(event) => { setTerm(event.target.value); setOpen(true); }}
      onFocus={() => setOpen(true)}
      className="w-full rounded-full border border-gray-200 bg-white px-4 py-2 text-sm text-gray-900 outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-200"
    />

    {open && debounced.length >= 2 && <div className="absolute left-1/2 top-full z-50 mt-2 max-h-[70vh] w-[min(48rem,calc(100vw-2rem))] -translate-x-1/2 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-xl">
      {isFetching && !data && <div className="px-4 py-6 text-center text-sm text-gray-500">Searching...</div>}
      {isError && <div className="px-4 py-6 text-center text-sm text-red-700">Unable to load search results.</div>}
      {!isFetching && !isError && groups.length === 0 && <div className="px-4 py-6 text-center text-sm text-gray-500">No matching records found.</div>}
      {groups.map((group) => <section key={group.type}>
        <div className="sticky top-0 border-y border-gray-200 bg-gray-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700 first:border-t-0">{group.label}</div>
        {group.items.map((item) => <button
          key={`${item.type}-${item.id}`}
          type="button"
          onClick={() => select(item)}
          className="block w-full border-b border-gray-100 px-4 py-3 text-left transition-colors last:border-0 hover:bg-gray-50 focus:bg-gray-100 focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="truncate text-sm font-semibold text-gray-900">{displayValue(item.title)}</div>
            <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold uppercase ${statusClass(item.status)}`}>{item.type.replace(/_/g, " ")}</span>
          </div>
          <ResultDetails item={item} />
        </button>)}
      </section>)}
    </div>}
  </div>;
}
