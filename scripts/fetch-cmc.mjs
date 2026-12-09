#!/usr/bin/env node
// Fetch daily history from the CoinMarketCap API and save snapshots Gleen can ship.
//
//   CMC_PRO_API_KEY=... npm run fetch
//   CMC_PRO_API_KEY=... npm run fetch -- --coins BTC,ETH --currencies USD,NGN --start 2018-01-01
//
// The key is read from the environment and sent only in the X-CMC_PRO_API_KEY header.
// It is never printed and never written to disk. Saved evidence contains the URL path and
// query parameters only, and every saved file is checked for the key before it is written.

import { mkdir, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";

const KEY = process.env.CMC_PRO_API_KEY || process.env.CMC_API_KEY || process.env.COINMARKETCAP_API_KEY || "";
const BASE = "https://pro-api.coinmarketcap.com";
const root = new URL("..", import.meta.url).pathname;

function arg(name, def) {
  const i = process.argv.indexOf("--" + name);
  return i > -1 ? process.argv[i + 1] : def;
}
const COINS = arg("coins", "BTC,ETH,SOL,BNB,XRP").split(",");
const CURRENCIES = arg("currencies", "USD,NGN,EUR,GBP,KES,ZAR").split(",");
// Basic plan: v5 daily history reaches back about 12 months (time_start 2025-12-09 works from 2026-12-09; one day earlier is a 403, error 1006).
const START = arg("start", "2025-12-09");

if (!KEY) {
  console.error("No API key in CMC_PRO_API_KEY, CMC_API_KEY or COINMARKETCAP_API_KEY. Nothing fetched.");
  process.exit(2);
}

function safe(text) {
  if (KEY && text.includes(KEY)) throw new Error("refusing to write a file that contains the API key");
  return text;
}
async function save(rel, obj) {
  const p = join(root, rel);
  await mkdir(join(p, ".."), { recursive: true });
  await writeFile(p, safe(JSON.stringify(obj, null, 1)) + "\n");
}

const SKIP_EXISTING = process.argv.includes("--skip-existing");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let credits = 0;
const log = [];
async function call(path, params, attempt = 0) {
  // Basic plan: 50 requests a minute. Space calls out and wait out a 429 once.
  await sleep(1400);
  const qs = new URLSearchParams(params).toString();
  const t0 = Date.now();
  const res = await fetch(BASE + path + "?" + qs, { headers: { "X-CMC_PRO_API_KEY": KEY, Accept: "application/json" } });
  const body = await res.json().catch(() => ({}));
  const status = body.status ?? {};
  credits += status.credit_count ?? 0;
  const entry = {
    method: "GET", endpoint: path, params, httpStatus: res.status, fetchedAt: new Date().toISOString(),
    creditCount: status.credit_count ?? null, elapsedMs: status.elapsed ?? Date.now() - t0,
    errorCode: status.error_code ?? null, errorMessage: status.error_message ?? null,
  };
  if (res.status === 429 && attempt < 2) {
    console.log("429 rate limit, waiting 65 s");
    await sleep(65000);
    return call(path, params, attempt + 1);
  }
  log.push(entry);
  console.log(res.status, path, qs, "credits=" + (status.credit_count ?? "?"), status.error_message ? "error=" + status.error_message : "");
  return { res, body, entry };
}

const fiat = await call("/v1/fiat/map", { include_metals: "false" });
await save("data/evidence/fiat-map.json", { request: fiat.entry, response: fiat.body });
const fiatBySym = new Map((fiat.body.data ?? []).map((f) => [f.symbol, f]));

const map = await call("/v1/cryptocurrency/map", { symbol: COINS.join(","), listing_status: "active" });
await save("data/evidence/cryptocurrency-map.json", { request: map.entry, response: map.body });
const coinBySym = new Map();
for (const c of map.body.data ?? []) {
  const prev = coinBySym.get(c.symbol);
  if (!prev || (c.rank ?? 1e9) < (prev.rank ?? 1e9)) coinBySym.set(c.symbol, c);
}

const manifest = { fetchedAt: new Date().toISOString(), start: START, series: [], missing: [] };
for (const sym of COINS) {
  const coin = coinBySym.get(sym);
  if (!coin) { manifest.missing.push({ coin: sym, reason: "not in /v1/cryptocurrency/map" }); continue; }
  for (const cur of CURRENCIES) {
    const f = fiatBySym.get(cur);
    if (!f) { manifest.missing.push({ coin: sym, currency: cur, reason: "not in /v1/fiat/map" }); continue; }
    if (SKIP_EXISTING) {
      const have = await readFile(join(root, "data/snapshots/" + sym + "-" + cur + ".json"), "utf8").catch(() => null);
      if (have) continue;
    }
    const params = { id: String(coin.id), interval: "1d", time_start: START, count: "400", convert_id: String(f.id) };
    const r = await call("/v5/cryptocurrency/ohlcv/historical", params);
    const rows = Array.isArray(r.body.data) ? r.body.data : [];
    await save("data/raw/" + sym + "-" + cur + ".json", { request: r.entry, response: r.body });
    if (!r.res.ok || rows.length === 0) {
      manifest.missing.push({ coin: sym, currency: cur, reason: "HTTP " + r.res.status + ", " + rows.length + " rows" + (r.entry.errorMessage ? ", " + r.entry.errorMessage : "") });
      continue;
    }
    const days = rows
      .filter((x) => Array.isArray(x) && x[0] != null && x[3] != null && x[6])
      .map((x) => ({ d: String(x[6]).slice(0, 10), o: x[0], c: x[3], ht: x[7] ?? null, lt: x[8] ?? null }));
    const series = {
      coin: sym, coinName: coin.name, coinId: coin.id, currency: cur, currencyId: f.id, currencySign: f.sign ?? "", currencyName: f.name ?? cur,
      source: "cmc", days,
      evidence: { ...r.entry, rows: rows.length, firstRows: rows.slice(0, 2), lastRows: rows.slice(-1) },
    };
    await save("data/snapshots/" + sym + "-" + cur + ".json", series);
    manifest.series.push({ coin: sym, currency: cur, rows: rows.length, first: days[0]?.d, last: days.at(-1)?.d, credits: r.entry.creditCount });
  }
}
// Merge with earlier runs so a partial fetch (e.g. new currencies only) keeps the earlier series.
const prev = JSON.parse(await readFile(join(root, "data/manifest.json"), "utf8").catch(() => "null"));
const key = (x) => x.coin + "-" + (x.currency ?? "");
const fetched = new Set([...manifest.series, ...manifest.missing].map(key));
const runs = prev ? (prev.runs ?? [{ fetchedAt: prev.fetchedAt, start: prev.start, credits: prev.totalCredits, calls: prev.calls }]) : [];
runs.push({ fetchedAt: manifest.fetchedAt, start: START, credits, calls: log });
const merged = {
  fetchedAt: manifest.fetchedAt, start: START,
  series: [...(prev?.series ?? []).filter((x) => !fetched.has(key(x))), ...manifest.series],
  missing: [...(prev?.missing ?? []).filter((x) => !fetched.has(key(x))), ...manifest.missing],
  totalCredits: runs.reduce((a, r) => a + (r.credits ?? 0), 0),
  runs,
};
await save("data/manifest.json", merged);
console.log("saved", manifest.series.length, "series;", manifest.missing.length, "missing; credits used", credits);
