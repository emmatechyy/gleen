# Gleen

A receipt for the recurring crypto buy you are about to set, priced in the currency you are paid in.

Pick a coin, the currency you are paid in, an amount per buy and a schedule (monthly on payday, the 1st and 15th, or weekly) and a start date. Gleen prints what that schedule would have bought: number of buys, total spent, coin held, average cost, and what the holding is worth at the latest daily close, all in your currency. Below it, the same figures for every other schedule you could have set in advance, on the same yearly budget.

Under the receipt, the same coin, schedule and start are repeated in every saved currency and compared with Nigerian naira. The receipt itself starts in naira. Percentages are each currency's own result; amounts are not converted into naira.

The verdict is one sentence from a split-half check: the best alternative schedule is picked on the earlier half of the months, then tested on the later half. It only counts as a real gap if it is still cheaper there with t >= 2. Otherwise: keep the schedule that matches payday. Gleen never compares against the cheapest day of the month or any other price you could only pick in hindsight.

Not financial advice.

## Data

Prices come from the CoinMarketCap API:

| Endpoint | Used for |
| --- | --- |
| GET /v1/fiat/map | currency ids for convert_id (USD, NGN, ...) |
| GET /v1/cryptocurrency/map | coin ids |
| GET /v5/cryptocurrency/ohlcv/historical | 1d candles, one request per coin and currency |

Each 1d candle is 10 values: open, high, low, close, volume, market cap, openTime, highTime, lowTime, closeTime. Buys fill at the UTC daily **open** of the scheduled date (a price a scheduled buy could actually get). Holdings are valued at the latest **close**. lowTime is shown only as "when the daily low printed" and never used as a fill price. A missing candle rolls forward up to 3 days; a payday of 29-31 buys on the last day of shorter months.

**Status:** real snapshots are saved for BTC, ETH, SOL, BNB and XRP in 24 currencies (USD, NGN, EUR, GBP, KES, ZAR, INR, BRL, JPY, CAD, AUD, MXN, PHP, IDR, TRY, AED, CHF, CNY, SGD, GHS, EGP, PKR, ARS, KRW): 120 series of 365 daily candles, 9 Dec 2025 to 8 Dec 2026, 483 API credits across three fetch runs. The key is on the Basic plan, which serves about 12 months of v5 daily history, so the timing check on the page is labelled as limited.

To load real data:

    export CMC_PRO_API_KEY=...        # never commit this
    npm run fetch                      # saves data/snapshots, data/raw, data/evidence, data/manifest.json
    npm run build && npm start

Options: npm run fetch -- --coins BTC,ETH,SOL --currencies USD,NGN --start 2018-01-01. Currencies the API does not return are recorded in data/manifest.json under missing, and simply do not appear in the picker. The key is sent only as the X-CMC_PRO_API_KEY header; saved evidence holds the path and query parameters, and every file is checked for the key before it is written. Commit the snapshots so the deployed demo keeps working after hackathon access drops back to the Basic plan.

## Preview mode (layout only)

    GLEEN_PREVIEW=1 npm run dev

Uses a generated price series so the layout can be checked without a key. The page carries a banner, a SYNTHETIC stamp on the receipt and says no API request was made. It is ignored as soon as real snapshots exist, and it is not part of a normal build.

## Develop

    npm install
    npm test          # schedule simulator and verdict tests
    npm run typecheck

Built by Sniper for the CoinMarketCap API Hackathon, Round 2.
