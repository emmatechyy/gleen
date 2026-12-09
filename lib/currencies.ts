/** Display names, regions and a starting amount per buy for the currencies Gleen has history for. */
export interface CurrencyMeta { name: string; region: Region; start: number }
export type Region = "Africa" | "Americas" | "Europe" | "Middle East" | "Asia and Pacific";
export const REGIONS: Region[] = ["Africa", "Americas", "Europe", "Middle East", "Asia and Pacific"];

// Starting amounts are only a prefilled input, roughly a modest monthly buy in each currency. They never feed a result on their own.
export const CURRENCIES: Record<string, CurrencyMeta> = {
  NGN: { name: "Nigerian naira", region: "Africa", start: 150000 },
  KES: { name: "Kenyan shilling", region: "Africa", start: 13000 },
  ZAR: { name: "South African rand", region: "Africa", start: 1800 },
  GHS: { name: "Ghanaian cedi", region: "Africa", start: 1200 },
  EGP: { name: "Egyptian pound", region: "Africa", start: 5000 },
  USD: { name: "US dollar", region: "Americas", start: 100 },
  CAD: { name: "Canadian dollar", region: "Americas", start: 150 },
  MXN: { name: "Mexican peso", region: "Americas", start: 2000 },
  BRL: { name: "Brazilian real", region: "Americas", start: 600 },
  ARS: { name: "Argentine peso", region: "Americas", start: 150000 },
  EUR: { name: "Euro", region: "Europe", start: 100 },
  GBP: { name: "British pound", region: "Europe", start: 100 },
  CHF: { name: "Swiss franc", region: "Europe", start: 100 },
  TRY: { name: "Turkish lira", region: "Europe", start: 5000 },
  AED: { name: "UAE dirham", region: "Middle East", start: 400 },
  INR: { name: "Indian rupee", region: "Asia and Pacific", start: 9000 },
  PKR: { name: "Pakistani rupee", region: "Asia and Pacific", start: 28000 },
  CNY: { name: "Chinese yuan", region: "Asia and Pacific", start: 700 },
  JPY: { name: "Japanese yen", region: "Asia and Pacific", start: 15000 },
  KRW: { name: "South Korean won", region: "Asia and Pacific", start: 150000 },
  IDR: { name: "Indonesian rupiah", region: "Asia and Pacific", start: 1600000 },
  PHP: { name: "Philippine peso", region: "Asia and Pacific", start: 6000 },
  SGD: { name: "Singapore dollar", region: "Asia and Pacific", start: 150 },
  AUD: { name: "Australian dollar", region: "Asia and Pacific", start: 150 },
};

export function currencyName(code: string, fallback?: string): string {
  return CURRENCIES[code]?.name ?? fallback ?? code;
}
export function startAmount(code: string): number {
  return CURRENCIES[code]?.start ?? 100;
}
