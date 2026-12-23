const unavailable = "Not Available";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a backend LocalDate (yyyy-MM-dd) as a LOCAL calendar date. `new Date("yyyy-MM-dd")`
 *  is UTC midnight and shows the previous day in UTC-negative time zones. Any other string
 *  (e.g. a LocalDateTime) falls through to the normal Date parser. */
export function parseDateOnly(value: string): Date {
  const match = DATE_ONLY_PATTERN.exec(value);
  return match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
}

export function displayValue(value: unknown, fallback = unavailable): string {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return unavailable;
  const date = parseDateOnly(value);
  if (Number.isNaN(date.getTime())) return unavailable;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return unavailable;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return unavailable;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatQuantity(value: number | null | undefined): string {
  return value === null || value === undefined ? unavailable : Math.trunc(value).toLocaleString("en-IN");
}

export function formatStatus(value: string | null | undefined): string {
  if (!value) return unavailable;
  return value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter: string) => letter.toUpperCase());
}

export function statusClass(value: string | null | undefined): string {
  switch (value) {
    case "AVAILABLE":
    case "UPLOADED":
    case "COMPLETED":
      return "bg-green-50 text-green-700";
    case "FAILED":
    case "OUT_OF_STOCK":
      return "bg-red-50 text-red-700";
    case "PENDING":
    case "PENDING_INVOICE":
    case "PRE_SOLD":
    case "LOW_STOCK":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}
