import type { Day } from "./types";
import { WEEKDAYS, buysPerYear, ordinal, scheduleKey, simulate, type Schedule, type SimResult } from "./schedule";

/** Every schedule a person can set in advance on Binance- or Coinbase-style recurring buys. */
export function candidateSchedules(): Schedule[] {
  const out: Schedule[] = [];
  for (let d = 1; d <= 28; d++) out.push({ kind: "monthly", day: d });
  out.push({ kind: "monthly", day: 31 });
  out.push({ kind: "twice" });
  for (let w = 0; w < 7; w++) out.push({ kind: "weekly", weekday: w });
  return out;
}

/** Amount per buy that gives schedule b the same yearly budget as schedule a at amount. */
export function equalBudgetAmount(a: Schedule, amount: number, b: Schedule): number {
  return (amount * buysPerYear(a)) / buysPerYear(b);
}

/** Mean log fill price per calendar month (YYYY-MM). */
function monthlyLogPrice(r: SimResult): Map<string, number> {
  const acc = new Map<string, { s: number; n: number }>();
  for (const p of r.purchases) {
    const m = p.scheduled.slice(0, 7);
    const v = acc.get(m) ?? { s: 0, n: 0 };
    v.s += Math.log(p.price); v.n++;
    acc.set(m, v);
  }
  const out = new Map<string, number>();
  acc.forEach((v, k) => out.set(k, v.s / v.n));
  return out;
}

export interface PairStats { months: number; mean: number; t: number; pct: number }

/**
 * Paired monthly comparison. Positive mean = the candidate paid less than the chosen schedule.
 * pct is the typical price difference in percent; t is a one-sample t statistic on the monthly gaps.
 */
export function pairStats(chosen: Map<string, number>, cand: Map<string, number>, months: string[]): PairStats {
  const diffs: number[] = [];
  for (const m of months) {
    const a = chosen.get(m), b = cand.get(m);
    if (a !== undefined && b !== undefined) diffs.push(a - b);
  }
  const n = diffs.length;
  if (n < 2) return { months: n, mean: 0, t: 0, pct: 0 };
  const mean = diffs.reduce((x, y) => x + y, 0) / n;
  const sd = Math.sqrt(diffs.reduce((x, y) => x + (y - mean) * (y - mean), 0) / (n - 1));
  const t = sd === 0 ? (mean === 0 ? 0 : Math.sign(mean) * Infinity) : mean / (sd / Math.sqrt(n));
  return { months: n, mean, t, pct: (Math.exp(mean) - 1) * 100 };
}

/** "the 25th", "the 1st and 15th", "buying on Fridays": what to keep. */
export function keepPhrase(s: Schedule): string {
  if (s.kind === "monthly") return s.day >= 31 ? "the last day of the month" : "the " + ordinal(s.day);
  if (s.kind === "twice") return "the 1st and 15th";
  return "buying on " + WEEKDAYS[s.weekday] + "s";
}
/** "buying on the 5th", "buying on Mondays". */
export function buyPhrase(s: Schedule): string {
  if (s.kind === "monthly") return "buying on " + (s.day >= 31 ? "the last day of the month" : "the " + ordinal(s.day));
  if (s.kind === "twice") return "buying on the 1st and 15th";
  return "buying on " + WEEKDAYS[s.weekday] + "s";
}

/** text = the technical sentence (behind "How this was checked"); plain = the beginner sentence, with no statistics. */
export type Verdict =
  | { kind: "short"; text: string; plain: string; monthsNeeded: number; months: number }
  | { kind: "limited"; text: string; plain: string; best: Schedule; early: PairStats; late: PairStats }
  | { kind: "keep"; text: string; plain: string; best: Schedule; early: PairStats; late: PairStats }
  | { kind: "switch"; text: string; plain: string; best: Schedule; early: PairStats; late: PairStats };

/** Months in each half needed for the full split-half check. */
export const MIN_HALF_MONTHS = 12;
/** Months in each half needed for the limited, report-only check (about one year of history). */
export const MIN_LIMITED_HALF_MONTHS = 5;
/** t threshold for "more than chance" on the later half. */
export const T_THRESHOLD = 2;

function fmtPct(x: number): string {
  return Math.abs(x).toFixed(x !== 0 && Math.abs(x) < 0.1 ? 2 : 1) + "%";
}

/**
 * Split-half check. Pick the best alternative on the earlier half of the months, then test only
 * that one on the later half. It counts as a real gap only if it is still cheaper there with t >= 2.
 */
export function splitHalfVerdict(days: Day[], chosen: Schedule, start: string, end?: string): Verdict {
  const base = simulate(days, chosen, 1, start, end);
  const chosenM = monthlyLogPrice(base);
  const months = [...chosenM.keys()].sort();
  const half = Math.floor(months.length / 2);
  const keepName = keepPhrase(chosen);
  const keep = "Keep " + keepName + ".";
  if (half < MIN_LIMITED_HALF_MONTHS) {
    return {
      kind: "short", months: months.length, monthsNeeded: MIN_HALF_MONTHS * 2,
      text: "Not enough history to test: " + months.length + " months of buys, and the split check needs " + MIN_HALF_MONTHS * 2 + ". Keep the day that matches payday.",
      plain: "There is not enough price history yet to compare schedules fairly, so keep the day that matches your payday.",
    };
  }
  const early = months.slice(0, half);
  const late = months.slice(half);
  const ck = scheduleKey(chosen);
  let best: { s: Schedule; st: PairStats; m: Map<string, number> } | null = null;
  for (const s of candidateSchedules()) {
    if (scheduleKey(s) === ck) continue;
    const m = monthlyLogPrice(simulate(days, s, 1, start, end));
    const st = pairStats(chosenM, m, early);
    if (!best || st.mean > best.st.mean) best = { s, st, m };
  }
  const b = best!;
  const lateSt = pairStats(chosenM, b.m, late);
  const alt = buyPhrase(b.s);
  const Alt = alt.charAt(0).toUpperCase() + alt.slice(1);

  if (half < MIN_HALF_MONTHS) {
    // About a year of history: report the split, never call an edge.
    const head = "Keep " + keepName + ". Only " + months.length + " months of buys exist, so this check is limited and cannot show a reliable timing edge. ";
    const tail = b.st.mean <= 0
      ? "In the first " + early.length + " months no other schedule paid less than yours, so there was nothing to carry into the last " + late.length + "."
      : "In the first " + early.length + " months the cheapest alternative, " + alt + ", paid " + fmtPct(b.st.pct) + " less than yours; in the last " + late.length + " it paid " + fmtPct(lateSt.pct) + (lateSt.mean >= 0 ? " less" : " more") + " (t = " + lateSt.t.toFixed(1) + ").";
    const plain = b.st.mean <= 0
      ? keep + " No other schedule you could have set in advance did better over this year."
      : lateSt.mean > 0
        ? keep + " " + Alt + " came out a little cheaper, but one year is too short to tell a real pattern from luck."
        : keep + " " + Alt + " looked cheaper early in the year, but that did not last.";
    return { kind: "limited", best: b.s, early: b.st, late: lateSt, text: head + tail, plain };
  }
  const mineBuy = buyPhrase(chosen);
  if (b.st.mean > 0 && lateSt.mean > 0 && lateSt.t >= T_THRESHOLD) {
    return {
      kind: "switch", best: b.s, early: b.st, late: lateSt,
      text: Alt + " paid " + fmtPct(b.st.pct) + " less than " + mineBuy + " in the earlier half, and was still " + fmtPct(lateSt.pct) + " cheaper in the later half (t = " + lateSt.t.toFixed(1) + "), so that gap held.",
      plain: Alt + " paid about " + fmtPct(lateSt.pct) + " less per coin than " + mineBuy + ", in both the earlier and the later part of the history. It is a small difference next to the price moves themselves.",
    };
  }
  const why = b.st.mean <= 0
    ? "no other schedule paid less in the earlier half"
    : lateSt.mean <= 0
      ? "the best earlier alternative, " + alt + ", paid " + fmtPct(lateSt.pct) + " more in the later half"
      : "the best earlier alternative, " + alt + ", was only " + fmtPct(lateSt.pct) + " cheaper in the later half, which is within chance (t = " + lateSt.t.toFixed(1) + ")";
  const plain = b.st.mean <= 0
    ? keep + " No other schedule you could have set in advance did better."
    : lateSt.mean <= 0
      ? keep + " " + Alt + " looked cheaper at first, but that did not last."
      : keep + " " + Alt + " stayed a little cheaper, but not by enough to rule out luck.";
  return {
    kind: "keep", best: b.s, early: b.st, late: lateSt,
    text: "Keep " + keepName + ": " + why + ".",
    plain,
  };
}
