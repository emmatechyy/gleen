"use client";

import { useEffect, useMemo, useState } from "react";
import { PREVIEW_START_PRICE, type DataMode, type SeriesRef } from "@/lib/refs";
import type { Series } from "@/lib/types";
import { WEEKDAYS, ordinal, scheduleKey, scheduleLabel, simulate, type Schedule, type SimResult } from "@/lib/schedule";
import { equalBudgetAmount, splitHalfVerdict, type Verdict } from "@/lib/verdict";
import { syntheticSeries } from "@/lib/synthetic";
import { longDate, money, price, signedPct, units } from "@/lib/format";

type Kind = Schedule["kind"];
const DEFAULT_AMOUNT: Record<string, number> = { USD: 100, EUR: 100, GBP: 100, NGN: 150000, KES: 13000, ZAR: 1800 };
const PREVIEW_RATE: Record<string, number> = { USD: 1, NGN: 1450 };

export default function Gleen({ data }: { data: DataMode }) {
  if (data.mode === "empty") return <Shell status={<>History not loaded</>}><EmptyState /></Shell>;
  return <Workspace data={data} />;
}

function Shell({ status, children, banner }: { status: React.ReactNode; children: React.ReactNode; banner?: React.ReactNode }) {
  return (
    <>
      {banner}
      <header className="masthead">
        <div className="wrap masthead-row">
          <p className="wordmark">Gleen</p>
          <p className="tagline">A receipt for the recurring buy you are about to set, in the currency you are paid in.</p>
          <p className="status">{status}</p>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap colophon">
        <p>Not financial advice. Past prices do not tell you future prices. Gleen only compares schedules you could set in advance; it never compares against the cheapest day in hindsight.</p>
        <p>Built by Sniper for the CoinMarketCap API Hackathon, Round 2.</p>
      </footer>
    </>
  );
}

function Workspace({ data }: { data: Exclude<DataMode, { mode: "empty" }> }) {
  const refs = data.refs;
  const ORDER = ["BTC", "ETH", "SOL", "BNB", "XRP"];
  const coins = uniq(refs.map((r) => r.coin)).sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99 || a.localeCompare(b));
  const [coin, setCoin] = useState(coins[0]);
  const currencies = refs.filter((r) => r.coin === coin).map((r) => r.currency);
  const [currency, setCurrency] = useState(currencies.includes("NGN") ? "NGN" : currencies[0]);
  const cur = currencies.includes(currency) ? currency : currencies[0];
  const ref = refs.find((r) => r.coin === coin && r.currency === cur)!;

  const [amountText, setAmountText] = useState(String(DEFAULT_AMOUNT[cur] ?? 100));
  const [kind, setKind] = useState<Kind>("monthly");
  const [payday, setPayday] = useState(25);
  const [weekday, setWeekday] = useState(5);
  const [start, setStart] = useState("2020-01-01");

  const [series, setSeries] = useState<Series | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setLoadError(null);
    if (data.mode === "preview") {
      setSeries(syntheticSeries(ref.coin, ref.coinName, ref.currency, ref.currencySign, PREVIEW_RATE[ref.currency] ?? 1,
        ref.coin.charCodeAt(0) * 31 + ref.coin.length, PREVIEW_START_PRICE[ref.coin] ?? 100, ref.last));
      return;
    }
    setSeries(null);
    fetch("/series/" + ref.file)
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((s: Series) => { if (live) setSeries(s); })
      .catch((e) => { if (live) setLoadError(String(e.message ?? e)); });
    return () => { live = false; };
  }, [data.mode, ref.file, ref.coin, ref.currency, ref.coinName, ref.currencySign, ref.last]);

  const amount = Number(amountText.replace(/[,\s]/g, ""));
  const amountOk = Number.isFinite(amount) && amount > 0;
  const schedule: Schedule = kind === "monthly" ? { kind, day: payday } : kind === "weekly" ? { kind, weekday } : { kind };
  const startClamped = start < ref.first ? ref.first : start > ref.last ? ref.last : start;

  const result = useMemo(() => {
    if (!series || !amountOk || series.currency !== cur || series.coin !== coin) return null;
    const mine = simulate(series.days, schedule, amount, startClamped);
    const verdict = splitHalfVerdict(series.days, schedule, startClamped);
    const alts = alternativesFor(schedule).map((s) => simulate(series.days, s, equalBudgetAmount(schedule, amount, s), startClamped));
    return { mine, verdict, alts, series };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, amount, amountOk, kind, payday, weekday, startClamped, cur, coin]);

  const preview = data.mode === "preview";
  const status = preview
    ? <>Synthetic preview series, not CoinMarketCap data</>
    : <>CoinMarketCap API snapshot{data.fetchedAt ? ", " + longDate(data.fetchedAt.slice(0, 10)) : ""}</>;

  return (
    <Shell status={status} banner={preview ? (
      <div className="preview-banner" role="note">
        <div className="wrap"><strong>Preview with a synthetic price series.</strong> This is not CoinMarketCap data and these are not real results. Run <code>npm run fetch</code> with an API key to load real history.</div>
      </div>
    ) : undefined}>
      <div className="layout">
        <form className="setup" aria-label="Recurring buy" onSubmit={(e) => e.preventDefault()}>
          <h1 className="setup-title">Recurring buy</h1>

          <fieldset className="field">
            <legend>Buy</legend>
            <div className="seg" role="radiogroup" aria-label="Coin">
              {coins.map((c) => (
                <label key={c} className="seg-item">
                  <input type="radio" name="coin" value={c} checked={coin === c} onChange={() => setCoin(c)} />
                  <span>{c}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="currency">Paid in</label>
            <select id="currency" value={cur} onChange={(e) => {
              const next = e.target.value;
              if (amountText === String(DEFAULT_AMOUNT[cur] ?? 100)) setAmountText(String(DEFAULT_AMOUNT[next] ?? 100));
              setCurrency(next);
            }}>
              {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="field">
            <label htmlFor="amount">Amount per buy</label>
            <div className="amount">
              <span aria-hidden="true">{ref.currencySign || cur}</span>
              <input id="amount" inputMode="decimal" autoComplete="off" value={amountText}
                aria-invalid={!amountOk} onChange={(e) => setAmountText(e.target.value)} />
            </div>
            {!amountOk && <p className="hint error">Enter an amount above zero.</p>}
          </div>

          <fieldset className="field">
            <legend>Repeats</legend>
            <div className="repeat">
              <label className="repeat-row">
                <input type="radio" name="kind" checked={kind === "monthly"} onChange={() => setKind("monthly")} />
                <span>Monthly, on payday</span>
              </label>
              {kind === "monthly" && (
                <div className="repeat-sub">
                  <label htmlFor="payday" className="sr-only">Payday</label>
                  <select id="payday" value={payday} onChange={(e) => setPayday(Number(e.target.value))}>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{ordinal(d)}</option>)}
                    <option value={31}>Last day of the month</option>
                  </select>
                  {payday >= 29 && payday < 31 && <p className="hint">In shorter months this buys on the last day.</p>}
                </div>
              )}
              <label className="repeat-row">
                <input type="radio" name="kind" checked={kind === "twice"} onChange={() => setKind("twice")} />
                <span>Twice a month, 1st and 15th</span>
              </label>
              <label className="repeat-row">
                <input type="radio" name="kind" checked={kind === "weekly"} onChange={() => setKind("weekly")} />
                <span>Weekly</span>
              </label>
              {kind === "weekly" && (
                <div className="repeat-sub">
                  <label htmlFor="weekday" className="sr-only">Weekday</label>
                  <select id="weekday" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                    {WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}
                  </select>
                </div>
              )}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="start">Starting</label>
            <input id="start" type="date" value={startClamped} min={ref.first} max={ref.last} onChange={(e) => e.target.value && setStart(e.target.value)} />
            <p className="hint">History for {coin}/{cur} runs {longDate(ref.first)} to {longDate(ref.last)}, the most the Basic CoinMarketCap plan allows (about 12 months).</p>
          </div>
        </form>

        <section className="output" aria-live="polite">
          {loadError && <p className="notice">Could not load the saved history for {coin}/{cur} ({loadError}).</p>}
          {!result && !loadError && <p className="notice">Loading {coin}/{cur} history.</p>}
          {result && <Receipt r={result.mine} verdict={result.verdict} series={result.series} preview={preview} />}
          {result && <Alternatives mine={result.mine} alts={result.alts} verdict={result.verdict} series={result.series} />}
          {result && <LowHours mine={result.mine} series={result.series} />}
          {result && <EvidenceBlock series={result.series} credits={data.mode === "cmc" ? data.credits : null} />}
        </section>
      </div>
    </Shell>
  );
}

function alternativesFor(s: Schedule): Schedule[] {
  const list: Schedule[] = [
    { kind: "monthly", day: 1 }, { kind: "monthly", day: 15 }, { kind: "monthly", day: 25 }, { kind: "monthly", day: 31 },
    { kind: "twice" },
    ...WEEKDAYS.map((_, i) => ({ kind: "weekly" as const, weekday: i === 6 ? 0 : i + 1 })),
  ];
  const k = scheduleKey(s);
  const out = list.filter((x) => scheduleKey(x) !== k);
  return [s, ...out];
}

function Receipt({ r, verdict, series, preview }: { r: SimResult; verdict: Verdict; series: Series; preview: boolean }) {
  const cur = series.currency;
  const first = r.purchases[0];
  const last = r.purchases[r.purchases.length - 1];
  const gain = r.spent > 0 ? (r.value / r.spent - 1) * 100 : 0;
  const no = series.coin + "-" + cur + "-" + scheduleKey(r.schedule).toUpperCase();
  if (r.purchases.length === 0) {
    return <article className="receipt"><p className="notice">This schedule makes no buys between the start date and {longDate(r.valuedAt)}.</p></article>;
  }
  return (
    <article className="receipt" aria-label="Receipt">
      {preview && <p className="stamp" aria-hidden="true">Synthetic</p>}
      <header className="r-head">
        <div>
          <p className="r-brand">Gleen</p>
          <p className="r-sub">Recurring buy, {series.coinName} in {cur}</p>
        </div>
        <p className="r-no">No. {no}</p>
      </header>

      <dl className="r-lines">
        <Line k="Schedule" v={scheduleLabel(r.schedule)} />
        <Line k="Per buy" v={money(r.amount, cur)} />
        <Line k="First buy" v={longDate(first.scheduled)} />
        <Line k="Last buy" v={longDate(last.scheduled)} />
      </dl>
      <hr className="r-rule" />
      <dl className="r-lines">
        <Line k="Buys made" v={String(r.purchases.length)} />
        <Line k="Total spent" v={money(r.spent, cur)} />
        <Line k={series.coinName + " held"} v={units(r.units, series.coin)} />
        <Line k="Average cost" v={price(r.avgCost, cur) + " / " + series.coin} />
      </dl>
      <hr className="r-rule" />
      <dl className="r-lines r-total">
        <Line k={"Worth at close, " + longDate(r.valuedAt)} v={money(r.value, cur)} />
        <Line k="Against spend" v={signedPct(gain)} />
      </dl>
      <hr className="r-rule r-double" />
      <section className="verdict" aria-label="Verdict">
        <p className="verdict-label">{verdict.kind === "switch" ? "Verdict: a schedule did better, and it held" : verdict.kind === "limited" ? "Verdict: keep your payday (limited check)" : "Verdict: keep your payday"}</p>
        <p className="verdict-text">{verdict.text}</p>
        {verdict.kind === "limited" && (
          <p className="verdict-method">Limited check: the history here is about one year, split into the earlier {verdict.early.months} and later {verdict.late.months} months. The full rule needs 12 months in each half, so this is reported for information and never counts as an edge.</p>
        )}
        {(verdict.kind === "keep" || verdict.kind === "switch") && (
          <p className="verdict-method">Split-half check: the best alternative was picked on the earlier {verdict.early.months} months and tested on the later {verdict.late.months}. A gap counts only if it is still there later with t of 2 or more.</p>
        )}
      </section>
      <hr className="r-rule" />
      <p className="r-foot">Each buy fills at the UTC daily open of its date, from the {series.source === "cmc" ? "CoinMarketCap" : "synthetic"} 1d candle. Missing days roll to the next candle. Not financial advice.</p>
    </article>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="line"><dt>{k}</dt><dd>{v}</dd></div>;
}

function Alternatives({ mine, alts, verdict, series }: { mine: SimResult; alts: SimResult[]; verdict: Verdict; series: Series }) {
  const cur = series.currency;
  const bestKey = verdict.kind === "short" || verdict.kind === "limited" ? null : scheduleKey(verdict.best);
  return (
    <section className="block" aria-labelledby="alts-h">
      <h2 id="alts-h">Schedules you could have set instead</h2>
      <p className="block-note">Same yearly budget as yours, same start date. Only schedules you can set in advance.</p>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="alts-h">
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">Schedule</th>
              <th scope="col" className="num">Per buy</th>
              <th scope="col" className="num">Buys</th>
              <th scope="col" className="num">Spent</th>
              <th scope="col" className="num">{series.coin} held</th>
              <th scope="col" className="num">Worth now</th>
              <th scope="col" className="num">Avg cost vs yours</th>
            </tr>
          </thead>
          <tbody>
            {alts.map((a, i) => {
              const k = scheduleKey(a.schedule);
              const diff = mine.avgCost > 0 ? (a.avgCost / mine.avgCost - 1) * 100 : 0;
              return (
                <tr key={k} className={i === 0 ? "is-mine" : undefined}>
                  <th scope="row">
                    {scheduleLabel(a.schedule)}
                    {i === 0 && <span className="tag">Yours</span>}
                    {k === bestKey && i !== 0 && <span className="tag tag-quiet">Best early</span>}
                  </th>
                  <td className="num">{money(a.amount, cur)}</td>
                  <td className="num">{a.purchases.length}</td>
                  <td className="num">{money(a.spent, cur)}</td>
                  <td className="num">{units(a.units, "")}</td>
                  <td className="num">{money(a.value, cur)}</td>
                  <td className="num">{i === 0 ? "\u2014" : signedPct(diff)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="block-note">Negative means that schedule paid less per coin than yours over the whole period. A small gap over the whole period is not an edge; the verdict above is the test.</p>
    </section>
  );
}

function LowHours({ mine, series }: { mine: SimResult; series: Series }) {
  const from = mine.purchases[0]?.filled ?? series.days[0].d;
  const counts = new Array(24).fill(0);
  let n = 0;
  for (const d of series.days) {
    if (d.d < from || !d.lt) continue;
    const h = Number(d.lt.slice(11, 13));
    if (Number.isFinite(h)) { counts[h]++; n++; }
  }
  if (n === 0) return null;
  const max = Math.max(...counts);
  return (
    <section className="block" aria-labelledby="low-h">
      <h2 id="low-h">When the daily low printed</h2>
      <p className="block-note">UTC hour of each day&rsquo;s low (lowTime) since your first buy, {n} days. For reading only: nobody can schedule a buy at the low, so this never enters the receipt.</p>
      <ol className="hours" aria-label="Days per UTC hour">
        {counts.map((c, h) => (
          <li key={h} title={String(h).padStart(2, "0") + ":00 UTC, " + c + " days"}>
            <span className="bar" style={{ height: (max ? (c / max) * 100 : 0) + "%" }} />
            <span className="h">{h % 6 === 0 ? String(h).padStart(2, "0") : ""}</span>
            <span className="sr-only">{String(h).padStart(2, "0")}:00 UTC: {c} days</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function EvidenceBlock({ series, credits }: { series: Series; credits: number | null }) {
  const e = series.evidence;
  if (series.source !== "cmc") {
    return (
      <section className="block evidence" aria-labelledby="ev-h">
        <h2 id="ev-h">Where the numbers come from</h2>
        <p className="block-note">Nowhere real yet. This preview uses a generated price series so the layout can be checked. No CoinMarketCap request was made.</p>
        <pre className="code">{"GET https://pro-api.coinmarketcap.com/v5/cryptocurrency/ohlcv/historical\n  ?id=<coin id>&interval=1d&time_start=2017-01-01&count=10000&convert_id=<fiat id>\nX-CMC_PRO_API_KEY: [kept out of the repo]"}</pre>
      </section>
    );
  }
  const qs = new URLSearchParams(e.params).toString();
  return (
    <section className="block evidence" aria-labelledby="ev-h">
      <h2 id="ev-h">Where the numbers come from</h2>
      <dl className="ev-grid">
        <div><dt>Request</dt><dd><code>GET {e.endpoint}</code></dd></div>
        <div><dt>Status</dt><dd>HTTP {e.httpStatus}</dd></div>
        <div><dt>Credits</dt><dd>{e.creditCount ?? "not reported"}{credits != null ? " (snapshot total " + credits + ")" : ""}</dd></div>
        <div><dt>Candles</dt><dd>{e.rows}</dd></div>
        <div><dt>Fetched</dt><dd>{e.fetchedAt.replace("T", " ").slice(0, 16)} UTC</dd></div>
      </dl>
      <pre className="code">{"GET https://pro-api.coinmarketcap.com" + e.endpoint + "?" + qs + "\nX-CMC_PRO_API_KEY: [removed]"}</pre>
      <p className="block-note">First and last rows of the saved response, verbatim. Values by position: open, high, low, close, volume, market cap, openTime, highTime, lowTime, closeTime.</p>
      <pre className="code">{"\"data\": [\n" + e.firstRows.map((r) => "  " + JSON.stringify(r)).join(",\n") + ",\n  \u2026\n  " + e.lastRows.map((r) => JSON.stringify(r)).join(",\n") + "\n]"}</pre>
    </section>
  );
}

function EmptyState() {
  return (
    <div className="layout">
      <div className="setup setup-empty">
        <h1 className="setup-title">Recurring buy</h1>
        <p>Pick a coin, the currency you are paid in, an amount and a schedule: monthly on payday, the 1st and 15th, or weekly. Gleen prints what that schedule would have bought, and checks it against every other schedule you could have set.</p>
        <p>The controls appear once real price history is loaded.</p>
      </div>
      <section className="output">
        <article className="receipt receipt-empty" aria-label="Receipt not printed">
          <header className="r-head">
            <div><p className="r-brand">Gleen</p><p className="r-sub">Receipt not printed</p></div>
            <p className="r-no">No. &mdash;</p>
          </header>
          <p className="empty-lead">No price history is loaded, so there is nothing to print. Gleen does not show made-up numbers.</p>
          <hr className="r-rule" />
          <ol className="steps">
            <li><span>Set a CoinMarketCap API key in your shell</span><code>export CMC_PRO_API_KEY=&hellip;</code></li>
            <li><span>Fetch and save the daily history</span><code>npm run fetch</code></li>
            <li><span>Rebuild; the page ships the saved snapshot</span><code>npm run build</code></li>
          </ol>
          <hr className="r-rule" />
          <dl className="r-lines">
            <Line k="GET /v1/fiat/map" v="currency ids" />
            <Line k="GET /v1/cryptocurrency/map" v="coin ids" />
            <Line k="GET /v5/cryptocurrency/ohlcv/historical" v="1d candles" />
          </dl>
          <p className="r-foot">The key is sent as a header and never written to disk. Not financial advice.</p>
        </article>
      </section>
    </div>
  );
}

function uniq<T>(a: T[]): T[] { return [...new Set(a)]; }
export type { SeriesRef };
