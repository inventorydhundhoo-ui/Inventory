import { useState } from "react";
import { deletionService } from "../../services/deletionService";
import { displayValue, formatDateTime, formatStatus } from "../../lib/formatters";
import type { ImportReport } from "../../types/purchaseBatch";
import { ExcelPreviewModal } from "./ExcelPreviewModal";

interface UploadsHistoryTableProps {
  reports: ImportReport[];
  currentBatchNumber: string;
  variant: "normal" | "warranty";
  onDeleteReport?: (reportId: string) => void;
  historyState?: UploadsHistoryState;
}

export interface UploadsHistoryState {
  loading: boolean;
  failed: boolean;
  retry: () => void;
}

/** Compact audit table reused for both the normal Purchase/Sales uploads section
 *  and the Warranty uploads section. Warranty rows stay audit-only (no view/download/delete),
 *  matching the existing WARRANTY_UPDATE behavior. */
export function UploadsHistoryTable({ reports, currentBatchNumber, variant, onDeleteReport, historyState }: UploadsHistoryTableProps) {
  const [previewReportId, setPreviewReportId] = useState<string | null>(null);
  const distinctTypes = new Set(reports.map((r) => r.importType));
  const showTypeColumn = variant === "normal" && distinctTypes.size > 1;
  return (
    <div className="overflow-x-auto">
      {historyState?.loading && <p role="status" className="px-4 py-3 text-sm text-gray-500">Loading upload history…</p>}
      {historyState?.failed && (
        <p role="alert" className="px-4 py-3 text-sm text-red-700">
          Unable to load upload history.{" "}
          <button type="button" className="underline" onClick={historyState.retry}>Retry</button>
        </p>
      )}
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-gray-50 border-b">
            <th className="px-4 py-2">File Name</th>
            {showTypeColumn && <th className="px-4 py-2">Upload Type</th>}
            <th className="px-4 py-2">Uploaded On</th>
            <th className="px-4 py-2">Successful</th>
            <th className="px-4 py-2">Errors</th>
            <th className="px-4 py-2">Status</th>
            <th className="px-4 py-2">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {reports.map((report) => (
            <tr key={report.id}>
              <td className="px-4 py-2">
                <div>{displayValue(report.originalFileName, "Direct entry")}</div>
                {report.invoiceReferenceAtUpload && report.invoiceReferenceAtUpload !== currentBatchNumber && (
                  <div className="text-xs text-gray-500">
                    Originally uploaded as {report.invoiceReferenceAtUpload}
                  </div>
                )}
              </td>
              {showTypeColumn && <td className="px-4 py-2">{formatStatus(report.importType)}</td>}
              <td className="px-4 py-2">{formatDateTime(report.uploadedAt)}</td>
              <td className="px-4 py-2">{report.successfulRows}</td>
              <td className="px-4 py-2">{report.errorRows}</td>
              <td className="px-4 py-2">{formatStatus(report.status)}</td>
              <td className="px-4 py-2">
                {variant === "warranty" ? (
                  <span className="text-xs text-gray-500">Audit only</span>
                ) : report.hasSourceFile ? (
                  <div className="flex gap-3 items-center">
                    <button type="button" onClick={() => setPreviewReportId(report.id)} className="text-gray-700 hover:underline">View</button>
                    <a href={deletionService.fileUrl(report.id)} className="text-gray-700 hover:underline">Download</a>
                    {onDeleteReport && (
                      <button onClick={() => onDeleteReport(report.id)} className="text-red-600 font-medium hover:underline">Delete Excel</button>
                    )}
                  </div>
                ) : (
                  onDeleteReport && (
                    <button onClick={() => onDeleteReport(report.id)} className="text-red-600 font-medium hover:underline">Delete</button>
                  )
                )}
              </td>
            </tr>
          ))}
          {reports.length === 0 && !historyState?.loading && !historyState?.failed && (
            <tr>
              <td colSpan={showTypeColumn ? 7 : 6} className="px-4 py-3 text-center text-xs text-gray-400">
                No uploads yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {previewReportId && (
        <ExcelPreviewModal key={previewReportId} reportId={previewReportId} onClose={() => setPreviewReportId(null)} />
      )}
    </div>
  );
}
