import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import {
  calculateWarrantyEndDate, formatWarrantyBoundary, formatWarrantyRemaining,
  isWarrantyExpiredAt, toWarrantyDateOnly,
} from "./warrantyDisplay";
import { formatDate } from "./formatters";

const nodeEnv = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const originalTz = nodeEnv.TZ;
afterAll(() => { if (originalTz === undefined) delete nodeEnv.TZ; else nodeEnv.TZ = originalTz; });
afterEach(() => vi.useRealTimers());

const ZONES = ["Asia/Kolkata", "UTC", "America/Los_Angeles", "Pacific/Auckland"];
const INPUT_TIMES = ["T00:00:00", "T10:30:00", "T23:59:59"];

/** Independent oracle: the day before the same-day anniversary, clamped to month length, in UTC. */
function oracle(start: string, months: number): string {
  const [y, m, d] = start.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, 1));
  const dim = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  const anniversary = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, dim));
  return new Date(anniversary - 86400000).toISOString().slice(0, 10);
}
const pad = (n: number) => String(n).padStart(2, "0");
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

describe("universal warranty expiry (frontend)", () => {
  for (const zone of ZONES) {
    it(`every start date x duration x input time in ${zone}`, () => {
      nodeEnv.TZ = zone;
      for (let t = Date.UTC(2023, 11, 25); t < Date.UTC(2029, 0, 5); t += 86400000) {
        const start = new Date(t).toISOString().slice(0, 10);
        for (const time of INPUT_TIMES) expect(toWarrantyDateOnly(start + time)).toBe(start);
        for (let months = 1; months <= 60; months++) {
          const last = calculateWarrantyEndDate(start, months);
          expect(last).toBe(oracle(start, months));
          expect(formatDate(last)).toBe(dmy(last!));                              // displayed expiry date
          expect(formatWarrantyBoundary(last, "END")).toBe(`${dmy(last!)} 11:59:59 PM`);
          expect(formatWarrantyBoundary(start, "START")).toBe(`${dmy(start)} 12:00:00 AM`);
        }
      }
    });

    it(`expiry second and remaining days in ${zone}`, () => {
      nodeEnv.TZ = zone;
      const last = calculateWarrantyEndDate("2026-11-02", 12)!;                    // 2027-11-01
      const [y, m, d] = last.split("-").map(Number);
      expect(isWarrantyExpiredAt(last, new Date(y, m - 1, d, 0, 0, 0))).toBe(false);
      expect(isWarrantyExpiredAt(last, new Date(y, m - 1, d, 23, 59, 58))).toBe(false);
      expect(isWarrantyExpiredAt(last, new Date(y, m - 1, d, 23, 59, 59))).toBe(true);
      expect(isWarrantyExpiredAt(last, new Date(y, m - 1, d + 1, 0, 0, 0))).toBe(true);
      expect(formatWarrantyRemaining(last, "EXPIRING_SOON", new Date(y, m - 1, d, 23, 59, 58))).toBe("0 days remaining");
      expect(formatWarrantyRemaining(last, "EXPIRED", new Date(y, m - 1, d, 23, 59, 59))).toBe("Expired today");
      expect(formatWarrantyRemaining(last, "EXPIRED", new Date(y, m - 1, d + 1, 9, 0))).toBe("Expired 1 day ago");
      expect(formatWarrantyRemaining(last, "ACTIVE", new Date(y, m - 1, d - 5, 12, 0))).toBe("5 days remaining");
      expect(formatWarrantyRemaining(last, "EXPIRING_SOON", new Date(y, m - 1, d - 1, 12, 0))).toBe("1 day remaining");
    });
  }

  it("user example: 02/11/2026 + 12 months -> 01/11/2027, not 02/11/2027", () => {
    expect(toWarrantyDateOnly("02/11/2026")).toBe("2026-11-02");
    expect(formatDate(calculateWarrantyEndDate("2026-11-02", 12))).toBe("01/11/2027");
  });

  it("sanitises the entered start value without any time-zone conversion", () => {
    for (const v of ["2026-11-02T00:00:00", "2026-11-02T10:30:00", "2026-11-02T23:59:59", "2026-11-02 10:30"]) {
      expect(toWarrantyDateOnly(v)).toBe("2026-11-02");
    }
    expect(pad(2)).toBe("02");
  });
});