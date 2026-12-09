import type { Day, Series } from "./types";

/**
 * Deterministic synthetic price series. Used by the test suite and by the local
 * preview mode (GLEEN_PREVIEW=1). It is NOT CoinMarketCap data and the UI labels it so.
 */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SynthOpts {
  start: string; end: string; startPrice: number; seed: number;
  drift?: number; vol?: number;
  /** optional multiplier on the open for a weekday (0 = Sunday) */
  weekdayBias?: Record<number, number>;
  /** iid noise around a flat level instead of a random walk */
  flat?: boolean;
}

export function synthDays(o: SynthOpts): Day[] {
  const rnd = mulberry32(o.seed);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const out: Day[] = [];
  const t = new Date(o.start + "T00:00:00Z");
  let p = o.startPrice;
  while (true) {
    const d = t.toISOString().slice(0, 10);
    if (d > o.end) break;
    const level = o.flat ? o.startPrice * Math.exp((o.vol ?? 0.03) * gauss()) : p;
    const bias = o.weekdayBias?.[t.getUTCDay()] ?? 1;
    const open = level * bias;
    const close = o.flat ? level : (p = p * Math.exp((o.drift ?? 0.0005) + (o.vol ?? 0.03) * gauss()));
    const hh = (n: number) => String(Math.floor(n) % 24).padStart(2, "0");
    out.push({ d, o: open, c: close, ht: d + "T" + hh(rnd() * 24) + ":00:00.000Z", lt: d + "T" + hh(rnd() * 24) + ":00:00.000Z" });
    t.setUTCDate(t.getUTCDate() + 1);
  }
  return out;
}

export function syntheticSeries(coin: string, coinName: string, currency: string, sign: string, scale: number, seed: number, startPrice: number, end: string): Series {
  const days = synthDays({ start: "2018-01-01", end, startPrice: startPrice * scale, seed });
  return {
    coin, coinName, coinId: 0, currency, currencyId: 0, currencySign: sign, days, source: "synthetic",
    evidence: {
      endpoint: "(none: synthetic preview series)", params: {}, httpStatus: 0, fetchedAt: "", creditCount: null,
      elapsedMs: null, rows: days.length, firstRows: [], lastRows: [],
    },
  };
}
