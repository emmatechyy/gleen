import type { Metadata } from "next";
import Link from "next/link";
import Logo from "../Logo";
import { loadDataMode } from "@/lib/data";
import { longDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Resources: where Gleen's prices come from",
  description: "The CoinMarketCap API endpoints, dates and buying rule behind every Gleen receipt.",
};

const DOCS = "https://coinmarketcap.com/api/documentation/v1/";

export default function ResourcesPage() {
  const data = loadDataMode();
  const real = data.mode === "cmc" ? data : null;
  const first = real ? real.refs.map((r) => r.first).sort()[0] : null;
  const last = real ? real.refs.map((r) => r.last).sort().at(-1)! : null;
  const coins = real ? new Set(real.refs.map((r) => r.coin)).size : null;
  const currencies = real ? new Set(real.refs.map((r) => r.currency)).size : null;

  return (
    <>
      <header className="top">
        <div className="wrap top-row">
          <Link className="wordmark" href="/" aria-label="Gleen, home"><Logo /></Link>
          <nav className="top-nav" aria-label="Pages">
            <Link href="/receipt">Receipt</Link>
          </nav>
        </div>
      </header>
      <main className="wrap resources">
        <p className="back"><Link href="/">Back to start</Link></p>
        <h1>Resources</h1>
        <p className="lead">Where the numbers on a Gleen receipt come from, in plain words.</p>

        <section aria-labelledby="r-prices">
          <h2 id="r-prices">Where the prices come from</h2>
          <p>Every price is from the CoinMarketCap API. Gleen saved the prices ahead of time{real ? `: ${real.refs.length} saved series, which is ${coins} coins (BTC, ETH, SOL, BNB, XRP) in ${currencies} currencies` : ""}. The receipt reads those saved files, so it never makes up a price.</p>
        </section>

        <section aria-labelledby="r-endpoints">
          <h2 id="r-endpoints">Which CoinMarketCap endpoints</h2>
          <dl className="defs">
            <div><dt><code>GET /v1/fiat/map</code></dt><dd>The list of currencies CoinMarketCap supports.</dd></div>
            <div><dt><code>GET /v1/cryptocurrency/map</code></dt><dd>The list of coins and their CoinMarketCap ids.</dd></div>
            <div><dt><code>GET /v5/cryptocurrency/ohlcv/historical</code></dt><dd>One row per day for a coin in a currency: open, high, low, close and volume. This is where the receipt&rsquo;s prices come from.</dd></div>
          </dl>
          {real?.credits != null && <p>Saving all of it used {real.credits} API credits.</p>}
          <p><a href={DOCS} rel="noopener noreferrer">CoinMarketCap API documentation</a></p>
        </section>

        <section aria-labelledby="r-dates">
          <h2 id="r-dates">Which dates are covered</h2>
          {real && first && last ? (
            <p>365 daily prices per series, from {longDate(first)} to {longDate(last)}. A receipt cannot start before the first date. That is about one year, the limit of the CoinMarketCap Basic plan this app uses.</p>
          ) : (
            <p>Price history is not loaded in this build, so no dates are shown.</p>
          )}
        </section>

        <section aria-labelledby="r-buy">
          <h2 id="r-buy">How a buy is priced</h2>
          <ul>
            <li>Each buy fills at the open price of that day, in UTC.</li>
            <li>What you would hold today is valued at the latest close.</li>
            <li>The receipt starts in Nigerian naira. You can switch the currency.</li>
          </ul>
        </section>

        <section aria-labelledby="r-advice">
          <h2 id="r-advice">Not financial advice</h2>
          <p>Gleen shows what a regular buy would have done in the past. Past prices do not predict future prices. It is not financial advice.</p>
        </section>

        <section aria-labelledby="r-see">
          <h2 id="r-see">See it on a receipt</h2>
          <ul className="links">
            <li><Link href="/receipt">Open the receipt</Link></li>
            <li><Link href="/receipt#evidence">Behind the numbers: the exact API request</Link></li>
            <li><Link href="/">Back to start</Link></li>
          </ul>
        </section>
      </main>
      <footer className="wrap colophon">
        <p>Gleen is not financial advice. Past prices do not predict future prices.</p>
        <p>Built by Sniper for the CoinMarketCap API Hackathon, Round 2.</p>
      </footer>
    </>
  );
}
