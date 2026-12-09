import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PREVIEW_COINS, PREVIEW_CUR, type DataMode, type SeriesRef } from "./refs";

export type { DataMode, SeriesRef };

export function loadDataMode(): DataMode {
  const dir = join(process.cwd(), "public/series");
  const idx = join(dir, "index.json");
  if (existsSync(idx)) {
    const refs = JSON.parse(readFileSync(idx, "utf8")) as SeriesRef[];
    if (refs.length > 0) {
      let fetchedAt: string | null = null, credits: number | null = null;
      const man = join(process.cwd(), "data/manifest.json");
      if (existsSync(man)) {
        const m = JSON.parse(readFileSync(man, "utf8"));
        fetchedAt = m.fetchedAt ?? null; credits = m.totalCredits ?? null;
      }
      return { mode: "cmc", refs, fetchedAt, credits };
    }
  }
  if (process.env.GLEEN_PREVIEW === "1") {
    const refs: SeriesRef[] = [];
    for (const [coin, coinName] of PREVIEW_COINS) for (const [currency, currencySign] of PREVIEW_CUR)
      refs.push({ file: "", coin, coinName, currency, currencySign, first: "2018-01-01", last: "2026-12-08", rows: 0 });
    return { mode: "preview", refs };
  }
  return { mode: "empty" };
}

