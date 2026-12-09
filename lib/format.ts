export function money(x: number, currency: string): string {
  const big = Math.abs(x) >= 1000;
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol",
    minimumFractionDigits: big ? 0 : 2, maximumFractionDigits: big ? 0 : 2,
  }).format(x);
}

export function price(x: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol",
    minimumFractionDigits: x >= 10000 ? 0 : x >= 1 ? 2 : 4,
    maximumFractionDigits: x >= 10000 ? 0 : x >= 1 ? 2 : 6,
  }).format(x);
}

export function units(x: number, coin: string): string {
  const digits = x >= 1000 ? 2 : x >= 1 ? 4 : 8;
  return x.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + " " + coin;
}

export function signedPct(x: number): string {
  const s = x > 0 ? "+" : x < 0 ? "\u2212" : "";
  return s + Math.abs(x).toFixed(1) + "%";
}

export function longDate(d: string): string {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
