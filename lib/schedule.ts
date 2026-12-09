import type { Day } from "./types";

export type Schedule =
  | { kind: "monthly"; day: number } // 1..31; a day past month end buys on the month's last day
  | { kind: "twice" } // 1st and 15th
  | { kind: "weekly"; weekday: number }; // 0 = Sunday .. 6 = Saturday, UTC

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return n + s;
}

export function scheduleLabel(s: Schedule): string {
  if (s.kind === "monthly") return s.day >= 31 ? "Monthly, last day" : "Monthly, " + ordinal(s.day);
  if (s.kind === "twice") return "1st and 15th";
  return "Weekly, " + WEEKDAYS[s.weekday];
}

export function scheduleKey(s: Schedule): string {
  if (s.kind === "monthly") return "m" + Math.min(s.day, 31);
  if (s.kind === "twice") return "t";
  return "w" + s.weekday;
}

/** Purchases per year, used to give every schedule the same yearly budget. */
export function buysPerYear(s: Schedule): number {
  if (s.kind === "monthly") return 12;
  if (s.kind === "twice") return 24;
  return 365.2425 / 7;
}

export function daysInMonth(y: number, m0: number): number {
  return new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
}

export function iso(y: number, m0: number, d: number): string {
  return new Date(Date.UTC(y, m0, d)).toISOString().slice(0, 10);
}

function parse(d: string): Date {
  return new Date(d + "T00:00:00Z");
}

/** Calendar dates a schedule fires on, inclusive of start and end (YYYY-MM-DD, UTC). */
export function scheduleDates(s: Schedule, start: string, end: string): string[] {
  const out: string[] = [];
  if (start > end) return out;
  if (s.kind === "weekly") {
    const t = parse(start);
    const shift = (s.weekday - t.getUTCDay() + 7) % 7;
    t.setUTCDate(t.getUTCDate() + shift);
    while (true) {
      const d = t.toISOString().slice(0, 10);
      if (d > end) break;
      out.push(d);
      t.setUTCDate(t.getUTCDate() + 7);
    }
    return out;
  }
  const a = parse(start);
  let y = a.getUTCFullYear();
  let m = a.getUTCMonth();
  const targets = s.kind === "twice" ? [1, 15] : [s.day];
  while (true) {
    if (iso(y, m, 1) > end) break;
    for (const t of targets) {
      const d = iso(y, m, Math.min(t, daysInMonth(y, m)));
      if (d >= start && d <= end) out.push(d);
    }
    m++;
    if (m === 12) { m = 0; y++; }
  }
  return out;
}

export interface Purchase {
  /** the scheduled date */
  scheduled: string;
  /** the candle date actually used (same day unless the series has a gap) */
  filled: string;
  price: number;
  spend: number;
  units: number;
}

export interface SimResult {
  schedule: Schedule;
  amount: number;
  purchases: Purchase[];
  skipped: string[];
  spent: number;
  units: number;
  value: number;
  avgCost: number;
  valuedAt: string;
  lastClose: number;
}

/** Max days a missing candle is rolled forward before the buy is skipped. */
export const MAX_ROLL = 3;

/**
 * Simulate a recurring buy. Each buy fills at the UTC daily open of the scheduled day
 * (the first price of that day): a price a person could actually get with a buy set in advance.
 * The holding is valued at the latest close in the series.
 */
export function simulate(days: Day[], s: Schedule, amount: number, start: string, end?: string): SimResult {
  const last = days[days.length - 1];
  const stop = end && end < last.d ? end : last.d;
  const idx = new Map<string, number>();
  days.forEach((x, i) => idx.set(x.d, i));
  const purchases: Purchase[] = [];
  const skipped: string[] = [];
  for (const d of scheduleDates(s, start, stop)) {
    let hit: Day | undefined;
    const t = parse(d);
    for (let k = 0; k <= MAX_ROLL && !hit; k++) {
      const key = t.toISOString().slice(0, 10);
      const i = idx.get(key);
      if (i !== undefined && days[i].o > 0) hit = days[i];
      t.setUTCDate(t.getUTCDate() + 1);
    }
    if (!hit || hit.d > stop) { skipped.push(d); continue; }
    purchases.push({ scheduled: d, filled: hit.d, price: hit.o, spend: amount, units: amount / hit.o });
  }
  const spent = purchases.reduce((a, p) => a + p.spend, 0);
  const units = purchases.reduce((a, p) => a + p.units, 0);
  const endDay = days[idx.get(stop) ?? days.length - 1];
  return {
    schedule: s, amount, purchases, skipped, spent, units,
    value: units * endDay.c,
    avgCost: units > 0 ? spent / units : 0,
    valuedAt: endDay.d,
    lastClose: endDay.c,
  };
}
