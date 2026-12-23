import { Link } from "react-router-dom";
import type { DashboardOverview } from "../../types/dashboard";

interface DashboardStockCardsProps {
  overview: DashboardOverview | undefined;
  loading: boolean;
}

type Accent = "blue" | "amber" | "red";

interface StockCardConfig {
  key: string;
  title: string;
  value: number;
  supporting: string;
  action: string;
  to: string;
  accent: Accent;
}

const numberFormat = new Intl.NumberFormat("en-IN");

const ACCENT_CLASSES: Record<Accent, { title: string; icon: string; action: string }> = {
  blue: {
    title: "text-blue-700",
    icon: "border-blue-200 bg-blue-50 text-blue-600",
    action: "text-blue-700",
  },
  amber: {
    title: "text-amber-700",
    icon: "border-amber-200 bg-amber-50 text-amber-600",
    action: "text-amber-700",
  },
  red: {
    title: "text-red-700",
    icon: "border-red-200 bg-red-50 text-red-600",
    action: "text-red-700",
  },
};

function AccentIcon({ accent }: { accent: Accent }) {
  if (accent === "blue") {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
        <path
          d="M10 2.5 3 6v8l7 3.5 7-3.5V6l-7-3.5Z"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M3 6l7 3.5L17 6M10 9.5V17" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (accent === "amber") {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
        <path
          d="M10 3 2.5 16h15L10 3Z"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M10 8v3.5M10 14h.01" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <circle cx="10" cy="10" r="7" strokeWidth="1.5" />
      <path d="M7.5 7.5l5 5M12.5 7.5l-5 5" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DashboardStockCards({ overview, loading }: DashboardStockCardsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StockCardSkeleton />
        <StockCardSkeleton />
        <StockCardSkeleton />
      </div>
    );
  }

  const cards: StockCardConfig[] = [
    {
      key: "available",
      title: "Available Devices",
      value: overview?.availableStock ?? 0,
      supporting: `${numberFormat.format(overview?.availableSerializedStock ?? 0)} serialized · ${numberFormat.format(
        overview?.availableQuantityStock ?? 0
      )} quantity`,
      action: "View available",
      to: "/inventory",
      accent: "blue",
    },
    {
      key: "low-stock",
      title: "Low Stock Products",
      value: overview?.lowStockProducts ?? 0,
      supporting: "Below configured threshold",
      action: "Review products",
      to: "/inventory?status=LOW_STOCK",
      accent: "amber",
    },
    {
      key: "out-of-stock",
      title: "Out of Stock Products",
      value: overview?.outOfStockProducts ?? 0,
      supporting: "Immediate restocking required",
      action: "View products",
      to: "/inventory?status=OUT_OF_STOCK",
      accent: "red",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card) => {
        const accent = ACCENT_CLASSES[card.accent];
        return (
          <Link
            key={card.key}
            to={card.to}
            className="group block min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900"
          >
            <div className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${accent.icon}`}
                aria-hidden="true"
              >
                <AccentIcon accent={card.accent} />
              </span>
              <p className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${accent.title}`}>{card.title}</p>
            </div>
            <p className="mt-2 text-2xl font-semibold text-gray-900">{numberFormat.format(card.value)}</p>
            <p className="mt-0.5 text-sm text-gray-500">{card.supporting}</p>
            <span className={`mt-2.5 inline-flex items-center gap-1 text-sm font-medium ${accent.action}`}>
              {card.action}
              <ArrowIcon />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function StockCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-hidden="true">
      <div className="h-7 w-7 rounded-lg bg-gray-100" />
      <div className="mt-2 h-7 w-20 rounded bg-gray-100" />
      <div className="mt-1.5 h-4 w-40 rounded bg-gray-100" />
      <div className="mt-2.5 h-4 w-28 rounded bg-gray-100" />
    </div>
  );
}