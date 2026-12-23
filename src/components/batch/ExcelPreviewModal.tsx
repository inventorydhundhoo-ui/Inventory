import { useEffect, useState } from "react";
import { deletionService } from "../../services/deletionService";
import { apiErrorMessage } from "../../lib/apiError";
import type { ExcelPreview } from "../../types/excelPreview";

interface ExcelPreviewModalProps {
  reportId: string;
  onClose: () => void;
}

/**
 * Reusable read-only Online Excel View modal.
 * Fetches preview data only when opened and never calls the download URL.
 */
export function ExcelPreviewModal({
  reportId,
  onClose,
}: ExcelPreviewModalProps) {
  const [preview, setPreview] = useState<ExcelPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const offset = preview ? (preview.page ?? 0) * (preview.pageSize ?? preview.displayedRows) : 0;
  const lastRow = offset + (preview?.displayedRows ?? 0);
  const pageCount = preview?.pageSize ? Math.ceil(preview.totalRows / preview.pageSize) : 1;

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(null);

    async function loadPreview() {
      try {
        const data = await deletionService.previewFile(reportId, page, controller.signal);

        if (!controller.signal.aborted) {
          setPreview(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            apiErrorMessage(
              err,
              "Unable to load a preview of this Excel file.",
            ),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadPreview();

    return () => controller.abort();
  }, [reportId, page, attempt]);

  function goToPage(next: number) {
    setLoading(true);
    setPage(next);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-preview-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-lg bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-3">
          <div className="min-w-0">
            <h3
              id="excel-preview-title"
              className="truncate font-semibold text-gray-900"
            >
              {preview?.fileName ?? "Excel Preview"}
            </h3>

            {preview && (
              <p className="mt-0.5 text-xs text-gray-500">
                Sheet: {preview.sheetName} · Showing rows {preview.displayedRows ? offset + 1 : 0}–{lastRow} of{" "}
                {preview.totalRows} row
                {preview.totalRows === 1 ? "" : "s"}
                {!preview.pageSize && preview.truncated ? " (preview truncated)" : ""}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 text-sm text-gray-400 hover:text-gray-600"
            aria-label="Close preview"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-auto px-5 py-3">
          {loading && (
            <div className="py-8 text-center text-sm text-gray-400">
              Loading preview...
            </div>
          )}

          {!loading && error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
              <button type="button" className="ml-2 underline" onClick={() => setAttempt(value => value + 1)}>
                Retry
              </button>
            </div>
          )}

          {!loading &&
            !error &&
            preview &&
            preview.rows.length === 0 && (
              <div className="py-8 text-center text-sm text-gray-400">
                This Excel file has no data rows.
              </div>
            )}

          {!loading && !error && preview && preview.rows.length > 0 && (
            <div className="overflow-auto rounded-md border border-gray-200">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-gray-50">
                  <tr className="border-b border-gray-200">
                    <th className="w-12 px-3 py-2 font-semibold text-gray-400">
                      #
                    </th>

                    {preview.headers.map((header, index) => (
                      <th
                        key={`${header}-${index}`}
                        className="whitespace-nowrap px-3 py-2 font-semibold text-gray-600"
                      >
                        {header || `Column ${index + 1}`}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {preview.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-gray-50">
                      <td className="px-3 py-1.5 text-gray-400">
                        {offset + rowIndex + 1}
                      </td>

                      {preview.headers.map((_, colIndex) => (
                        <td
                          key={colIndex}
                          className="whitespace-nowrap px-3 py-1.5 text-gray-800"
                        >
                          {row[colIndex] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-5 py-3">
          {preview && pageCount > 1 && (
            <div className="mr-auto flex items-center gap-2 text-xs">
              <button type="button" className="rounded border px-2 py-1 disabled:opacity-40"
                disabled={loading || !!error || preview.page === 0} onClick={() => goToPage(preview.page - 1)}>
                Previous
              </button>
              <span role="status">{loading ? `Loading page ${page + 1}…` : `Page ${preview.page + 1} of ${pageCount}`}</span>
              <button type="button" className="rounded border px-2 py-1 disabled:opacity-40"
                disabled={loading || !!error || lastRow >= preview.totalRows} onClick={() => goToPage(preview.page + 1)}>
                Next
              </button>
            </div>
          )}
          {preview && (
            <a
              href={deletionService.fileUrl(reportId)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Download
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
