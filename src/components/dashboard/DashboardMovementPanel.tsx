import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { dashboardService } from "../../services/dashboardService";
import type { DashboardMovementBucket, DashboardMovementPeriod } from "../../types/dashboard";

const PERIODS: { value: DashboardMovementPeriod; label: string }[] = [
  { value: "MONTH", label: "Month" },
  { value: "QUARTER", label: "Quarter" },
  { value: "YEAR", label: "Year" },
  { value: "OVERALL", label: "Overall" },
];

const numberFormat = new Intl.NumberFormat("en-IN");

/**
 * Self-contained "Purchased vs Sold Devices" widget. Owns only the selected period, the
 * movement query, and the chart's loading/error/success state. Never fetches /overview.
 * Not rendered from Dashboard.tsx yet — that is Phase 4 scope.
 */
interface DashboardMovementPanelProps {
  className?: string;
}

export function DashboardMovementPanel({ className = "" }: DashboardMovementPanelProps = {}) {
  const [period, setPeriod] = useState<DashboardMovementPeriod>("YEAR");

  const movement = useQuery({
    queryKey: ["dashboard", "movement", period] as const,
    queryFn: () => dashboardService.getMovement(period),
    placeholderData: keepPreviousData,
  });

  const isInitialLoading = movement.isLoading;
  const isUpdating = movement.isFetching && !movement.isLoading;
  const data = movement.data;
  const showFullError = movement.isError && !data;

  return (
    <section className={`min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Purchased vs Sold Devices</h3>
          <p className="mt-0.5 text-xs text-gray-500">Movement across the selected period</p>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Movement period">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={period === p.value}
              onClick={() => setPeriod(p.value)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                period === p.value
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "border-gray-300 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isInitialLoading ? (
        <MovementSkeleton />
      ) : showFullError ? (
        <div className="mt-6 rounded-lg border border-red-100 bg-red-50 p-4 text-center text-sm text-red-700">
          Could not load movement data.{" "}
          <button type="button" onClick={() => movement.refetch()} className="font-semibold underline">
            Retry
          </button>
        </div>
      ) : data ? (
        <div>
          <div className="mt-2.5 grid grid-cols-2 gap-3 sm:w-64">
            <Summary label="Purchased" value={data.purchasedTotal} accent="text-blue-700" />
            <Summary label="Sold" value={data.soldTotal} accent="text-slate-800" />
          </div>

          {data.buckets.length === 0 ? (
            <p className="mt-4 py-6 text-center text-sm text-gray-500">
              No purchase or sales activity for this period.
            </p>
          ) : (
            <div className={`mt-2.5 ${isUpdating ? "opacity-60 transition-opacity" : "transition-opacity"}`}>
              <MovementChart buckets={data.buckets} period={period} />
              <Legend />
            </div>
          )}

          {movement.isError && data ? (
            <p className="mt-2 text-xs text-red-600">
              Could not refresh.{" "}
              <button type="button" onClick={() => movement.refetch()} className="font-semibold underline">
                Retry
              </button>
            </p>
          ) : isUpdating ? (
            <p className="mt-1 text-right text-[11px] text-gray-400">Updating…</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Summary({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold ${accent}`}>{numberFormat.format(value)}</p>
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-2 flex gap-4 text-xs text-gray-600">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Purchased
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" /> Sold
      </span>
    </div>
  );
}

function MovementSkeleton() {
  return (
    <div className="mt-2.5 animate-pulse space-y-2" aria-hidden="true">
      <div className="h-4 w-40 rounded bg-gray-100" />
      <div className="h-32 w-full rounded bg-gray-100" />
    </div>
  );
}

const CHART_WIDTH = 640;
const CHART_HEIGHT = 240;
const PADDING_LEFT = 40;
const PADDING_BOTTOM = 26;
const PADDING_TOP = 10;
const PADDING_RIGHT = 10;
const GRID_LINES = 4;

function MovementChart({
  buckets,
  period,
}: {
  buckets: DashboardMovementBucket[];
  period: DashboardMovementPeriod;
}) {
  const plotWidth = CHART_WIDTH - PADDING_LEFT - PADDING_RIGHT;
  const plotHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;

  const rawMax = buckets.reduce((max, b) => Math.max(max, b.purchased, b.sold), 0);
  // yMax is never 0: an all-zero dataset still gets a 1-unit axis so every division below is safe.
  const yMax = rawMax > 0 ? niceCeiling(rawMax) : 1;

  const groupWidth = plotWidth / buckets.length;
  const barGap = Math.min(6, groupWidth * 0.1);
  const barWidth = Math.max(1, (groupWidth - barGap * 3) / 2);

  // MONTH can have ~31 daily buckets; thin the labels but still draw every bar.
  const labelStep = period === "MONTH" && buckets.length > 10 ? Math.ceil(buckets.length / 8) : 1;

  const gridValues = Array.from({ length: GRID_LINES + 1 }, (_, i) => (yMax / GRID_LINES) * i);

  const summaryLabel = buckets
    .map((b) => `${b.label}: ${b.purchased} purchased, ${b.sold} sold`)
    .join(". ");

  return (
    <svg
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      className="h-40 w-full"
      role="img"
      aria-label={`Purchased versus sold devices by ${period.toLowerCase()}. ${summaryLabel}`}
    >
      {gridValues.map((value, i) => {
        const y = PADDING_TOP + plotHeight - (value / yMax) * plotHeight;
        return (
          <g key={i}>
            <line x1={PADDING_LEFT} x2={CHART_WIDTH - PADDING_RIGHT} y1={y} y2={y} stroke="#e5e7eb" strokeWidth={1} />
            <text x={PADDING_LEFT - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#9ca3af">
              {Math.round(value)}
            </text>
          </g>
        );
      })}

      {buckets.map((bucket, index) => {
        const groupX = PADDING_LEFT + index * groupWidth;
        const purchasedHeight = Math.max(0, (bucket.purchased / yMax) * plotHeight);
        const soldHeight = Math.max(0, (bucket.sold / yMax) * plotHeight);
        const purchasedX = groupX + barGap;
        const soldX = purchasedX + barWidth + barGap;
        const showLabel = index % labelStep === 0;

        return (
          <g key={bucket.key}>
            <rect x={purchasedX} y={PADDING_TOP + plotHeight - purchasedHeight} width={barWidth} height={purchasedHeight} fill="#2563eb">
              <title>{`${bucket.label}: ${bucket.purchased} purchased`}</title>
            </rect>
            <rect x={soldX} y={PADDING_TOP + plotHeight - soldHeight} width={barWidth} height={soldHeight} fill="#1e293b">
              <title>{`${bucket.label}: ${bucket.sold} sold`}</title>
            </rect>
            {showLabel && (
              <text x={groupX + groupWidth / 2} y={CHART_HEIGHT - PADDING_BOTTOM + 14} textAnchor="middle" fontSize={9} fill="#6b7280">
                {bucket.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Rounds up to a "nice" axis max (1/2/5 × 10^n) so grid lines read as round numbers. */
function niceCeiling(value: number): number {
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  const niceNormalized = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return niceNormalized * magnitude;
}