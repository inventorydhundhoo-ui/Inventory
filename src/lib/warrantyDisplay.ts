import type { WarrantyDateStatus, WarrantyExposure } from "../types/warranty";
import { parseDateOnly } from "./formatters";

export function warrantyStatusBadgeClass(status: WarrantyDateStatus | null | undefined): string {
  switch (status) {
    case "ACTIVE":
      return "bg-green-50 text-green-700";
    case "EXPIRING_SOON":
      return "bg-amber-50 text-amber-700";
    case "EXPIRED":
      return "bg-red-50 text-red-700";
    case "DURATION_PENDING":
    case "START_DATE_PENDING":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export function warrantyStatusLabel(status: WarrantyDateStatus | null | undefined): string {
  switch (status) {
    case "ACTIVE": return "Active";
    case "EXPIRING_SOON": return "Expiring Soon";
    case "EXPIRED": return "Expired";
    case "DURATION_PENDING": return "Duration Pending";
    case "START_DATE_PENDING": return "Start Date Pending";
    default: return "—";
  }
}

/** Display-only remaining-time text derived from the backend's authoritative endDate +
 *  dateStatus. Recalculated on every render, never persisted or sent back to the API. */
/** Calendar-day difference (end - today) from "YYYY-MM-DD" parts: no elapsed hours, no DST/UTC drift. */
export function warrantyDayDiff(now: Date, endDate: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate);
  if (!m) return null;
  return (
    (Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) -
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000
  );
}

/** Mirrors the backend: EXPIRED from lastCoveredDate 23:59:59 (23:59:58 is still covered). */
export function isWarrantyExpiredAt(endDate: string | null | undefined, now: Date = new Date()): boolean {
  if (!endDate) return false;
  const diff = warrantyDayDiff(now, endDate);
  if (diff === null) return false;
  if (diff < 0) return true;
  if (diff > 0) return false;
  return now.getHours() === 23 && now.getMinutes() === 59 && now.getSeconds() >= 59;
}

/** Entered start values with a time (ISO datetime, "yyyy-MM-dd HH:mm", dd/MM/yyyy ...) reduce to
 *  the same yyyy-MM-dd; the time is discarded and never converted through a time zone. */
export function toWarrantyDateOnly(value: string): string {
  const v = value.trim();
  const iso = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/.exec(v);
  if (iso) return iso[1];
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})(?:$|[,\s])/.exec(v);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return value;
}

/** Display-only remaining-time text derived from the backend's authoritative endDate +
 *  dateStatus. Calendar-day based; the current date is not counted. */
export function formatWarrantyRemaining(
  endDate: string | null,
  status: WarrantyDateStatus | null,
  now: Date = new Date()
): string {
  if (!endDate || !status) return "—";
  const diff = warrantyDayDiff(now, endDate);
  if (diff === null) return "—";
  if (status === "EXPIRED" || isWarrantyExpiredAt(endDate, now)) {
    const ago = Math.max(0, -diff);
    return ago === 0 ? "Expired today" : `Expired ${ago} day${ago === 1 ? "" : "s"} ago`;
  }
  return `${diff} day${diff === 1 ? "" : "s"} remaining`;
}

export function exposureLabel(exposure: WarrantyExposure | null | undefined, organizationName = "Dhundhoo"): string | null {
  switch (exposure) {
    case "DHUNDHOO_LIABILITY": return `${organizationName} Liability`;
    case "SUPPLIER_WARRANTY_NOT_CONFIGURED": return "Supplier Warranty Not Configured";
    case "SUPPLIER_COVERED": return "Supplier Covered";
    case "CUSTOMER_OBLIGATION_ENDED": return "Customer Obligation Ended";
    case "OUT_OF_WARRANTY": return "Out of Warranty";
    default: return null;
  }
}

export function exposureBadgeClass(exposure: WarrantyExposure | null | undefined): string {
  switch (exposure) {
    case "DHUNDHOO_LIABILITY": return "bg-red-50 text-red-700";
    case "SUPPLIER_WARRANTY_NOT_CONFIGURED": return "bg-amber-50 text-amber-700";
    case "SUPPLIER_COVERED": return "bg-green-50 text-green-700";
    default: return "bg-gray-100 text-gray-700";
  }
}

/** Normalizes a date to midnight local time so comparisons/diffs are date-only
 *  (avoids timezone/off-by-one errors per the warranty-liability spec). */
function dateOnly(value: string | Date): Date {
    const d = typeof value === "string" ? parseDateOnly(value) : new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Calendar-aware month/day difference from `from` to `to` (to must be >= from
 *  for a meaningful result; negative/invalid ranges clamp to zero). Never divides
 *  milliseconds by 30 — walks whole months first, then counts the remainder in days. */
export function calendarMonthsDays(from: Date, to: Date): { months: number; days: number } {
  if (to.getTime() <= from.getTime()) return { months: 0, days: 0 };
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  const anchor = new Date(from);
  anchor.setMonth(anchor.getMonth() + months);
  if (anchor.getTime() > to.getTime()) {
    months -= 1;
    anchor.setMonth(anchor.getMonth() - 1);
  }
  const days = Math.round((to.getTime() - anchor.getTime()) / 86400000);
  return { months: Math.max(0, months), days: Math.max(0, days) };
}

export type WarrantyCoverage =
  | { kind: "incomplete" }
  | { kind: "covered" }
  | { kind: "liability"; months: number; days: number };

/** Compares current Supplier vs. Customer warranty expiry dates.
 *  supplierEnd >= customerEnd (including equal dates) => covered.
 *  supplierEnd < customerEnd => Dhundhoo liability for the uncovered remainder.
 *  Either date missing => incomplete (never guess/calculate). */
export function computeWarrantyCoverage(
  supplierEndDate: string | null | undefined,
  customerEndDate: string | null | undefined
): WarrantyCoverage {
  if (!supplierEndDate || !customerEndDate) return { kind: "incomplete" };
  const supplierEnd = dateOnly(supplierEndDate);
  const customerEnd = dateOnly(customerEndDate);
  if (Number.isNaN(supplierEnd.getTime()) || Number.isNaN(customerEnd.getTime())) return { kind: "incomplete" };
  if (supplierEnd.getTime() >= customerEnd.getTime()) return { kind: "covered" };
  const { months, days } = calendarMonthsDays(supplierEnd, customerEnd);
  return { kind: "liability", months, days };
}

export function formatLiability(coverage: WarrantyCoverage, organizationName = "Dhundhoo"): string | null {
  if (coverage.kind !== "liability") return null;
  return `${organizationName} liability: ${coverage.months} month${coverage.months === 1 ? "" : "s"} ${coverage.days} day${coverage.days === 1 ? "" : "s"}`;
}

const WARRANTY_DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/** Pure calendar arithmetic on "YYYY-MM-DD" strings (no Date, no time zone). Mirrors the backend
 *  WarrantyDateRules.calculateEndDate: start + months (day clamped to month length) - 1 day.
 *  Returns null for an invalid date or a non-positive/non-integer duration. */
export function calculateWarrantyEndDate(startDate: string, durationMonths: number): string | null {
  const match = WARRANTY_DATE_ONLY.exec(startDate);
  if (!match || !Number.isInteger(durationMonths) || durationMonths <= 0) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  const total = year * 12 + (month - 1) + durationMonths;
  let endYear = Math.floor(total / 12);
  let endMonth = (total % 12) + 1;
  let endDay = Math.min(day, daysInMonth(endYear, endMonth));
  if (endDay > 1) {
    endDay -= 1;
  } else {
    endMonth -= 1;
    if (endMonth === 0) { endMonth = 12; endYear -= 1; }
    endDay = daysInMonth(endYear, endMonth);
  }
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(endYear, 4)}-${pad(endMonth)}-${pad(endDay)}`;
}

/** "dd/MM/yyyy 12:00:00 AM" for the first covered day, "dd/MM/yyyy 11:59:59 PM" for the last.
 *  Built from the date-only string; never parsed through Date, so no UTC shift is possible. */
export function formatWarrantyBoundary(dateOnly: string | null | undefined, boundary: "START" | "END"): string {
  const match = WARRANTY_DATE_ONLY.exec(dateOnly ?? "");
  if (!match) return "—";
  return `${match[3]}/${match[2]}/${match[1]} ${boundary === "START" ? "12:00:00 AM" : "11:59:59 PM"}`;
}
