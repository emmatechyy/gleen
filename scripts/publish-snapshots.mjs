// Copy saved CoinMarketCap snapshots into public/series so the page can load one series at a time.
import { readdir, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
const root = new URL("..", import.meta.url).pathname;
const src = join(root, "data/snapshots");
const dst = join(root, "public/series");
await rm(dst, { recursive: true, force: true });
await mkdir(dst, { recursive: true });
const files = (await readdir(src).catch(() => [])).filter((f) => f.endsWith(".json"));
const index = [];
for (const f of files) {
  const s = JSON.parse(await readFile(join(src, f), "utf8"));
  if (s.source !== "cmc" || !Array.isArray(s.days) || s.days.length === 0) continue;
  await writeFile(join(dst, f), JSON.stringify(s));
  index.push({ file: f, coin: s.coin, coinName: s.coinName, currency: s.currency, currencySign: s.currencySign, currencyName: s.currencyName, first: s.days[0].d, last: s.days.at(-1).d, rows: s.days.length });
}
await writeFile(join(dst, "index.json"), JSON.stringify(index));
console.log("published", index.length, "CoinMarketCap series");
