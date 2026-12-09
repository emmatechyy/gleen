import { simulate, type Schedule } from "./schedule";
import type { Day } from "./types";

export interface WorldInput {
  currency: string;
  currencyName?: string;
  days: Day[];
}

export interface WorldRow {
  currency: string;
  currencyName?: string;
  /** (worth now - put in) / put in, in percent. Independent of the amount per buy. */
  pct: number;
  buys: number;
}

/** Same coin, schedule and start, priced in each currency. Amount cancels out of the percentage. */
export function worldResults(series: WorldInput[], schedule: Schedule, start: string): WorldRow[] {
  const rows: WorldRow[] = [];
  for (const s of series) {
    const r = simulate(s.days, schedule, 1, start);
    if (r.purchases.length === 0 || r.spent <= 0) continue;
    rows.push({
      currency: s.currency,
      currencyName: s.currencyName,
      pct: ((r.value - r.spent) / r.spent) * 100,
      buys: r.purchases.length,
    });
  }
  return rows.sort((a, b) => b.pct - a.pct || a.currency.localeCompare(b.currency));
}

export function resultPhrase(pct: number): string {
  if (Math.abs(pct) < 0.05) return "About even";
  return (pct < 0 ? "Down " : "Up ") + Math.abs(pct).toFixed(1) + "%";
}

/** Percentage-point gap versus naira. Positive means this currency kept more of what was put in. */
export function vsNaira(pct: number, nairaPct: number): string {
  const gap = pct - nairaPct;
  if (Math.abs(gap) < 0.05) return "Same as naira";
  return Math.abs(gap).toFixed(1) + (gap > 0 ? " points better" : " points worse");
}
