function fmt(currency: string, min: number, max: number): Intl.NumberFormat {
  // narrowSymbol is clearest ("₦", "€") but turns many currencies into a bare "$".
  // For those, use the standard symbol ("A$", "CA$", "MX$") so amounts stay unambiguous.
  const narrow = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: min, maximumFractionDigits: max });
  const sym = narrow.formatToParts(1).find((p) => p.type === "currency")?.value ?? "";
  if (currency !== "USD" && (sym === "$" || sym === "\u00a5" && currency === "CNY")) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "symbol", minimumFractionDigits: min, maximumFractionDigits: max });
  }
  return narrow;
}

export function money(x: number, currency: string): string {
  const big = Math.abs(x) >= 1000;
  return fmt(currency, big ? 0 : 2, big ? 0 : 2).format(x);
}

export function price(x: number, currency: string): string {
  return fmt(currency, x >= 10000 ? 0 : x >= 1 ? 2 : 4, x >= 10000 ? 0 : x >= 1 ? 2 : 6).format(x);
}

/** The currency's symbol as Gleen prints it, for the amount input prefix. */
export function symbol(currency: string): string {
  return fmt(currency, 0, 0).formatToParts(1).find((p) => p.type === "currency")?.value ?? currency;
}

export function group(x: number): string {
  return x.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function units(x: number, coin: string): string {
  const digits = x >= 1000 ? 2 : x >= 1 ? 4 : 8;
  return x.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + (coin ? " " + coin : "");
}

export function signedPct(x: number): string {
  const s = x > 0 ? "+" : x < 0 ? "\u2212" : "";
  return s + Math.abs(x).toFixed(1) + "%";
}

export function longDate(d: string): string {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function monthYear(d: string): string {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
