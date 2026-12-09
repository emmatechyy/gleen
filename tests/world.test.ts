import { describe, expect, it } from "vitest";
import { resultPhrase, vsNaira, worldResults } from "../lib/world";
import type { Day } from "../lib/types";

function days(opens: number[], close: number): Day[] {
  return opens.map((o, i) => ({
    d: "2026-01-" + String(i + 1).padStart(2, "0"),
    o,
    c: i === opens.length - 1 ? close : o,
    ht: null,
    lt: null,
  }));
}

describe("world comparison", () => {
  it("ranks currencies by the share of the money put in that is left", () => {
    const rows = worldResults([
      { currency: "NGN", days: days([100, 100], 50) },
      { currency: "USD", days: days([100, 100], 80) },
    ], { kind: "monthly", day: 1 }, "2026-01-01");
    expect(rows.map((r) => r.currency)).toEqual(["USD", "NGN"]);
    expect(rows[0].pct).toBeCloseTo(-20, 5);
    expect(rows[1].pct).toBeCloseTo(-50, 5);
  });

  it("does not depend on the amount, and compares against naira in points", () => {
    expect(resultPhrase(-35.5)).toBe("Down 35.5%");
    expect(vsNaira(-27.57, -35.5)).toBe("7.9 points better");
    expect(vsNaira(-40.65, -35.5)).toBe("5.1 points worse");
    expect(vsNaira(-35.5, -35.5)).toBe("Same as naira");
  });
});
