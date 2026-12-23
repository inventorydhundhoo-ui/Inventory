import { afterAll, describe, expect, it } from "vitest";
import { calculateWarrantyEndDate, formatWarrantyBoundary } from "./warrantyDisplay";
import { formatDate } from "./formatters";

const nodeEnv = (globalThis as unknown as {
  process: { env: Record<string, string | undefined> };
}).process.env;
const originalTz = nodeEnv.TZ;
afterAll(() => {
  if (originalTz === undefined) delete nodeEnv.TZ; else nodeEnv.TZ = originalTz;
});

const ZONES = ["Asia/Kolkata", "UTC", "America/New_York", "Pacific/Auckland", "Pacific/Pago_Pago"];

const CASES: Array<[string, number, string]> = [
  ["2026-11-04", 1, "2026-12-03"], ["2026-11-04", 3, "2027-02-03"], ["2026-11-04", 6, "2027-05-03"],
  ["2026-11-04", 12, "2027-11-03"], ["2026-11-04", 18, "2028-05-03"], ["2026-11-04", 24, "2028-11-03"],
  ["2026-01-01", 12, "2026-12-31"], ["2026-12-01", 1, "2026-12-31"],
  ["2026-08-31", 6, "2027-02-27"], ["2026-08-31", 12, "2027-08-30"], ["2024-01-31", 1, "2024-02-28"],
  ["2024-02-29", 12, "2025-02-27"], ["2024-02-29", 48, "2028-02-28"], ["2023-03-01", 12, "2024-02-29"],
  ["2023-02-28", 12, "2024-02-27"], ["2026-03-31", 1, "2026-04-29"],
];

describe("warranty date contract (frontend)", () => {
  for (const zone of ZONES) {
    it(`calculates the inclusive end date identically in ${zone}`, () => {
      nodeEnv.TZ = zone;
      for (const [start, months, expected] of CASES) {
        expect(calculateWarrantyEndDate(start, months)).toBe(expected);
      }
    });

    it(`never shifts a calendar date when displaying it in ${zone}`, () => {
      nodeEnv.TZ = zone;
      expect(formatDate("2027-11-03")).toBe("03/11/2027");
      expect(formatDate(calculateWarrantyEndDate("2026-11-04", 12))).toBe("03/11/2027");
    });
  }

  it("regression: Device Details preview for 04/11/2026 + 12 months is 03/11/2027, not 04/11/2027", () => {
    nodeEnv.TZ = "Asia/Kolkata";
    expect(calculateWarrantyEndDate("2026-11-04", 12)).toBe("2027-11-03");
  });

  it("formats the start and end boundary times", () => {
    expect(formatWarrantyBoundary("2026-11-04", "START")).toBe("04/11/2026 12:00:00 AM");
    expect(formatWarrantyBoundary("2027-11-03", "END")).toBe("03/11/2027 11:59:59 PM");
    expect(formatWarrantyBoundary(null, "END")).toBe("—");
    expect(formatWarrantyBoundary("not-a-date", "START")).toBe("—");
  });

  it("rejects invalid input instead of guessing", () => {
    expect(calculateWarrantyEndDate("2026-02-30", 12)).toBeNull();
    expect(calculateWarrantyEndDate("2026-11-04", 0)).toBeNull();
    expect(calculateWarrantyEndDate("2026-11-04", 1.5)).toBeNull();
    expect(calculateWarrantyEndDate("11/04/2026", 12)).toBeNull();
  });
});