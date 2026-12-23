import type { useBatchDevices } from "../../hooks/useBatchDevices";

export function BatchDevicePagination({ pages }: { pages: ReturnType<typeof useBatchDevices> }) {
  if (!pages.hasNext && pages.page === 0) return null;

  return (
    <nav aria-label="Batch device pages" className="flex flex-wrap items-center justify-end gap-3 border-t px-4 py-3 text-sm">
      {pages.canLoadAll && (
        <button type="button" className="mr-auto underline" onClick={pages.loadRemaining}>
          Load all devices for selection
        </button>
      )}
      <button type="button" className="disabled:opacity-40" onClick={pages.previous} disabled={pages.page === 0}>
        Previous
      </button>
      <span>Page {pages.page + 1}</span>
      <button type="button" className="disabled:opacity-40" onClick={() => void pages.next()}
        disabled={!pages.hasNext || pages.nextDisabled}>
        Next
      </button>
    </nav>
  );
}
