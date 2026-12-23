import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PartnerLayout } from "../components/partner/PartnerLayout";
import { partnerBatchService } from "../services/partnerBatchService";
import { CompactBatchHeader } from "../components/batch/CompactBatchHeader";
import { displayValue, formatDate, formatDateTime, formatQuantity, formatStatus, statusClass } from "../lib/formatters";
import type { PartnerBatchType } from "../types/partnerBatch";

export default function PartnerBatchDetail() {
  const { batchType, batchId } = useParams<{ batchType: string; batchId: string }>();
  const normalizedType = (batchType?.toUpperCase() as PartnerBatchType) ?? "PURCHASE";
  const [exporting, setExporting] = useState(false);

  const { data: batch, isLoading, isError } = useQuery({
    queryKey: ["partner-batch-detail", batchType, batchId],
    queryFn: () => partnerBatchService.getBatchDetail(normalizedType, batchId!),
    enabled: !!batchId && !!batchType,
  });

  const handleExport = async () => {
    if (!batchId) return;
    setExporting(true);
    try {
      await partnerBatchService.exportBatch(normalizedType, batchId);
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <PartnerLayout title="Batch Details">
        <div className="text-gray-400">Loading...</div>
      </PartnerLayout>
    );
  }

  if (isError || !batch) {
    return (
      <PartnerLayout title="Batch Details">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load this batch. It may not exist, or it isn't linked to your account.
        </div>
      </PartnerLayout>
    );
  }

  return (
    <PartnerLayout title={`Batch ${batch.batchNumber}`}>
      <CompactBatchHeader
        backTo="/partner"
        backLabel="My Batches"
        batchTypeLabel={batch.batchType === "PURCHASE" ? "Purchase" : "Sales"}
        batchNumber={batch.batchNumber}
        invoiceStatus={batch.invoiceStatus}
        actions={
          <button type="button" onClick={handleExport} disabled={exporting} className="btn-primary text-sm disabled:opacity-50">
            {exporting ? "Exporting..." : "Export Batch"}
          </button>
        }
        metaItems={[
          ...(batch.invoiceNumber && batch.invoiceNumber !== batch.batchNumber
            ? [{ label: "Invoice No.", value: displayValue(batch.invoiceNumber, "Pending") }]
            : []),
          { label: "Invoice Date", value: formatDate(batch.invoiceDate) },
          { label: "Uploaded", value: formatDateTime(batch.uploadedAt) },
        ]}
      />

      {batch.devices.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Items</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI/Serial Number</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batch.devices.map((d, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm">{d.manufacturer} {d.modelVersion}</td>
                    <td className="px-6 py-3 text-sm text-gray-500">{d.productCategoryName}</td>
                    <td className="px-6 py-3 font-mono text-sm">{d.imeiOrSerialNumber}</td>
                    <td className="px-6 py-3 text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusClass(d.status)}`}>
                        {formatStatus(d.status)}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-sm text-right">{displayValue(d.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {batch.quantityProducts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Products</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs text-gray-400 uppercase">Quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batch.quantityProducts.map((q, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm">{q.manufacturer} {q.modelVersion}</td>
                    <td className="px-6 py-3 text-sm text-gray-500">{q.productCategoryName}</td>
                    <td className="px-6 py-3 text-sm">{formatQuantity(q.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PartnerLayout>
  );
}
