export interface SeriesRef {
  file: string; coin: string; coinName: string; currency: string; currencySign: string; currencyName?: string;
  first: string; last: string; rows: number;
}

export type DataMode =
  | { mode: "cmc"; refs: SeriesRef[]; fetchedAt: string | null; credits: number | null }
  | { mode: "preview"; refs: SeriesRef[] }
  | { mode: "empty" };

export const PREVIEW_COINS: [string, string, number][] = [["BTC", "Bitcoin", 13500], ["ETH", "Ethereum", 750], ["SOL", "Solana", 2]];
export const PREVIEW_CUR: [string, string][] = [["USD", "$"], ["NGN", "\u20a6"]];

export const PREVIEW_START_PRICE: Record<string, number> = Object.fromEntries(PREVIEW_COINS.map(([c, , p]) => [c, p]));
