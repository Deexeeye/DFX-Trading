import { createServerFn } from "@tanstack/react-start";
import type {
  CandleBar,
  DataProviderId,
  Timeframe,
  WatchlistQuote,
} from "@/components/dfx/backtest-live/types";
import { resolveSymbolMeta } from "@/components/dfx/backtest-live/types";

export interface HistoricalFetchRequest {
  symbol: string;
  timeframe: Timeframe;
  startDate?: string; // YYYY-MM-DD (or ISO)
  endDate?: string;   // YYYY-MM-DD (or ISO)
  limit?: number;
  provider?: DataProviderId;
  apiKeys?: {
    twelveDataKey?: string | undefined;
    polygonKey?: string | undefined;
    alphaVantageKey?: string | undefined;
    eodhdKey?: string | undefined;
  };
}

export interface HistoricalFetchResponse {
  ok: boolean;
  candles: CandleBar[];
  providerUsed: string;
  earliestAvailableDate: string | null;
  requiresConfiguration?: boolean;
  supportedProviders?: string[];
  message?: string;
}

const BINANCE_INTERVAL_MAP: Partial<Record<Timeframe, string>> = {
  "1m": "1m",
  "3m": "3m",
  "5m": "5m",
  "15m": "15m",
  "30m": "30m",
  "1h": "1h",
  "2h": "2h",
  "4h": "4h",
  D: "1d",
  W: "1w",
  M: "1M",
};

const TWELVE_DATA_INTERVAL_MAP: Partial<Record<Timeframe, string>> = {
  "1m": "1min",
  "5m": "5min",
  "15m": "15min",
  "30m": "30min",
  "45m": "45min",
  "1h": "1h",
  "2h": "2h",
  "4h": "4h",
  D: "1day",
  W: "1week",
  M: "1month",
};

const POLYGON_SPAN_MAP: Record<Timeframe, { multiplier: number; timespan: string }> = {
  "45s": { multiplier: 45, timespan: "second" },
  "1m": { multiplier: 1, timespan: "minute" },
  "3m": { multiplier: 3, timespan: "minute" },
  "5m": { multiplier: 5, timespan: "minute" },
  "15m": { multiplier: 15, timespan: "minute" },
  "30m": { multiplier: 30, timespan: "minute" },
  "45m": { multiplier: 45, timespan: "minute" },
  "1h": { multiplier: 1, timespan: "hour" },
  "2h": { multiplier: 2, timespan: "hour" },
  "3h": { multiplier: 3, timespan: "hour" },
  "4h": { multiplier: 4, timespan: "hour" },
  D: { multiplier: 1, timespan: "day" },
  W: { multiplier: 1, timespan: "week" },
  M: { multiplier: 1, timespan: "month" },
};

function resampleServerBars(bars: CandleBar[], targetStepSeconds: number): CandleBar[] {
  const buckets = new Map<number, CandleBar>();
  for (const bar of bars) {
    const bt = Math.floor(bar.time / targetStepSeconds) * targetStepSeconds;
    const prev = buckets.get(bt);
    if (!prev) {
      buckets.set(bt, { ...bar, time: bt });
    } else {
      prev.high = Math.max(prev.high, bar.high);
      prev.low = Math.min(prev.low, bar.low);
      prev.close = bar.close;
      if (bar.volume !== undefined) prev.volume = (prev.volume ?? 0) + bar.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

async function fetchFromBinance(
  pair: string,
  timeframe: Timeframe,
  startMs: number,
  endMs: number,
  limit: number,
): Promise<HistoricalFetchResponse> {
  // Handle 45s using native Binance 1s klines, and 45m / 3h via clean 15m / 1h aggregation
  let fetchInterval = BINANCE_INTERVAL_MAP[timeframe];
  let resampleSec = 0;

  if (timeframe === "45s") {
    fetchInterval = "1s";
    resampleSec = 45;
  } else if (timeframe === "45m") {
    fetchInterval = "15m";
    resampleSec = 2700;
  } else if (timeframe === "3h") {
    fetchInterval = "1h";
    resampleSec = 10800;
  }

  if (!fetchInterval) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Binance Public API",
      earliestAvailableDate: "2017-08-17",
      message: `Unsupported Binance interval ${timeframe}`,
    };
  }

  const rawLimit = resampleSec === 45 ? Math.min(1000, limit * 45) : Math.min(1000, resampleSec ? limit * 3 : limit);
  const url = new URL("https://data-api.binance.vision/api/v3/klines");
  url.searchParams.set("symbol", pair);
  url.searchParams.set("interval", fetchInterval);
  url.searchParams.set("limit", String(Math.max(100, Math.min(1000, rawLimit))));
  if (Number.isFinite(startMs) && startMs > 0) url.searchParams.set("startTime", String(startMs));
  if (Number.isFinite(endMs) && endMs > 0) url.searchParams.set("endTime", String(endMs));

  const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => resp.statusText);
    return {
      ok: false,
      candles: [],
      providerUsed: "Binance Public API",
      earliestAvailableDate: "2017-08-17",
      message: `Binance error (${resp.status}): ${errText.slice(0, 140)}`,
    };
  }

  const raw = (await resp.json()) as any[];
  let candles: CandleBar[] = raw.map((row) => ({
    time: Math.floor(Number(row[0]) / 1000),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
  }));

  if (resampleSec > 0) {
    candles = resampleServerBars(candles, resampleSec);
  }

  return {
    ok: true,
    candles: candles.slice(-limit),
    providerUsed: resampleSec ? `Binance Public API (aggregated to ${timeframe})` : "Binance Public API",
    earliestAvailableDate: "2017-08-17",
  };
}

async function fetchFromTwelveData(
  tdSymbol: string,
  timeframe: Timeframe,
  startDate: string,
  endDate: string,
  limit: number,
  apiKey: string,
): Promise<HistoricalFetchResponse> {
  // Twelve Data supports 1min, 5min, 15min, 30min, 45min, 1h, 2h, 4h, 1day, 1week, 1month
  let tdInterval = TWELVE_DATA_INTERVAL_MAP[timeframe];
  let resampleSec = 0;

  if (timeframe === "45s") {
    return {
      ok: false,
      candles: [],
      providerUsed: "Twelve Data",
      earliestAvailableDate: null,
      requiresConfiguration: true,
      message: "45s sub-minute resolution requires Polygon.io (Massive) or imported second/tick CSV data; Twelve Data supports 1m and higher.",
    };
  }
  if (timeframe === "3m") {
    tdInterval = "1min";
    resampleSec = 180;
  } else if (timeframe === "3h") {
    tdInterval = "1h";
    resampleSec = 10800;
  }

  const url = new URL("https://api.twelvedata.com/time_series");
  url.searchParams.set("symbol", tdSymbol);
  url.searchParams.set("interval", tdInterval || "1day");
  url.searchParams.set("outputsize", String(Math.min(5000, resampleSec ? limit * 3 : limit)));
  url.searchParams.set("order", "ASC");
  url.searchParams.set("timezone", "UTC");
  if (startDate) url.searchParams.set("start_date", startDate);
  if (endDate) url.searchParams.set("end_date", endDate);
  url.searchParams.set("apikey", apiKey);

  const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const payload = (await resp.json()) as any;
  if (!resp.ok || payload.status === "error" || !Array.isArray(payload.values)) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Twelve Data",
      earliestAvailableDate: null,
      message: payload?.message || `Twelve Data HTTP ${resp.status}`,
    };
  }

  let candles: CandleBar[] = payload.values
    .map((v: any) => {
      const dtStr = String(v.datetime);
      const iso = dtStr.includes(" ") ? dtStr.replace(" ", "T") + "Z" : dtStr + "T00:00:00Z";
      const t = Math.floor(Date.parse(iso) / 1000);
      return {
        time: t,
        open: Number(v.open),
        high: Number(v.high),
        low: Number(v.low),
        close: Number(v.close),
        ...(v.volume !== undefined ? { volume: Number(v.volume) } : {}),
      };
    })
    .filter((b: CandleBar) => Number.isFinite(b.time) && Number.isFinite(b.close))
    .sort((a: CandleBar, b: CandleBar) => a.time - b.time);

  if (resampleSec > 0) candles = resampleServerBars(candles, resampleSec);

  return {
    ok: true,
    candles,
    providerUsed: "Twelve Data",
    earliestAvailableDate: candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null,
  };
}

async function fetchFromPolygon(
  ticker: string,
  timeframe: Timeframe,
  startDate: string,
  endDate: string,
  limit: number,
  apiKey: string,
): Promise<HistoricalFetchResponse> {
  const span = POLYGON_SPAN_MAP[timeframe];
  const from = startDate || "2000-01-01";
  const to = endDate || new Date().toISOString().slice(0, 10);

  const url = new URL(
    `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(ticker)}/range/${span.multiplier}/${span.timespan}/${from}/${to}`,
  );
  url.searchParams.set("adjusted", "true");
  url.searchParams.set("sort", "asc");
  url.searchParams.set("limit", String(Math.min(50000, limit)));
  url.searchParams.set("apiKey", apiKey);

  const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const payload = (await resp.json()) as any;
  if (!resp.ok || !Array.isArray(payload.results)) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Polygon.io",
      earliestAvailableDate: null,
      message: payload?.error || payload?.message || `Polygon HTTP ${resp.status}`,
    };
  }

  const candles: CandleBar[] = payload.results.map((r: any) => ({
    time: Math.floor(Number(r.t) / 1000),
    open: Number(r.o),
    high: Number(r.h),
    low: Number(r.l),
    close: Number(r.c),
    ...(r.v !== undefined ? { volume: Number(r.v) } : {}),
  }));

  return {
    ok: true,
    candles,
    providerUsed: "Polygon.io",
    earliestAvailableDate: candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null,
  };
}

async function fetchFromAlphaVantage(
  fromSym: string,
  toSym: string,
  timeframe: Timeframe,
  apiKey: string,
): Promise<HistoricalFetchResponse> {
  const isDailyOrHigher = timeframe === "D" || timeframe === "W" || timeframe === "M";
  const func =
    timeframe === "W"
      ? "FX_WEEKLY"
      : timeframe === "M"
        ? "FX_MONTHLY"
        : isDailyOrHigher
          ? "FX_DAILY"
          : "FX_INTRADAY";

  const avIntervalMap: Partial<Record<Timeframe, string>> = {
    "1m": "1min",
    "5m": "5min",
    "15m": "15min",
    "30m": "30min",
    "1h": "60min",
  };

  if (!isDailyOrHigher && !avIntervalMap[timeframe]) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Alpha Vantage",
      earliestAvailableDate: null,
      message: `Alpha Vantage FX does not natively serve ${timeframe} interval.`,
    };
  }

  const url = new URL("https://www.alphavantage.co/query");
  url.searchParams.set("function", func);
  url.searchParams.set("from_symbol", fromSym);
  url.searchParams.set("to_symbol", toSym);
  url.searchParams.set("outputsize", "full");
  if (!isDailyOrHigher) url.searchParams.set("interval", avIntervalMap[timeframe]!);
  url.searchParams.set("apikey", apiKey);

  const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const payload = (await resp.json()) as any;
  const seriesKey = Object.keys(payload).find((k) => k.startsWith("Time Series"));
  if (!seriesKey) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Alpha Vantage",
      earliestAvailableDate: null,
      message: payload?.Note || payload?.["Error Message"] || "No Alpha Vantage time series returned.",
    };
  }

  const series = payload[seriesKey] as Record<string, any>;
  const candles: CandleBar[] = Object.entries(series)
    .map(([dt, bar]) => {
      const iso = dt.includes(" ") ? dt.replace(" ", "T") + "Z" : dt + "T00:00:00Z";
      return {
        time: Math.floor(Date.parse(iso) / 1000),
        open: Number(bar["1. open"]),
        high: Number(bar["2. high"]),
        low: Number(bar["3. low"]),
        close: Number(bar["4. close"]),
      };
    })
    .sort((a, b) => a.time - b.time);

  return {
    ok: true,
    candles,
    providerUsed: "Alpha Vantage",
    earliestAvailableDate: candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null,
  };
}

export const fetchHistoricalCandles = createServerFn({ method: "POST" })
  .validator((req: HistoricalFetchRequest) => req)
  .handler(async ({ data }): Promise<HistoricalFetchResponse> => {
    const meta = resolveSymbolMeta(data.symbol);
    const timeframe = data.timeframe;
    const limit = Math.max(100, Math.min(5000, data.limit ?? 1500));
    const startDate = data.startDate ?? "2000-01-01";
    const endDate = data.endDate ?? new Date().toISOString().slice(0, 10);

    const startMs = Date.parse(`${startDate}T00:00:00Z`);
    const endMs = Date.parse(`${endDate}T23:59:59Z`);

    const env = typeof process !== "undefined" ? process.env : {};
    const twelveKey = data.apiKeys?.twelveDataKey || env["TWELVE_DATA_API_KEY"];
    const polygonKey = data.apiKeys?.polygonKey || env["POLYGON_API_KEY"];
    const avKey = data.apiKeys?.alphaVantageKey || env["ALPHA_VANTAGE_API_KEY"];
    const eodKey = data.apiKeys?.eodhdKey || env["EODHD_API_KEY"];

    const preferred = data.provider ?? "auto";

    // 1. Polygon.io (supports 45s native + 1m..M when key is provided)
    if ((preferred === "polygon" || (preferred === "auto" && timeframe === "45s")) && polygonKey && meta.providers?.polygon) {
      return fetchFromPolygon(meta.providers.polygon, timeframe, startDate, endDate, limit, polygonKey);
    }

    // 2. Twelve Data (supports Forex/Metals/Indices/Crypto across 1m..M)
    if ((preferred === "twelvedata" || preferred === "auto") && twelveKey && meta.providers?.twelveData) {
      return fetchFromTwelveData(meta.providers.twelveData, timeframe, startDate, endDate, limit, twelveKey);
    }

    // 3. Polygon fallback if configured
    if ((preferred === "polygon" || preferred === "auto") && polygonKey && meta.providers?.polygon) {
      return fetchFromPolygon(meta.providers.polygon, timeframe, startDate, endDate, limit, polygonKey);
    }

    // 4. Alpha Vantage FX fallback if configured
    if ((preferred === "alphavantage" || preferred === "auto") && avKey && meta.providers?.alphaVantage) {
      return fetchFromAlphaVantage(meta.providers.alphaVantage.from, meta.providers.alphaVantage.to, timeframe, avKey);
    }

    // 5. EODHD if configured (Daily/Weekly/Monthly since 2000+)
    if ((preferred === "eodhd" || preferred === "auto") && eodKey && meta.providers?.eodhd && (timeframe === "D" || timeframe === "W" || timeframe === "M")) {
      const pMap = { D: "d", W: "w", M: "m" } as const;
      const url = new URL(`https://eodhd.com/api/eod/${encodeURIComponent(meta.providers.eodhd)}`);
      url.searchParams.set("from", startDate);
      url.searchParams.set("to", endDate);
      url.searchParams.set("period", pMap[timeframe]);
      url.searchParams.set("fmt", "json");
      url.searchParams.set("api_token", eodKey);
      const r = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) });
      if (r.ok) {
        const arr = (await r.json()) as any[];
        const candles: CandleBar[] = arr.map((x) => ({
          time: Math.floor(Date.parse(`${x.date}T00:00:00Z`) / 1000),
          open: Number(x.open),
          high: Number(x.high),
          low: Number(x.low),
          close: Number(x.close),
          ...(x.volume !== undefined ? { volume: Number(x.volume) } : {}),
        }));
        return {
          ok: true,
          candles,
          providerUsed: "EODHD",
          earliestAvailableDate: candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null,
        };
      }
    }

    // 6. Built-in Official Public API: Binance Public Market Data (for BTCUSD / supported Crypto)
    if ((preferred === "binance" || preferred === "auto") && meta.providers?.binance) {
      return fetchFromBinance(meta.providers.binance, timeframe, startMs, endMs, limit);
    }

    // No active licensed provider configured for this asset class:
    // Explicitly report missing API key configuration instead of generating fake prices!
    return {
      ok: false,
      candles: [],
      providerUsed: "Not Connected",
      earliestAvailableDate: meta.earliestNote,
      requiresConfiguration: true,
      supportedProviders: ["Twelve Data (TWELVE_DATA_API_KEY)", "Polygon.io (POLYGON_API_KEY)", "Alpha Vantage (ALPHA_VANTAGE_API_KEY)", "EODHD (EODHD_API_KEY)", "Local Historical CSV/JSON Upload"],
      message: `Real historical OHLCV for ${meta.symbol} (${timeframe}) requires a connected market data provider key (Twelve Data, Polygon.io, Alpha Vantage, or EODHD) or an uploaded historical CSV/JSON file. You can switch to BTCUSD immediately for unauthenticated public Binance spot candles, configure a provider key in Feed Settings, or import your CSV back to 2000-01-01.`,
    };
  });

export const fetchWatchlistQuotes = createServerFn({ method: "POST" })
  .validator(
    (req: { symbols: string[]; apiKeys?: { twelveDataKey?: string | undefined; polygonKey?: string | undefined } }) => req,
  )
  .handler(async ({ data }): Promise<WatchlistQuote[]> => {
    const env = typeof process !== "undefined" ? process.env : {};
    const twelveKey = data.apiKeys?.twelveDataKey || env["TWELVE_DATA_API_KEY"];
    const results: WatchlistQuote[] = [];

    // Fetch public Binance 24h ticker for supported crypto pairs
    const binanceSymbols = data.symbols
      .map((s) => ({ s, m: resolveSymbolMeta(s) }))
      .filter((x) => Boolean(x.m.providers?.binance));

    const binanceMap = new Map<string, WatchlistQuote>();
    await Promise.all(
      binanceSymbols.map(async ({ s, m }) => {
        try {
          const r = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(m.providers!.binance!)}`, {
            signal: AbortSignal.timeout(5000),
          });
          if (r.ok) {
            const q = (await r.json()) as any;
            binanceMap.set(s, {
              symbol: s,
              last: Number(q.lastPrice),
              change: Number(q.priceChange),
              changePct: Number(q.priceChangePercent),
              source: "Binance Public",
              updatedAt: new Date().toISOString(),
            });
          }
        } catch {
          // ignore network timeout per symbol
        }
      }),
    );

    // Batch fetch Twelve Data quotes if API key configured
    const tdMap = new Map<string, WatchlistQuote>();
    if (twelveKey) {
      const tdSyms = data.symbols
        .filter((s) => !binanceMap.has(s))
        .map((s) => ({ s, td: resolveSymbolMeta(s).providers?.twelveData }))
        .filter((x): x is { s: string; td: string } => Boolean(x.td));

      if (tdSyms.length > 0) {
        try {
          const url = new URL("https://api.twelvedata.com/quote");
          url.searchParams.set("symbol", tdSyms.map((x) => x.td).join(","));
          url.searchParams.set("apikey", twelveKey);
          const r = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
          if (r.ok) {
            const raw = (await r.json()) as any;
            for (const { s, td } of tdSyms) {
              const item = tdSyms.length === 1 ? raw : raw[td];
              if (item && item.close) {
                tdMap.set(s, {
                  symbol: s,
                  last: Number(item.close),
                  change: Number(item.change ?? 0),
                  changePct: Number(item.percent_change ?? 0),
                  source: "Twelve Data",
                  updatedAt: new Date().toISOString(),
                });
              }
            }
          }
        } catch {
          // ignore per-quote error
        }
      }
    }

    for (const sym of data.symbols) {
      if (binanceMap.has(sym)) {
        results.push(binanceMap.get(sym)!);
      } else if (tdMap.has(sym)) {
        results.push(tdMap.get(sym)!);
      } else {
        results.push({
          symbol: sym,
          last: null,
          change: null,
          changePct: null,
          source: "Awaiting Feed / CSV",
        });
      }
    }

    return results;
  });
