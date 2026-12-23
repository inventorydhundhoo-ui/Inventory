import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "../components/layout/AppLayout";
import { adjustmentService } from "../services/adjustmentService";
import { formatDateTime, formatQuantity } from "../lib/formatters";

export default function AdjustmentDetail() {
  const { reference } = useParams<{ reference: string }>();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["adjustment-detail", reference],
    queryFn: () => adjustmentService.getDetail(reference!),
    enabled: !!reference,
  });

  if (isLoading) {
    return (
      <AppLayout title="Adjustment">
        <div className="text-gray-400">Loading...</div>
      </AppLayout>
    );
  }

  if (isError || !data) {
    return (
      <AppLayout title="Adjustment">
        <div className="text-gray-400">Adjustment not found.</div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title={data.adjustmentReference}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link to="/adjustments" className="text-sm text-gray-500 hover:underline">← Back to Adjustments</Link>
          <h2 className="text-2xl font-bold text-gray-900 mt-1">{data.adjustmentReference}</h2>
        </div>
        {data.hasErrorFile && (
          <button onClick={() => adjustmentService.downloadErrorFile(data.adjustmentReference)}
            className="text-sm text-[#111827] underline">
            Download Error Excel
          </button>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Field label="Adjustment Reference" value={data.adjustmentReference} />
        <Field label="Action" value={data.action === "STOCK_IN" ? "Stock In" : "Stock Out"} />
        <Field label="Reason" value={data.reason} />
        <Field label="Source" value={data.source === "MANUAL" ? "Manual Entry" : "Excel Upload"} />
        <Field label="Created By" value={data.createdBy} />
        <Field label="Created At" value={formatDateTime(data.createdAt)} />
        <Field label="Total Products" value={String(data.totalProducts)} />
        <Field label="Total Quantity" value={formatQuantity(data.totalQuantity)} />
        <Field label="Remarks" value={data.remark || "Not Applicable"} />
        {data.source === "EXCEL" && <Field label="Imported Rows" value={`${data.importedRecords} of ${data.totalRecords}`} />}
        {data.source === "EXCEL" && <Field label="Error Rows" value={String(data.failedRecords)} />}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">Affected Products / Devices</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Product Category</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Manufacturer</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Model</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">IMEI / Serial</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase text-right">Quantity</th>
                <th className="px-6 py-3 text-xs text-gray-400 uppercase">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.lines.map((line, i) => (
                <tr key={i}>
                  <td className="px-6 py-4 text-sm">{line.productCategoryName || "Not Applicable"}</td>
                  <td className="px-6 py-4 text-sm">{line.manufacturer || "Not Applicable"}</td>
                  <td className="px-6 py-4 text-sm">{line.modelVersion || "Not Applicable"}</td>
                  <td className="px-6 py-4 text-sm font-mono">{line.imeiOrSerialNumber ?? "Not Applicable"}</td>
                  <td className="px-6 py-4 text-sm text-right">{formatQuantity(line.adjustmentQuantity)}</td>
                  <td className="px-6 py-4 text-sm">{line.reason ?? data.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-semibold text-gray-500 uppercase">{label}</div>
      <div className="text-sm text-gray-900 mt-0.5">{value}</div>
    </div>
  );
}
