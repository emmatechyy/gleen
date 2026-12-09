import { describe, expect, it } from "vitest";
import { scheduleDates, simulate, scheduleLabel } from "../lib/schedule";
import { splitHalfVerdict, equalBudgetAmount } from "../lib/verdict";
import { synthDays } from "../lib/synthetic";
import { money } from "../lib/format";
import type { Day } from "../lib/types";

const flatDays = (start: string, end: string, price = 100): Day[] =>
  synthDays({ start, end, startPrice: price, seed: 1, vol: 0, flat: true });

describe("payday alignment", () => {
  it("fires on the chosen day of each month", () => {
    expect(scheduleDates({ kind: "monthly", day: 25 }, "2024-01-01", "2024-04-30"))
      .toEqual(["2024-01-25", "2024-02-25", "2024-03-25", "2024-04-25"]);
  });
  it("skips a payday that falls before the start date", () => {
    expect(scheduleDates({ kind: "monthly", day: 5 }, "2024-01-10", "2024-03-31"))
      .toEqual(["2024-02-05", "2024-03-05"]);
  });
  it("fills at the open of the payday candle", () => {
    const days = flatDays("2024-01-01", "2024-03-31");
    const i = days.findIndex((d) => d.d === "2024-02-25");
    days[i] = { ...days[i], o: 50 };
    const r = simulate(days, { kind: "monthly", day: 25 }, 100, "2024-01-01");
    const feb = r.purchases.find((p) => p.scheduled === "2024-02-25")!;
    expect(feb.price).toBe(50);
    expect(feb.units).toBe(2);
  });
  it("rolls a missing candle forward to the next available day", () => {
    const days = flatDays("2024-01-01", "2024-03-31").filter((d) => d.d !== "2024-02-25");
    const r = simulate(days, { kind: "monthly", day: 25 }, 100, "2024-01-01");
    expect(r.purchases.find((p) => p.scheduled === "2024-02-25")!.filled).toBe("2024-02-26");
  });
});

describe("month end", () => {
  it("buys on the last day when payday is 31 and the month is shorter", () => {
    expect(scheduleDates({ kind: "monthly", day: 31 }, "2023-01-01", "2024-04-30")).toEqual([
      "2023-01-31", "2023-02-28", "2023-03-31", "2023-04-30", "2023-05-31", "2023-06-30", "2023-07-31",
      "2023-08-31", "2023-09-30", "2023-10-31", "2023-11-30", "2023-12-31", "2024-01-31", "2024-02-29",
      "2024-03-31", "2024-04-30",
    ]);
  });
  it("clamps the 30th in February", () => {
    expect(scheduleDates({ kind: "monthly", day: 30 }, "2025-02-01", "2025-03-31")).toEqual(["2025-02-28", "2025-03-30"]);
  });
  it("labels 31 as the last day", () => {
    expect(scheduleLabel({ kind: "monthly", day: 31 })).toBe("Monthly, last day");
  });
});

describe("weekly", () => {
  it("fires every 7 days on the chosen UTC weekday", () => {
    const d = scheduleDates({ kind: "weekly", weekday: 1 }, "2024-01-03", "2024-01-31");
    expect(d).toEqual(["2024-01-08", "2024-01-15", "2024-01-22", "2024-01-29"]);
    for (const x of d) expect(new Date(x + "T00:00:00Z").getUTCDay()).toBe(1);
  });
  it("includes the start date when it is the weekday", () => {
    expect(scheduleDates({ kind: "weekly", weekday: 3 }, "2024-01-03", "2024-01-10")).toEqual(["2024-01-03", "2024-01-10"]);
  });
});

describe("twice a month", () => {
  it("fires on the 1st and 15th", () => {
    expect(scheduleDates({ kind: "twice" }, "2024-01-10", "2024-03-01"))
      .toEqual(["2024-01-15", "2024-02-01", "2024-02-15", "2024-03-01"]);
  });
  it("gets the same yearly budget as a monthly buy", () => {
    expect(equalBudgetAmount({ kind: "monthly", day: 25 }, 100, { kind: "twice" })).toBe(50);
    expect(equalBudgetAmount({ kind: "monthly", day: 25 }, 100, { kind: "weekly", weekday: 1 })).toBeCloseTo((100 * 12 * 7) / 365.2425, 9);
  });
});

describe("currency amounts", () => {
  const usd = synthDays({ start: "2022-01-01", end: "2024-12-31", startPrice: 30000, seed: 7 });
  const rate = 1500;
  const ngn: Day[] = usd.map((d) => ({ ...d, o: d.o * rate, c: d.c * rate }));
  const s = { kind: "monthly" as const, day: 25 };
  const a = simulate(usd, s, 100, "2022-01-01");
  const b = simulate(ngn, s, 100 * rate, "2022-01-01");
  it("spends the amount per buy in the series currency", () => {
    expect(a.spent).toBe(100 * a.purchases.length);
    expect(b.spent).toBe(100 * rate * b.purchases.length);
  });
  it("accumulates the same coin when the series is a scaled copy", () => {
    expect(b.units).toBeCloseTo(a.units, 12);
    expect(b.value / a.value).toBeCloseTo(rate, 6);
  });
  it("values the holding at the latest close", () => {
    expect(a.value).toBeCloseTo(a.units * usd[usd.length - 1].c, 6);
    expect(a.valuedAt).toBe("2024-12-31");
  });
  it("formats naira and dollars", () => {
    expect(money(150000, "NGN")).toBe("\u20a6150,000");
    expect(money(12.5, "USD")).toBe("$12.50");
    expect(money(150, "AUD")).toBe("A$150.00");
    expect(money(2000, "MXN")).toBe("MX$2,000");
    expect(money(1600000, "IDR")).toMatch(/^Rp\s?1,600,000$/);
  });
});

describe("split-half verdict", () => {
  it("keeps payday when no schedule has a real edge", () => {
    const days = synthDays({ start: "2018-01-01", end: "2025-12-31", startPrice: 100, seed: 42, flat: true, vol: 0.03 });
    const v = splitHalfVerdict(days, { kind: "monthly", day: 25 }, "2018-01-01");
    expect(v.kind).toBe("keep");
    expect(v.text.startsWith("Keep the 25th")).toBe(true);
  });
  it("keeps every beginner sentence free of statistics", () => {
    for (const seed of [1, 2, 3]) {
      const days = synthDays({ start: "2018-01-01", end: "2025-12-31", startPrice: 100, seed, flat: true, vol: 0.03, weekdayBias: seed === 2 ? { 1: 0.95 } : undefined });
      const v = splitHalfVerdict(days, { kind: "monthly", day: 25 }, "2018-01-01");
      expect(v.plain).not.toMatch(/t =|split|t-stat/);
    }
  });
  it("reports a weekday that was cheaper in both halves", () => {
    const days = synthDays({ start: "2018-01-01", end: "2025-12-31", startPrice: 100, seed: 42, flat: true, vol: 0.03, weekdayBias: { 1: 0.95 } });
    const v = splitHalfVerdict(days, { kind: "monthly", day: 25 }, "2018-01-01");
    expect(v.kind).toBe("switch");
    if (v.kind === "switch") {
      expect(v.best).toEqual({ kind: "weekly", weekday: 1 });
      expect(v.late.pct).toBeGreaterThan(3);
    }
  });
  it("only reports, and never calls an edge, with about one year of history", () => {
    const days = synthDays({ start: "2025-12-09", end: "2026-12-08", startPrice: 100, seed: 42, flat: true, vol: 0.03, weekdayBias: { 1: 0.9 } });
    const v = splitHalfVerdict(days, { kind: "monthly", day: 25 }, "2025-12-09");
    expect(v.kind).toBe("limited");
    expect(v.text.startsWith("Keep the 25th.")).toBe(true);
    expect(v.text).toContain("cannot show a reliable timing edge");
    expect(v.plain.startsWith("Keep the 25th.")).toBe(true);
    expect(v.plain).not.toMatch(/t =|split|half/);
  });
  it("does not run the test on short history", () => {
    const days = flatDays("2024-01-01", "2024-07-15");
    expect(splitHalfVerdict(days, { kind: "monthly", day: 25 }, "2024-01-01").kind).toBe("short");
  });
  it("ignores an edge that only existed in the earlier half", () => {
    const early = synthDays({ start: "2018-01-01", end: "2021-12-31", startPrice: 100, seed: 9, flat: true, vol: 0.03, weekdayBias: { 5: 0.93 } });
    const late = synthDays({ start: "2022-01-01", end: "2025-12-31", startPrice: 100, seed: 10, flat: true, vol: 0.03 });
    const v = splitHalfVerdict([...early, ...late], { kind: "monthly", day: 25 }, "2018-01-01");
    expect(v.kind).toBe("keep");
    if (v.kind === "keep") expect(v.best).toEqual({ kind: "weekly", weekday: 5 });
  });
});
