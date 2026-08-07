import { useNavigate } from "react-router-dom";

interface KpiCardProps {
  title: string;
  value: number | string;
  hint: string;
  accent?: string;
  onHoverContent?: React.ReactNode;
  onClickPath?: string;
  onClickState?: string;
}

export function KpiCard({
  title,
  value,
  hint,
  accent,
  onHoverContent,
  onClickPath,
  onClickState,
}: KpiCardProps) {
  const navigate = useNavigate();

  return (
    <div className="group relative bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:-translate-y-0.5 transition-all">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">{title}</p>
          <div className={`mt-3 text-3xl font-semibold ${accent ?? "text-gray-900"}`}>{value}</div>
        </div>
        <div className="rounded-full border border-gray-200 px-2.5 py-1 text-[11px] font-medium text-gray-500">
          Live
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          if (onClickPath) {
            const search = onClickState ? `?status=${encodeURIComponent(onClickState)}` : "";
            navigate(`${onClickPath}${search}`);
          }
        }}
        className="mt-5 text-sm font-medium text-gray-700 hover:text-gray-950"
      >
        {hint}
      </button>

      {onHoverContent && (
        <div className="pointer-events-none absolute left-0 top-full z-20 mt-2 w-full rounded-xl border border-gray-200 bg-white p-4 text-sm shadow-xl opacity-0 transition-all group-hover:opacity-100">
          {onHoverContent}
        </div>
      )}
    </div>
  );
}
