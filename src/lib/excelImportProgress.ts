import { api } from "./axios";

interface ImportStatus {
  stage: "parsing" | "validating" | "saving" | "matching" | "finalizing";
  processed: number;
  total: number;
}

function statusText({ stage, processed, total }: ImportStatus): string {
  switch (stage) {
    case "parsing": return "Reading the Excel file…";
    case "matching": return "Matching corrected rows…";
    case "validating": return `Validated ${processed} of ${total} rows…`;
    case "saving": return `Processed ${processed} of ${total} rows. Saving the import…`;
    case "finalizing": return "Saving the import report…";
  }
}

export async function withExcelImportProgress<T>(
  upload: (progressId?: string) => Promise<T>,
  onProgress: (message: string) => void,
): Promise<T> {
  onProgress("Uploading file and waiting for the import to start…");
  const id = globalThis.crypto?.randomUUID?.();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const poll = async () => {
    try {
      const response = await api.get<ImportStatus>(`/excel-imports/progress/${id}`, { signal: controller.signal, timeout: 5000 });
      if (response.status === 200 && !controller.signal.aborted) onProgress(statusText(response.data));
    } catch {
      // The original upload response remains the source of success or failure.
    }
    if (!controller.signal.aborted) timer = setTimeout(poll, 1000);
  };
  if (id) timer = setTimeout(poll, 750);
  try {
    return await upload(id);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
