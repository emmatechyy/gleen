"use client";

import { useEffect, useMemo, useState } from "react";
import { PREVIEW_START_PRICE, type DataMode, type SeriesRef } from "@/lib/refs";
import type { Series } from "@/lib/types";
import { WEEKDAYS, ordinal, scheduleKey, simulate, type Schedule, type SimResult } from "@/lib/schedule";
import { equalBudgetAmount, splitHalfVerdict, MIN_HALF_MONTHS, type Verdict } from "@/lib/verdict";
import { syntheticSeries } from "@/lib/synthetic";
import { CURRENCIES, REGIONS, currencyName, startAmount } from "@/lib/currencies";
import { resultPhrase, vsNaira, worldResults, type WorldRow } from "@/lib/world";
import { group, longDate, money, monthYear, price, symbol, units } from "@/lib/format";

type Kind = Schedule["kind"];
const COIN_ORDER = ["BTC", "ETH", "SOL", "BNB", "XRP"];
const PREVIEW_RATE: Record<string, number> = { USD: 1, NGN: 1450 };

/** Everyday wording for a schedule, used on the receipt and in the table. */
function howOften(s: Schedule): string {
  if (s.kind === "monthly") return s.day >= 31 ? "Monthly, last day" : "Monthly, " + ordinal(s.day);
  if (s.kind === "twice") return "Twice a month, 1st and 15th";
  return "Weekly, " + WEEKDAYS[s.weekday] + "s";
}

export default function Gleen({ data }: { data: DataMode }) {
  if (data.mode === "empty") return <Shell status="No price history loaded"><EmptyState /></Shell>;
  return <Workspace data={data} />;
}

function Shell({ status, children, banner }: { status: React.ReactNode; children: React.ReactNode; banner?: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#receipt">Skip to the receipt</a>
      {banner}
      <header className="top">
        <div className="wrap top-row">
          <p className="wordmark">Gleen</p>
          <p className="status">{status}</p>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap colophon">
        <p>Gleen is not financial advice. Past prices do not predict future prices. It only compares schedules you could have set up in advance; it never compares against the cheapest day picked with hindsight.</p>
        <p>Built by Sniper for the CoinMarketCap API Hackathon, Round 2.</p>
      </footer>
    </>
  );
}

function Workspace({ data }: { data: Exclude<DataMode, { mode: "empty" }> }) {
  const refs = data.refs;
  const coins = uniq(refs.map((r) => r.coin)).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const [coin, setCoin] = useState(coins[0]);
  const coinRefs = refs.filter((r) => r.coin === coin);
  const codes = coinRefs.map((r) => r.currency);
  const [currency, setCurrency] = useState(codes.includes("NGN") ? "NGN" : codes.includes("USD") ? "USD" : codes[0]);
  const cur = codes.includes(currency) ? currency : codes[0];
  const ref = coinRefs.find((r) => r.currency === cur)!;

  const [amountText, setAmountText] = useState(group(startAmount(cur)));
  const [kind, setKind] = useState<Kind>("monthly");
  const [payday, setPayday] = useState(25);
  const [weekday, setWeekday] = useState(5);
  const months = monthStarts(ref.first, ref.last);
  const [start, setStart] = useState(months[0].value);

  const [series, setSeries] = useState<Series | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [worldSeries, setWorldSeries] = useState<Series[] | null>(null);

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

  useEffect(() => {
    let live = true;
    setWorldSeries(null);
    if (data.mode === "preview") {
      setWorldSeries(coinRefs.map((r) => syntheticSeries(r.coin, r.coinName, r.currency, r.currencySign, PREVIEW_RATE[r.currency] ?? 1,
        r.coin.charCodeAt(0) * 31 + r.coin.length, PREVIEW_START_PRICE[r.coin] ?? 100, r.last)));
      return;
    }
    Promise.all(coinRefs.map((r) => fetch("/series/" + r.file).then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json() as Promise<Series>;
    })))
      .then((all) => { if (live) setWorldSeries(all); })
      .catch(() => { if (live) setWorldSeries([]); });
    return () => { live = false; };
    // coinRefs is derived from coin; reload when the coin changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.mode, coin]);

  const world = useMemo(() => {
    if (!worldSeries || worldSeries.length === 0) return null;
    const rows = worldResults(worldSeries.filter((s) => s.coin === coin), schedule, startClamped);
    return rows.length ? rows : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldSeries, coin, kind, payday, weekday, startClamped]);

  const preview = data.mode === "preview";
  const status = preview
    ? "Synthetic preview prices, not CoinMarketCap data"
    : <>Prices from the CoinMarketCap API, {longDate(ref.first)} to {longDate(ref.last)}. <a href="#evidence">See the API calls</a></>;
  const byRegion = REGIONS.map((region) => ({ region, items: coinRefs.filter((r) => (CURRENCIES[r.currency]?.region ?? "Other") === region) }))
    .filter((g) => g.items.length > 0);
  const unlisted = coinRefs.filter((r) => !CURRENCIES[r.currency]);
  const coinName = coinRefs[0]?.coinName ?? coin;

  return (
    <Shell status={status} banner={preview ? (
      <div className="preview-banner" role="note">
        <div className="wrap"><strong>Preview with a synthetic price series.</strong> This is not CoinMarketCap data and these are not real results.</div>
      </div>
    ) : undefined}>
      <section className="intro">
        <h1>See what a regular crypto buy would have given you in naira, and how the same buy turned out around the world.</h1>
        <p>The receipt starts in Nigerian naira. Choose a coin, an amount and how often you would buy. Gleen prints what that buy would have given you from the past year of real prices, then repeats the same buy in every other currency it has, measured against naira.</p>
      </section>

      <div className="layout">
        <form className="setup" aria-label="Your recurring buy" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="step">
            <legend><span className="n">1</span>Coin</legend>
            <div className="seg" role="radiogroup" aria-label="Coin">
              {coins.map((c) => (
                <label key={c} className="seg-item">
                  <input type="radio" name="coin" value={c} checked={coin === c} onChange={() => setCoin(c)} />
                  <span>{c}</span>
                </label>
              ))}
            </div>
            <p className="hint">{coinName}</p>
          </fieldset>

          <div className="step">
            <label htmlFor="currency" className="step-label"><span className="n">2</span>Currency you are paid in</label>
            <select id="currency" value={cur} onChange={(e) => {
              const next = e.target.value;
              if (Number(amountText.replace(/[,\s]/g, "")) === startAmount(cur)) setAmountText(group(startAmount(next)));
              setCurrency(next);
            }}>
              {byRegion.map((g) => (
                <optgroup key={g.region} label={g.region}>
                  {g.items.sort((a, b) => currencyName(a.currency).localeCompare(currencyName(b.currency))).map((r) => (
                    <option key={r.currency} value={r.currency}>{currencyName(r.currency, r.currencyName)} ({r.currency})</option>
                  ))}
                </optgroup>
              ))}
              {unlisted.map((r) => <option key={r.currency} value={r.currency}>{r.currencyName ?? r.currency} ({r.currency})</option>)}
            </select>
            <p className="hint">{codes.length} currencies. Every amount on the receipt is in this one.</p>
          </div>

          <div className="step">
            <label htmlFor="amount" className="step-label"><span className="n">3</span>Amount each time</label>
            <div className="amount" data-invalid={!amountOk || undefined}>
              <span aria-hidden="true">{symbol(cur)}</span>
              <input id="amount" inputMode="decimal" autoComplete="off" value={amountText}
                aria-invalid={!amountOk} aria-describedby="amount-hint"
                onChange={(e) => setAmountText(e.target.value)}
                onBlur={() => amountOk && setAmountText(group(amount))} />
              <span className="cur-code" aria-hidden="true">{cur}</span>
            </div>
            <p id="amount-hint" className={"hint" + (amountOk ? "" : " error")}>{amountOk ? "How much you would put in on each buy." : "Enter an amount above zero."}</p>
          </div>

          <fieldset className="step">
            <legend><span className="n">4</span>How often</legend>
            <div className="repeat">
              <label className="repeat-row">
                <input type="radio" name="kind" checked={kind === "monthly"} onChange={() => setKind("monthly")} />
                <span>Once a month, on payday</span>
              </label>
              {kind === "monthly" && (
                <div className="repeat-sub">
                  <label htmlFor="payday">Payday</label>
                  <select id="payday" value={payday} onChange={(e) => setPayday(Number(e.target.value))}>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>The {ordinal(d)} of the month</option>)}
                    <option value={31}>The last day of the month</option>
                  </select>
                  <p className="hint">The day your pay usually arrives. In shorter months, a late payday falls on the last day.</p>
                </div>
              )}
              <label className="repeat-row">
                <input type="radio" name="kind" checked={kind === "twice"} onChange={() => setKind("twice")} />
                <span>Twice a month, on the 1st and 15th</span>
              </label>
              <label className="repeat-row">
                <input type="radio" name="kind" checked={kind === "weekly"} onChange={() => setKind("weekly")} />
                <span>Every week</span>
              </label>
              {kind === "weekly" && (
                <div className="repeat-sub">
                  <label htmlFor="weekday">Day of the week</label>
                  <select id="weekday" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                    {WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}
                  </select>
                </div>
              )}
            </div>
          </fieldset>

          <div className="step">
            <label htmlFor="start" className="step-label"><span className="n">5</span>Starting from</label>
            <select id="start" value={months.some((m) => m.value === startClamped) ? startClamped : months[0].value} onChange={(e) => setStart(e.target.value)}>
              {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            <p className="hint">Prices go back to {longDate(ref.first)}, about one year. That is the limit for this app&rsquo;s CoinMarketCap Basic plan key.</p>
          </div>
        </form>

        <section className="output" aria-live="polite" id="receipt" tabIndex={-1}>
          {loadError && <p className="notice">Could not load the saved prices for {coin} in {cur} ({loadError}).</p>}
          {!result && !loadError && <p className="notice">Loading prices for {coin} in {cur}.</p>}
          {result && <Receipt r={result.mine} verdict={result.verdict} series={result.series} preview={preview} />}
          {result && world && (
            <WorldCompare
              rows={world}
              coinName={result.series.coinName}
              schedule={schedule}
              selected={cur}
              preview={preview}
              onPick={(next) => {
                if (Number(amountText.replace(/[,\s]/g, "")) === startAmount(cur)) setAmountText(group(startAmount(next)));
                setCurrency(next);
              }}
            />
          )}
          {result && <Alternatives mine={result.mine} alts={result.alts} series={result.series} />}
          {result && <Evidence series={result.series} mine={result.mine} credits={data.mode === "cmc" ? data.credits : null} count={refs.length} />}
        </section>
      </div>
    </Shell>
  );
}

function rank(c: string) { const i = COIN_ORDER.indexOf(c); return i < 0 ? 99 : i; }

function monthStarts(first: string, last: string): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [{ value: first, label: monthYear(first) + " (from " + longDate(first) + ")" }];
  let y = Number(first.slice(0, 4)), m = Number(first.slice(5, 7));
  while (true) {
    m++; if (m === 13) { m = 1; y++; }
    const v = y + "-" + String(m).padStart(2, "0") + "-01";
    if (v > last) break;
    out.push({ value: v, label: monthYear(v) });
  }
  return out;
}

function alternativesFor(s: Schedule): Schedule[] {
  const list: Schedule[] = [
    { kind: "monthly", day: 1 }, { kind: "monthly", day: 15 }, { kind: "monthly", day: 25 }, { kind: "monthly", day: 31 },
    { kind: "twice" },
    ...WEEKDAYS.map((_, i) => ({ kind: "weekly" as const, weekday: i === 6 ? 0 : i + 1 })),
  ];
  const k = scheduleKey(s);
  return [s, ...list.filter((x) => scheduleKey(x) !== k)];
}

function Receipt({ r, verdict, series, preview }: { r: SimResult; verdict: Verdict; series: Series; preview: boolean }) {
  const cur = series.currency;
  const curName = currencyName(cur, series.currencyName);
  if (r.purchases.length === 0) {
    return <article className="receipt"><p className="notice">This schedule makes no buys between the start date and {longDate(r.valuedAt)}. Pick an earlier start.</p></article>;
  }
  const first = r.purchases[0];
  const last = r.purchases[r.purchases.length - 1];
  const diff = r.value - r.spent;
  const pct = r.spent > 0 ? (diff / r.spent) * 100 : 0;
  const no = series.coin + "-" + cur + "-" + scheduleKey(r.schedule).toUpperCase();
  const fell = series.days.find((d) => d.d === first.filled)!.o > r.lastClose;
  return (
    <article className="receipt" aria-label="Receipt">
      {preview && <p className="stamp" aria-hidden="true">Synthetic</p>}
      <header className="r-head">
        <div>
          <p className="r-brand">Gleen</p>
          <p className="r-sub">{series.coinName}, bought with {curName} ({cur})</p>
        </div>
        <p className="r-no">No. {no}</p>
      </header>

      <dl className="r-lines">
        <Line k="How often" v={howOften(r.schedule)} />
        <Line k="Each buy" v={money(r.amount, cur)} />
        <Line k="First buy" v={longDate(first.scheduled)} />
        <Line k="Last buy" v={longDate(last.scheduled)} />
      </dl>
      <hr className="r-rule" />
      <dl className="r-lines">
        <Line k="Number of buys" v={String(r.purchases.length)} />
        <Line k="Total you put in" v={money(r.spent, cur)} />
        <Line k={series.coinName + " you would hold"} v={units(r.units, series.coin)} />
        <Line k="Average price you paid" v={price(r.avgCost, cur) + " per " + series.coin} />
      </dl>
      <hr className="r-rule" />
      <dl className="r-lines r-total">
        <Line k={"Worth on " + longDate(r.valuedAt)} v={money(r.value, cur)} />
      </dl>
      <p className={"r-result " + (diff < 0 ? "is-down" : "is-up")}>
        {diff === 0 ? "Exactly what you put in." : <>{money(Math.abs(diff), cur)} {diff < 0 ? "less" : "more"} than you put in <span className="pct">({diff < 0 ? "down" : "up"} {Math.abs(pct).toFixed(1)}%)</span></>}
      </p>
      {diff < 0 && fell && (
        <p className="r-note">{series.coinName}&rsquo;s price in {cur} fell between your first buy and {longDate(r.valuedAt)}. The loss is the market&rsquo;s move, not an error in the sum.</p>
      )}
      <hr className="r-rule r-double" />
      <section className="verdict" aria-label="Does the day matter?">
        <p className="verdict-label">Does the day you buy matter?</p>
        <p className="verdict-text">{verdict.plain}</p>
        <details className="how">
          <summary>How this was checked</summary>
          <div className="how-body">
            <p>Gleen tried {verdict.kind === "short" ? "the" : "36"} other schedules you could have set up in advance: every day of the month from the 1st to the 28th, the last day, the 1st and 15th, and each day of the week. Each gets the same yearly budget as yours. It never compares against the cheapest day picked with hindsight.</p>
            <p>To avoid being fooled by luck, it picks the best alternative using only the earlier part of the history, then checks whether that schedule still did better in the later part. A difference only counts if it holds up there with a t-statistic of 2 or more.</p>
            {verdict.kind === "limited" && <p>This history is about one year, so each part is only about {verdict.early.months} months. The full check needs {MIN_HALF_MONTHS} months in each part. The result below is shown for the record and is never treated as a reliable edge.</p>}
            <p className="how-tech">{verdict.text}</p>
          </div>
        </details>
      </section>
      <hr className="r-rule" />
      <p className="r-foot">Each buy uses that day&rsquo;s opening price (00:00 UTC) from {series.source === "cmc" ? "CoinMarketCap" : "a synthetic series"}. The holding is valued at the latest daily close. Not financial advice.</p>
    </article>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="line"><dt>{k}</dt><dd>{v}</dd></div>;
}

function vsYours(diff: number): string {
  if (Math.abs(diff) < 0.05) return "About the same";
  return Math.abs(diff).toFixed(1) + "% " + (diff < 0 ? "lower" : "higher");
}


function WorldCompare({ rows, coinName, schedule, selected, preview, onPick }: {
  rows: WorldRow[];
  coinName: string;
  schedule: Schedule;
  selected: string;
  preview: boolean;
  onPick: (currency: string) => void;
}) {
  const naira = rows.find((r) => r.currency === "NGN");
  const best = rows[0];
  const worst = rows[rows.length - 1];
  const better = naira ? rows.filter((r) => r.currency !== "NGN" && r.pct - naira.pct >= 0.05).length : 0;
  const others = rows.filter((r) => r.currency !== "NGN").length;
  const ordered = naira ? [naira, ...rows.filter((r) => r.currency !== "NGN")] : rows;

  return (
    <section className="block" aria-labelledby="world-h">
      <h2 id="world-h">The same buy around the world</h2>
      <p className="block-note">
        Same {coinName}, same schedule ({howOften(schedule).toLowerCase()}), same start. Each row is that currency&rsquo;s own result, from CoinMarketCap prices in that currency. The percentage is what was left of the money put in, so it does not depend on the amount. Amounts are not converted into naira.
        {preview ? " These preview prices are synthetic." : ""}
      </p>
      {naira && best && worst && (
        <p className="world-lead">
          In naira, this buy is {resultPhrase(naira.pct).toLowerCase()}. Across {rows.length} currencies it runs from {resultPhrase(best.pct).toLowerCase()} in the {currencyName(best.currency, best.currencyName)} to {resultPhrase(worst.pct).toLowerCase()} in the {currencyName(worst.currency, worst.currencyName)}.
          {others > 0 && <> {better} of the other {others} currencies did better than naira.</>}
        </p>
      )}
      <table className="ledger world">
        <thead>
          <tr>
            <th scope="col">Currency</th>
            <th scope="col" className="num">Result</th>
            <th scope="col" className="num">Against naira</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((row) => {
            const isNaira = row.currency === "NGN";
            const isSelected = row.currency === selected;
            return (
              <tr key={row.currency} className={isNaira ? "is-mine" : isSelected ? "is-selected" : undefined}>
                <th scope="row">
                  <button type="button" className="world-pick" onClick={() => onPick(row.currency)}>
                    {currencyName(row.currency, row.currencyName)} <span className="code-inline">{row.currency}</span>
                  </button>
                  {isNaira && <span className="tag">Naira</span>}
                  {!isNaira && isSelected && <span className="tag">Receipt</span>}
                </th>
                <td className={"num " + (row.pct < 0 ? "is-down" : "is-up")} data-label="Result">{resultPhrase(row.pct)}</td>
                <td className="num" data-label="Against naira">{!naira ? "\u2014" : isNaira ? "\u2014" : vsNaira(row.pct, naira.pct)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="block-note">Best result first, after the naira row. Choose a currency to print its own receipt.</p>
    </section>
  );
}

function Alternatives({ mine, alts, series }: { mine: SimResult; alts: SimResult[]; series: Series }) {
  const cur = series.currency;
  return (
    <section className="block" aria-labelledby="alts-h">
      <h2 id="alts-h">Other schedules you could have chosen</h2>
      <p className="block-note">Each spends the same amount per year as yours, from the same start. A lower price per coin means more coin for the same money.</p>
      <table className="ledger">
        <thead>
          <tr>
            <th scope="col">How often</th>
            <th scope="col" className="num">Each buy</th>
            <th scope="col" className="num">Buys</th>
            <th scope="col" className="num">Put in</th>
            <th scope="col" className="num">{series.coin} held</th>
            <th scope="col" className="num">Worth now</th>
            <th scope="col" className="num">Price per coin vs yours</th>
          </tr>
        </thead>
        <tbody>
          {alts.map((a, i) => {
            const k = scheduleKey(a.schedule);
            const diff = mine.avgCost > 0 ? (a.avgCost / mine.avgCost - 1) * 100 : 0;
            return (
              <tr key={k} className={i === 0 ? "is-mine" : undefined}>
                <th scope="row">{howOften(a.schedule)}{i === 0 && <span className="tag">Yours</span>}</th>
                <td className="num" data-label="Each buy">{money(a.amount, cur)}</td>
                <td className="num" data-label="Buys">{a.purchases.length}</td>
                <td className="num" data-label="Put in">{money(a.spent, cur)}</td>
                <td className="num" data-label={series.coin + " held"}>{units(a.units, "")}</td>
                <td className="num" data-label="Worth now">{money(a.value, cur)}</td>
                <td className={"num vs" + (i === 0 ? "" : diff < -0.05 ? " is-lower" : diff > 0.05 ? " is-higher" : "")} data-label="Price per coin vs yours">{i === 0 ? "\u2014" : vsYours(diff)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="block-note">Small differences over one year are normal and are not a reason to change your payday. The answer on the receipt is the one that checks for luck.</p>
    </section>
  );
}

function Evidence({ series, mine, credits, count }: { series: Series; mine: SimResult; credits: number | null; count: number }) {
  const e = series.evidence;
  const qs = new URLSearchParams(e.params).toString();
  return (
    <section className="block evidence" id="evidence" aria-labelledby="ev-h">
      <h2 id="ev-h">Behind the numbers</h2>
      <p className="block-note">The exact CoinMarketCap API request this receipt was built from. You can skip this; it is here for judges and anyone who wants to check.</p>
      <details className="ev-details">
        <summary>Show the API request and response</summary>
        {series.source !== "cmc" ? (
          <p className="block-note">No request: this preview uses generated prices.</p>
        ) : (
          <div className="ev-body">
            <dl className="ev-grid">
              <div className="wide"><dt>Endpoint</dt><dd><code>GET {e.endpoint}</code></dd></div>
              <div><dt>Status</dt><dd>HTTP {e.httpStatus}</dd></div>
              <div><dt>Credits for this call</dt><dd>{e.creditCount ?? "not reported"}</dd></div>
              <div><dt>Daily candles</dt><dd>{e.rows}</dd></div>
              <div><dt>Fetched</dt><dd>{longDate(e.fetchedAt.slice(0, 10))}, {e.fetchedAt.slice(11, 16)} UTC</dd></div>
            </dl>
            <pre className="code">{"GET https://pro-api.coinmarketcap.com" + e.endpoint + "?" + qs + "\nX-CMC_PRO_API_KEY: [removed]"}</pre>
            <p className="block-note">First and last rows of the saved response, as returned. Each row is: open, high, low, close, volume, market cap, open time, time of the high, time of the low, close time.</p>
            <pre className="code">{"\"data\": [\n" + e.firstRows.map((r) => "  " + JSON.stringify(r)).join(",\n") + ",\n  \u2026\n  " + e.lastRows.map((r) => JSON.stringify(r)).join(",\n") + "\n]"}</pre>
            <p className="block-note">The snapshot holds {count} price series (5 coins in each currency), from GET /v1/fiat/map, GET /v1/cryptocurrency/map and GET /v5/cryptocurrency/ohlcv/historical{credits != null ? ", " + credits + " API credits in total" : ""}. It is saved with the app so the demo keeps working without a live key.</p>
            <LowHours mine={mine} series={series} />
          </div>
        )}
      </details>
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
    <div className="low">
      <h3>When each day&rsquo;s low price happened</h3>
      <p className="block-note">Hour of the day (UTC) of each day&rsquo;s lowest price, from the lowTime field, over {n} days. Shown for interest only: nobody can schedule a buy at the low, so it never enters the receipt.</p>
      <ol className="hours" aria-label="Days per UTC hour">
        {counts.map((c, h) => (
          <li key={h} title={String(h).padStart(2, "0") + ":00 UTC, " + c + " days"}>
            <span className="bar" style={{ height: (max ? (c / max) * 100 : 0) + "%" }} />
            <span className="h" aria-hidden="true">{h % 6 === 0 ? String(h).padStart(2, "0") + ":00" : ""}</span>
            <span className="sr-only">{String(h).padStart(2, "0")}:00 UTC: {c} days</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="layout">
      <div className="setup setup-empty">
        <p>Gleen shows what a regular crypto buy would have given you, in the currency you are paid in. It needs saved price history first.</p>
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
        </article>
      </section>
    </div>
  );
}

function uniq<T>(a: T[]): T[] { return [...new Set(a)]; }
export type { SeriesRef };
