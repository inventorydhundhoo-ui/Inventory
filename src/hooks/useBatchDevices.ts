import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { BatchDetail, BatchDevicePage } from "../types/batchDetail";

const DEVICE_PAGE_SIZE = 100;
const AUTO_LOAD_LIMIT = 1_000;

export function useBatchDevices(
  queryKey: readonly unknown[],
  summary: BatchDetail | undefined,
  fetchPage: (batchId: string, after: string | null, signal: AbortSignal) => Promise<BatchDevicePage>,
  highlightSerial?: string | null,
) {
  const [page, setPage] = useState(0);
  const [loadAll, setLoadAll] = useState(false);
  const [handledHighlight, setHandledHighlight] = useState<string | null>(null);
  const total = summary?.deviceCount ?? summary?.devices.length ?? 0;
  const paged = summary?.deviceCount != null && total > 0;
  const { data, hasNextPage, isPending, isFetching, isError, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: [...queryKey, "devices", summary?.batchId],
    enabled: paged,
    staleTime: 30_000,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchPage(summary!.batchId, pageParam, signal),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const devices = useMemo(() => {
    if (summary?.deviceCount == null) return summary?.devices ?? [];
    if (!paged) return [];
    const byId = new Map<string, BatchDevicePage["devices"][number]>();
    for (const page of data?.pages ?? []) {
      for (const device of page.devices) byId.set(device.id, device);
    }
    return [...byId.values()];
  }, [data, paged, summary?.deviceCount, summary?.devices]);
  const finished = !isPending && !isFetching && !hasNextPage;
  const complete = !paged || (finished && !isError);
  const highlightedIndex = useMemo(
    () => highlightSerial && highlightSerial !== handledHighlight
      ? devices.findIndex(device => device.imeiOrSerialNumber === highlightSerial) : -1,
    [devices, handledHighlight, highlightSerial],
  );
  const followHighlight = !!highlightSerial && highlightSerial !== handledHighlight && highlightedIndex < 0;
  const autoLoad = total <= AUTO_LOAD_LIMIT && devices.length < AUTO_LOAD_LIMIT;

  useEffect(() => {
    if (highlightSerial && highlightedIndex >= 0) {
      setPage(Math.floor(highlightedIndex / DEVICE_PAGE_SIZE));
      setHandledHighlight(highlightSerial);
    }
  }, [highlightSerial, highlightedIndex]);

  useEffect(() => {
    if (paged && hasNextPage && !isFetching && !isError && (autoLoad || loadAll || followHighlight)) {
      void fetchNextPage();
    }
  }, [paged, autoLoad, hasNextPage, isFetching, isError, fetchNextPage, loadAll, followHighlight]);

  const currentPage = Math.min(page, Math.max(0, Math.ceil(devices.length / DEVICE_PAGE_SIZE) - 1));
  const hasLoadedNext = devices.length > (currentPage + 1) * DEVICE_PAGE_SIZE;
  const next = async () => {
    if (hasLoadedNext) {
      setPage(currentPage + 1);
    } else if (hasNextPage && !isFetching) {
      const result = await fetchNextPage();
      if (!result.isError) setPage(currentPage + 1);
    }
  };
  return {
    devices,
    total: finished && !isError ? devices.length : Math.max(total, devices.length),
    complete,
    failed: paged && isError,
    visibleDevices: devices.slice(currentPage * DEVICE_PAGE_SIZE, (currentPage + 1) * DEVICE_PAGE_SIZE),
    page: currentPage,
    hasNext: hasLoadedNext || hasNextPage,
    nextDisabled: !hasLoadedNext && (isFetching || isError),
    next,
    previous: () => setPage(Math.max(0, currentPage - 1)),
    canLoadAll: paged && !autoLoad && !complete && !loadAll,
    loadRemaining: () => setLoadAll(true),
    retry: () => data && hasNextPage ? fetchNextPage() : refetch(),
  };
}
