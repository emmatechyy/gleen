/** One UTC day of a CoinMarketCap 1d candle, reduced to what Gleen uses. */
export interface Day {
  /** UTC date, YYYY-MM-DD, taken from openTime */
  d: string;
  /** open price (first price of the UTC day), in the series currency */
  o: number;
  /** close price (last price of the UTC day), in the series currency */
  c: number;
  /** ISO time the day's high printed (highTime) */
  ht: string | null;
  /** ISO time the day's low printed (lowTime). Shown only; never used as a fill price. */
  lt: string | null;
}

export interface Evidence {
  endpoint: string;
  /** Query parameters exactly as sent. The API key travels in a header and is never stored. */
  params: Record<string, string>;
  httpStatus: number;
  fetchedAt: string;
  creditCount: number | null;
  elapsedMs: number | null;
  rows: number;
  /** First and last raw candle rows, verbatim from the response */
  firstRows: unknown[];
  lastRows: unknown[];
}

export interface Series {
  coin: string;
  coinName: string;
  coinId: number;
  currency: string;
  currencyId: number;
  currencySign: string;
  currencyName?: string;
  days: Day[];
  evidence: Evidence;
  /** "cmc" = loaded from a saved CoinMarketCap response. "synthetic" = local preview only. */
  source: "cmc" | "synthetic";
}
