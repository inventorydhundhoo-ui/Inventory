import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { inventoryService } from "../services/inventoryService";
import { productCategoryService } from "../services/productCategoryService";
import type { GroupedInventoryItem, InventoryItemDetail } from "../types/inventoryItem";
import type { ProductActivityTransaction } from "../types/inventoryTransaction";
import { inventoryTransactionService } from "../services/inventoryTransactionService";
import { displayValue, formatDate, formatDateTime, formatQuantity, formatStatus } from "../lib/formatters";

function DeviceDetail({ item, onClose }: { item: InventoryItemDetail; onClose: () => void }) {
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900">{displayValue(value)}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-end z-50" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-lg text-gray-900">Device History</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
        </div>

        <div className="mb-4">
          <span
            className={`px-2 py-1 rounded-full text-xs font-semibold ${
              item.status === "AVAILABLE" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-700"
            }`}
          >
            {item.status ?? "Quantity Item"}
          </span>
        </div>

        <h4 className="text-xs font-semibold text-gray-400 uppercase mb-1 mt-4">Product</h4>
        {row("Category", item.productCategoryName)}
        {row("Manufacturer", item.manufacturer)}
        {row("Model", item.modelVersion)}
        {row("IMEI/Serial Number", item.imeiOrSerialNumber ?? "Not Applicable")}
        {row("Warranty", item.warranty)}

        <h4 className="text-xs font-semibold text-gray-400 uppercase mb-1 mt-4">Purchase</h4>
        {row("Purchase Import Reference", item.currentPurchaseBatchNumber)}
        {row("Purchase Date", formatDate(item.purchaseDate))}
        {row("Supplier", item.purchaseTradingPartnerName)}
        {row("Purchase Invoice", item.currentPurchaseInvoiceNumber)}
        {row("Previous Batch Reference", item.purchasePreviousReferences?.join(", "))}
        {row("Invoice Status", formatStatus(item.purchaseInvoiceStatus))}
        {row("Invoice Date", formatDate(item.purchaseInvoiceDate))}
        {row("Purchase Import File", item.purchaseImportFile)}
        {row("Purchase Price", item.purchasePrice)}

        <h4 className="text-xs font-semibold text-gray-400 uppercase mb-1 mt-4">Sale</h4>
        {row("Status", formatStatus(item.status === "SOLD" || item.status === "PRE_SOLD" ? item.status : "AVAILABLE"))}
        {row("Sale Batch", item.currentSalesBatchNumber)}
        {row("Sale Date", formatDate(item.saleDate))}
        {row("Customer", item.saleTradingPartnerName)}
        {row("Sale Invoice", item.currentSalesInvoiceNumber)}
        {row("Previous Sales Reference", item.salesPreviousReferences?.join(", "))}
        {row("Sale Price", item.salePrice)}

        <DeviceHistoryTimeline imei={item.imeiOrSerialNumber} />
      </div>
    </div>
  );
}

function DeviceHistoryTimeline({ imei }: { imei: string | null }) {
  const { data: history, isLoading } = useQuery({
    queryKey: ["inventory-history-imei", imei],
    queryFn: () => inventoryTransactionService.getByImei(imei!),
    enabled: !!imei,
  });

  if (!imei) return null;

  const typeLabel: Record<string, string> = {
    PURCHASE: "Purchased",
    SALE: "Sold",
    RETURN: "Returned",
    ADJUSTMENT_IN: "Adjustment In",
    ADJUSTMENT_OUT: "Adjustment Out",
  };

  const typeColor: Record<string, string> = {
    PURCHASE: "bg-green-50 text-green-700",
    SALE: "bg-blue-50 text-blue-700",
    RETURN: "bg-orange-50 text-orange-700",
    ADJUSTMENT_IN: "bg-green-50 text-green-700",
    ADJUSTMENT_OUT: "bg-red-50 text-red-700",
  };

  return (
    <>
      <h4 className="text-xs font-semibold text-gray-400 uppercase mb-1 mt-4">Full History</h4>
      {isLoading && <div className="text-sm text-gray-400 py-2">Loading...</div>}
      {!isLoading && (!history || history.length === 0) && (
        <div className="text-sm text-gray-400 py-2">No history yet.</div>
      )}
      <div className="space-y-2">
        {history?.map((h) => (
          <div key={h.id} className="border border-gray-100 rounded-lg p-3">
            <div className="flex justify-between items-center">
              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${typeColor[h.transactionType]}`}>
                {typeLabel[h.transactionType]}
              </span>
              <span className="text-xs text-gray-400">
                {new Date(h.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Import reference {h.currentBatchNumber ?? h.batchId} {h.tradingPartnerName && `· ${h.tradingPartnerName}`}
              {h.currentInvoiceNumber && ` · Invoice ${h.currentInvoiceNumber}`}
              {h.invoiceReferenceAtEvent && h.invoiceReferenceAtEvent !== h.currentInvoiceNumber && ` · Uploaded under ${h.invoiceReferenceAtEvent}`}
            </div>
            {h.remark && <div className="text-xs text-gray-400 mt-1 italic">{h.remark}</div>}
          </div>
        ))}
      </div>
    </>
  );
}

/** PURCHASE/SALES_RETURN read as incoming (+), PURCHASE_RETURN/SALE read as outgoing (−). */
function activityDirection(type: ProductActivityTransaction["transactionType"]): "in" | "out" {
  return type === "PURCHASE" || type === "SALES_RETURN" ? "in" : "out";
}

function activityLabel(t: ProductActivityTransaction): string {
  switch (t.transactionType) {
    case "PURCHASE":
      return `Purchased from ${displayValue(t.tradingPartnerName, "Unknown Supplier")}`;
    case "PURCHASE_RETURN":
      return `Returned to ${displayValue(t.tradingPartnerName, "Unknown Supplier")}`;
    case "SALE":
      return `Sold to ${displayValue(t.tradingPartnerName, "Unknown Customer")}`;
    case "SALES_RETURN":
      return `Returned from ${displayValue(t.tradingPartnerName, "Unknown Customer")}`;
  }
}

function documentLabel(type: ProductActivityTransaction["documentType"]): string {
  switch (type) {
    case "DEBIT_NOTE":
      return "Debit Note";
    case "CREDIT_NOTE":
      return "Credit Note";
    default:
      return "Invoice";
  }
}

/** Both PURCHASE and PURCHASE_RETURN transactions carry the parent batch's own
 *  batchId (returns are activity on the batch, not a separate batch), so a
 *  single path per section correctly opens the exact batch for both. */
function activityBatchPath(section: "purchase" | "sales", batchId: string): string {
  return section === "purchase" ? `/purchase/batch/${batchId}` : `/sales/batch/${batchId}`;
}

function ActivityTransactionCard({
  transaction,
  section,
}: {
  transaction: ProductActivityTransaction;
  section: "purchase" | "sales";
}) {
  const direction = activityDirection(transaction.transactionType);
  return (
    <div className="border border-gray-200 rounded-lg p-3 bg-white">
      <div className="text-sm">
        <span className={direction === "in" ? "font-semibold text-green-700" : "font-semibold text-gray-700"}>
          {direction === "in" ? "+" : "−"}
          {formatQuantity(transaction.quantity)}
        </span>{" "}
        <span className="text-gray-900">{activityLabel(transaction)}</span>
      </div>
      <div className="text-xs text-gray-500 mt-1">
        {documentLabel(transaction.documentType)}: {displayValue(transaction.documentNumber, "Pending")}
      </div>
      <div className="flex justify-between items-center mt-2">
        <span className="text-xs text-gray-400">{formatDateTime(transaction.createdAt)}</span>
        <Link
          to={activityBatchPath(section, transaction.batchId)}
          className="text-xs font-medium text-gray-900 hover:underline"
        >
          View Batch →
        </Link>
      </div>
    </div>
  );
}

function ActivitySection({
  title,
  transactions,
  section,
  windowLabel,
  emptyContext,
}: {
  title: string;
  transactions: ProductActivityTransaction[];
  section: "purchase" | "sales";
  windowLabel: string;
  emptyContext: string;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex justify-between items-center px-4 py-3 bg-gray-50 text-left"
      >
        <span className="text-sm font-semibold text-gray-900">
          {open ? "▼" : "▲"} {title}
        </span>
        <span className="text-xs text-gray-400">{windowLabel}</span>
      </button>
      {open && (
        <div className="p-3 space-y-2">
          {transactions.length === 0 ? (
            <div className="text-sm text-gray-400 text-center py-2">
              No {title.toLowerCase()} {emptyContext}.
            </div>
          ) : (
            transactions.map((t) => (
              <ActivityTransactionCard key={t.id} transaction={t} section={section} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Read-only Purchase/Sales Activity for a quantity-based product. Backed by
 * the existing InventoryTransaction ledger via GET /inventory-history/by-product
 * (scoped by category + manufacturer + model — the same product identity used
 * by inventory aggregation) — nothing here mutates inventory, batches, or
 * return events.
 */
function QuantityProductActivity({ group }: { group: GroupedInventoryItem }) {
  const [showFullHistory, setShowFullHistory] = useState(false);
  const days = showFullHistory ? 0 : 30;

  const { data, isLoading } = useQuery({
    queryKey: [
      "inventory-product-activity",
      group.productCategoryId,
      group.manufacturer,
      group.modelVersion,
      days,
    ],
    queryFn: () =>
      inventoryTransactionService.getByProduct(
        group.productCategoryId,
        group.manufacturer ?? "",
        group.modelVersion ?? "",
        days
      ),
  });

  const windowLabel = showFullHistory ? "Complete history" : "Last 30 days";
  const emptyContext = showFullHistory ? "recorded" : "in the last 30 days";

  return (
    <div className="col-span-2 mt-2 space-y-3">
      {isLoading && <div className="text-sm text-gray-400 text-center py-4">Loading activity...</div>}
      {!isLoading && (
        <>
          <ActivitySection
            title="Purchase Activity"
            transactions={data?.purchaseActivity ?? []}
            section="purchase"
            windowLabel={windowLabel}
            emptyContext={emptyContext}
          />
          <ActivitySection
            title="Sales Activity"
            transactions={data?.salesActivity ?? []}
            section="sales"
            windowLabel={windowLabel}
            emptyContext={emptyContext}
          />
          {!showFullHistory && (
            <div className="text-center pt-1">
              <button
                onClick={() => setShowFullHistory(true)}
                className="text-sm font-medium text-gray-900 hover:underline"
              >
                View Complete History →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function GroupDetail({
  group,
  statusFilter,
  onClose,
  onSelectDevice,
}: {
  group: GroupedInventoryItem;
  statusFilter: string;
  onClose: () => void;
  onSelectDevice: (deviceId: string) => void;
}) {
  const { data: devices, isLoading } = useQuery({
    queryKey: ["inventory-devices", group.productCategoryId, group.manufacturer, group.modelVersion, statusFilter],
    queryFn: () =>
      inventoryService.getDevicesForGroup(
        group.productCategoryId,
        group.manufacturer ?? "",
        group.modelVersion ?? "",
        statusFilter === "SOLD" ? "SOLD" : undefined
      ),
    enabled: group.imeiRequired,
  });

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-end z-50" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg h-full overflow-y-auto p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-lg text-gray-900">
            {group.manufacturer} {group.modelVersion}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
        </div>

        <p className="text-sm text-gray-500 mb-4">{group.productCategoryName}</p>

        {group.imeiRequired ? (
          <>
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {formatQuantity(group.availableCount + group.soldCount)}
                </div>
                <div className="text-xs text-gray-400 uppercase">Total</div>
              </div>
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-green-700">{formatQuantity(group.availableCount)}</div>
                <div className="text-xs text-green-600 uppercase">Available</div>
              </div>
              <div className="bg-gray-100 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-gray-800">{formatQuantity(group.soldCount)}</div>
                <div className="text-xs text-gray-600 uppercase">Sold</div>
              </div>
            </div>

            <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Individual Devices</h4>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              {isLoading && <div className="p-4 text-center text-gray-400 text-sm">Loading...</div>}
              {devices?.map((d) => (
                <button
                  key={d.id}
                  onClick={() => onSelectDevice(d.id)}
                  className="w-full flex justify-between items-start gap-4 px-4 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors text-left"
                >
                  <span>
                    <span className="block font-mono text-sm">{displayValue(d.imeiOrSerialNumber)}</span>
                    {statusFilter === "SOLD" && <span className="mt-1 block text-xs text-gray-500">
                      Invoice: {displayValue(d.currentSalesInvoiceNumber)} · Import reference: {displayValue(d.currentSalesBatchNumber)} · Customer: {displayValue(d.saleTradingPartnerName)} · {formatDate(d.saleDate)}
                    </span>}
                  </span>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      d.status === "AVAILABLE" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {formatStatus(d.status)}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-700">{formatQuantity(group.availableCount)}</div>
              <div className="text-xs text-green-600 uppercase">Available Quantity</div>
            </div>
            <div className="bg-gray-100 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-gray-800">{formatQuantity(group.soldCount)}</div>
              <div className="text-xs text-gray-600 uppercase">Sold Quantity</div>
            </div>
            {group.pendingStockReconciliation && (
              <div className="col-span-2 bg-amber-50 text-amber-700 text-sm px-3 py-2 rounded-lg text-center">
                Oversold — pending stock reconciliation on next purchase
              </div>
            )}
            {statusFilter === "SOLD" && <div className="col-span-2 mt-2 space-y-2 rounded-lg border border-gray-200 p-4">
              <h4 className="text-xs font-semibold uppercase text-gray-500">Related Sales Information</h4>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-gray-500">Sales Invoice:</span> {displayValue(group.salesInvoiceNumber)}</div>
                <div><span className="text-gray-500">Sales Import Reference:</span> {displayValue(group.salesBatchId)}</div>
                <div><span className="text-gray-500">Customer:</span> {displayValue(group.customerName)}</div>
                <div><span className="text-gray-500">Sale Date:</span> {formatDate(group.saleDate)}</div>
              </div>
            </div>}
            <QuantityProductActivity group={group} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function Inventory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const deviceId = searchParams.get("deviceId");
  const groupKey = searchParams.get("groupKey");
  const categoryParam = searchParams.get("categoryId") ?? "";

  const [categoryId, setCategoryId] = useState(categoryParam);
  const [status, setStatus] = useState("");

  useEffect(() => setCategoryId(categoryParam), [categoryParam]);

  const { data: groups, isLoading, isError } = useQuery({
    queryKey: ["inventory-grouped", categoryId, status],
    queryFn: () => inventoryService.getGrouped(categoryId, status),
  });

  const { data: categories } = useQuery({
    queryKey: ["product-categories"],
    queryFn: productCategoryService.getAll,
  });

  // The device drawer's identity and its data both come directly from the URL — no local
  // state mirrors `deviceId`, so there is nothing that can go stale relative to it. Opening
  // the same device again, refreshing, or navigating here from Global Search all reduce to
  // the same thing: "is there a deviceId in the URL, and what does the API say about it".
  const { data: selectedDevice } = useQuery({
    queryKey: ["inventory-item", deviceId],
    queryFn: () => inventoryService.getById(deviceId!),
    enabled: !!deviceId,
  });

  // Same principle for the group drawer — no separate fetch needed since the group is
  // already present in the already-loaded `groups` list; it's just looked up by the key
  // that's already used as this row's React key, kept in sync via the URL instead of a click handler.
  const selectedGroup = groupKey
    ? groups?.find((g) => `${g.productCategoryId}-${g.manufacturer}-${g.modelVersion}` === groupKey) ?? null
    : null;

  const openGroup = (key: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("groupKey", key);
      return next;
    });
  };

  const closeGroup = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("groupKey");
      return next;
    });
  };

  const openDevice = (id: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("deviceId", id);
      return next;
    });
  };

  const closeDevice = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("deviceId");
      return next;
    });
  };

  return (
    <AppLayout title="Inventory">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Inventory</h2>
        <p className="text-gray-500">Grouped by product — click View for individual device history.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 flex flex-wrap items-center gap-3">
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="form-control w-auto"
        >
          <option value="">All Categories</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="form-control w-auto"
        >
          <option value="">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
          <option value="SOLD">Sold</option>
          <option value="LOW_STOCK">Low Stock</option>
        </select>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Available / Sold Quantity</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-gray-400">Loading...</td>
                </tr>
              )}
              {isError && (
                <tr>
                  <td colSpan={5} className="empty-state text-red-700">Unable to load inventory records.</td>
                </tr>
              )}
              {!isLoading && !isError && (groups?.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-gray-400">
                    No inventory records match the selected filters.
                  </td>
                </tr>
              )}
              {(groups ?? []).map((g) => {
                const key = `${g.productCategoryId}-${g.manufacturer}-${g.modelVersion}`;
                return (
                  <tr key={key} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">
                        {g.manufacturer} {g.modelVersion}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">{g.productCategoryName}</td>
                    <td className="px-6 py-4 text-sm">
                      {formatQuantity(g.availableCount)} Available / {formatQuantity(g.soldCount)} Sold
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          g.status === "AVAILABLE" ? "bg-green-50 text-green-700"
                            : g.status === "LOW_STOCK" ? "bg-amber-50 text-amber-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {formatStatus(g.status)}
                      </span>
                      {g.pendingStockReconciliation && (
                        <span className="ml-2 px-2 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                          Pending
                        </span>
                      )}
                      {g.status === "LOW_STOCK" && (
                        <div className="mt-1 text-xs text-gray-500">
                          Threshold {formatQuantity(g.lowStockThreshold)} · Difference {formatQuantity(g.stockDifference)}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => openGroup(key)}
                        className="text-sm font-medium text-gray-900 hover:underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedGroup && (
        <GroupDetail
          group={selectedGroup}
          statusFilter={status}
          onClose={closeGroup}
          onSelectDevice={openDevice}
        />
      )}

      {selectedDevice && (
        <DeviceDetail item={selectedDevice} onClose={closeDevice} />
      )}
    </AppLayout>
  );
}