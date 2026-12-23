interface Props {
  loaded: number;
  total: number;
  complete: boolean;
  failed: boolean;
  onRetry: () => void;
}

export function BatchDevicesProgress({ loaded, total, complete, failed, onRetry }: Props) {
  if (complete) return null;
  return (
    <div role="status" className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-gray-600">
      {loaded} of {total} devices loaded.
      {failed && (
        <button type="button" className="ml-2 underline" onClick={onRetry}>Retry loading devices</button>
      )}
    </div>
  );
}
