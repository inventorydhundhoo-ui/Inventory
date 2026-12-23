import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { computeWarrantyCoverage, formatWarrantyRemaining } from "./warrantyDisplay";

// The frontend tsconfig has no Node typings, so read `process` through globalThis.
const nodeEnv = (globalThis as unknown as {
  process: { env: Record<string, string | undefined> };
}).process.env;

describe("warranty display — inclusive end date", () => {
  const originalTz = nodeEnv.TZ;
  beforeAll(() => { nodeEnv.TZ = "America/Los_Angeles"; });
  afterAll(() => {
    if (originalTz === undefined) delete nodeEnv.TZ; else nodeEnv.TZ = originalTz;
  });
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("shows 0 days remaining on the final covered day", () => {
    vi.setSystemTime(new Date(2027, 10, 2, 15, 30));
    expect(formatWarrantyRemaining("2027-11-02", "EXPIRING_SOON")).toBe("0 days remaining");
  });

  it("shows Expired 1 day ago on the following day", () => {
    vi.setSystemTime(new Date(2027, 10, 3, 9, 0));
    expect(formatWarrantyRemaining("2027-11-02", "EXPIRED")).toBe("Expired 1 day ago");
  });

  it("treats equal supplier and customer end dates as covered", () => {
    expect(computeWarrantyCoverage("2027-11-02", "2027-11-02")).toEqual({ kind: "covered" });
  });
});