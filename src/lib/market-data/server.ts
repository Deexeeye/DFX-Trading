import { createServerFn } from "@tanstack/react-start";
import type { CandleBar, DataProviderId, WatchlistQuote } from "@/components/dfx/backtest-live/types";
import {
  getSuperchartSymbolInfo,
  type DiscoveredOandaInstrument,
  type SuperchartTimeframe,
} from "@/components/dfx/superchart/types";
import {
  aggregateCandlesToTimeframe,
  BINANCE_NATIVE_INTERVALS,
  normalizeTimeframeId,
  selectOptimalSourceInterval,
} from "@/lib/superchart/timeframes";
import {
  fetchBiQuoteDetailedQuotes,
  fetchBiQuoteHistoricalCandles,
  fetchBiQuoteWatchlistQuotes,
  type BiQuoteTickSnapshot,
} from "./biquote.server";
import {
  discoverOandaInstruments,
  fetchOandaDetailedPricing,
  fetchOandaHistoricalCandles,
  fetchOandaPricingSnapshot,
  getOandaAccountStatus,
  getOandaCredentials,
  resolveOandaInstrumentName,
  type OandaHealthStatus,
  type OandaPricingQuoteDetail,
} from "./oanda.server";

export interface SuperchartCandleRequest {
  symbol: string;
  timeframe: string; // Supports all 17 SuperchartTimeframe + 14 BacktestLive timeframes
  startDate?: string;
  endDate?: string;
  limit?: number;
  provider?: DataProviderId;
  apiKeys?: {
    twelveDataKey?: string | undefined;
    polygonKey?: string | undefined;
    alphaVantageKey?: string | undefined;
    eodhdKey?: string | undefined;
  };
}

export interface SuperchartCandleResponse {
  ok: boolean;
  candles: CandleBar[];
  providerUsed: string;
  earliestAvailableDate: string | null;
  requiresConfiguration?: boolean;
  supportedProviders?: string[];
  message?: string;
}

export interface MarketNewsArticle {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: string;
  sentiment?: string;
}

function normalizeTf(tf: string): SuperchartTimeframe {
  return normalizeTimeframeId(tf) as SuperchartTimeframe;
}

const POLYGON_SPANS: Record<string, { multiplier: number; timespan: string }> = {
  "1s": { multiplier: 1, timespan: "second" },
  "5s": { multiplier: 5, timespan: "second" },
  "15s": { multiplier: 15, timespan: "second" },
  "30s": { multiplier: 30, timespan: "second" },
  "1m": { multiplier: 1, timespan: "minute" },
  "2m": { multiplier: 2, timespan: "minute" },
  "3m": { multiplier: 3, timespan: "minute" },
  "5m": { multiplier: 5, timespan: "minute" },
  "10m": { multiplier: 10, timespan: "minute" },
  "15m": { multiplier: 15, timespan: "minute" },
  "30m": { multiplier: 30, timespan: "minute" },
  "45m": { multiplier: 45, timespan: "minute" },
  "1h": { multiplier: 1, timespan: "hour" },
  "2h": { multiplier: 2, timespan: "hour" },
  "3h": { multiplier: 3, timespan: "hour" },
  "4h": { multiplier: 4, timespan: "hour" },
  "6h": { multiplier: 6, timespan: "hour" },
  "8h": { multiplier: 8, timespan: "hour" },
  "12h": { multiplier: 12, timespan: "hour" },
  "1D": { multiplier: 1, timespan: "day" },
  "1W": { multiplier: 1, timespan: "week" },
  "1M": { multiplier: 1, timespan: "month" },
};

const TWELVE_DATA_SPANS: Record<string, string> = {
  "1m": "1min",
  "5m": "5min",
  "15m": "15min",
  "30m": "30min",
  "45m": "45min",
  "1h": "1h",
  "2h": "2h",
  "4h": "4h",
  "1D": "1day",
  "1W": "1week",
  "1M": "1month",
};

async function fetchBinance(
  pair: string,
  tf: SuperchartTimeframe,
  startMs: number | undefined,
  endMs: number | undefined,
  limit: number,
): Promise<SuperchartCandleResponse> {
  const resolved = selectOptimalSourceInterval(tf, BINANCE_NATIVE_INTERVALS);
  if (!resolved.supported) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Binance Public API",
      earliestAvailableDate: "2017-08-17",
      message: resolved.reason,
    };
  }

  const native = resolved.source.apiValue;
  const rawLimitTarget = resolved.aggregated
    ? resolved.source.seconds < 60
      ? Math.min(3000, limit * Math.max(2, resolved.multiplier))
      : Math.min(5000, limit * Math.max(2, resolved.multiplier))
    : Math.min(5000, limit);
  const maxPages = Math.max(1, Math.min(5, Math.ceil(rawLimitTarget / 1000)));
  const nowMs = Date.now();
  const effectiveStartMs = startMs !== undefined && Number.isFinite(startMs) && startMs > 0 ? startMs : undefined;
  let cursorEndMs =
    endMs !== undefined && Number.isFinite(endMs) && endMs > 0 ? Math.min(nowMs, endMs) : undefined;

  const collected = new Map<number, CandleBar>();
  let lastErrorStatus = 0;
  let lastErrorText = "";

  for (let page = 0; page < maxPages; page++) {
    const remaining = rawLimitTarget - collected.size;
    if (remaining <= 0) break;
    const batchLimit = Math.max(100, Math.min(1000, remaining));

    const url = new URL("https://data-api.binance.vision/api/v3/klines");
    url.searchParams.set("symbol", pair);
    url.searchParams.set("interval", native);
    url.searchParams.set("limit", String(batchLimit));
    // Paginate backwards via endTime so we always serve the latest bars in range (never 2017 genesis)
    if (cursorEndMs !== undefined) {
      url.searchParams.set("endTime", String(Math.floor(cursorEndMs)));
    }

    const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) });
    if (!resp.ok) {
      lastErrorStatus = resp.status;
      lastErrorText = await resp.text().catch(() => resp.statusText);
      break;
    }

    const raw = (await resp.json()) as any[];
    if (!Array.isArray(raw) || raw.length === 0) break;

    let oldestMs = Number.POSITIVE_INFINITY;
    let added = 0;
    for (const row of raw) {
      const openMs = Number(row[0]);
      const tSec = Math.floor(openMs / 1000);
      if (!Number.isFinite(openMs) || !Number.isFinite(tSec)) continue;
      if (openMs < oldestMs) oldestMs = openMs;
      if (effectiveStartMs !== undefined && openMs < effectiveStartMs) continue;
      if (!collected.has(tSec)) added++;
      collected.set(tSec, {
        time: tSec,
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: Number(row[5]),
      });
    }

    if (added === 0 || !Number.isFinite(oldestMs)) break;
    if (effectiveStartMs !== undefined && oldestMs <= effectiveStartMs) break;
    if (raw.length < batchLimit) break;
    cursorEndMs = oldestMs - 1;
  }

  if (collected.size === 0 && lastErrorStatus > 0) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Binance Public API",
      earliestAvailableDate: "2017-08-17",
      message: `Binance error (${lastErrorStatus}): ${lastErrorText.slice(0, 140)}`,
    };
  }

  let candles = Array.from(collected.values()).sort((a, b) => a.time - b.time);
  if (resolved.aggregated) {
    candles = aggregateCandlesToTimeframe(candles, tf, "utc");
  }

  return {
    ok: true,
    candles: candles.slice(-limit),
    providerUsed: resolved.aggregated ? `Binance Public API (${native} → ${tf})` : "Binance Public API",
    earliestAvailableDate: candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : "2017-08-17",
  };
}

async function fetchTwelveData(
  tdSymbol: string,
  tf: SuperchartTimeframe,
  startDate: string | undefined,
  endDate: string | undefined,
  limit: number,
  apiKey: string,
): Promise<SuperchartCandleResponse> {
  if (tf === "1s" || tf === "5s" || tf === "15s" || tf === "30s" || (tf as string) === "45s") {
    return {
      ok: false,
      candles: [],
      providerUsed: "Twelve Data",
      earliestAvailableDate: null,
      requiresConfiguration: true,
      message: `Sub-minute resolution (${tf}) is not served by Twelve Data time_series; connect Polygon.io (Massive) for second aggregates or use 1m+ intervals.`,
    };
  }

  let interval = TWELVE_DATA_SPANS[tf];
  let aggSec = 0;
  if (tf === "3m") {
    interval = "1min";
    aggSec = 180;
  } else if (tf === "3h") {
    interval = "1h";
    aggSec = 10800;
  }

  const url = new URL("https://api.twelvedata.com/time_series");
  url.searchParams.set("symbol", tdSymbol);
  url.searchParams.set("interval", interval || "1day");
  url.searchParams.set("outputsize", String(Math.min(5000, aggSec ? limit * 3 : limit)));
  // When no explicit startDate is given, request DESC so Twelve Data returns the latest bars
  // instead of starting from 2000-01-01; and avoid date-only end_date truncating today's intraday bars.
  url.searchParams.set("order", startDate ? "ASC" : "DESC");
  url.searchParams.set("timezone", "UTC");
  if (startDate) url.searchParams.set("start_date", startDate);
  if (endDate) {
    url.searchParams.set(
      "end_date",
      /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim()) ? `${endDate.trim()} 23:59:59` : endDate,
    );
  }
  url.searchParams.set("apikey", apiKey);

  const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const payload = (await resp.json()) as any;
  if (!resp.ok || payload.status === "error" || !Array.isArray(payload.values)) {
    console.warn(`[MarketData] Twelve Data error for ${tdSymbol} (${interval}): HTTP ${resp.status} - ${payload?.message || "no values"}`);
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
      return {
        time: Math.floor(Date.parse(iso) / 1000),
        open: Number(v.open),
        high: Number(v.high),
        low: Number(v.low),
        close: Number(v.close),
        ...(v.volume !== undefined ? { volume: Number(v.volume) } : {}),
      };
    })
    .filter((b: CandleBar) => Number.isFinite(b.time) && Number.isFinite(b.close))
    .sort((a: CandleBar, b: CandleBar) => a.time - b.time);

  if (aggSec > 0) candles = aggregateCandlesToTimeframe(candles, tf);

  return {
    ok: true,
    candles,
    providerUsed: "Twelve Data",
    earliestAvailableDate: candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null,
  };
}

async function fetchPolygon(
  ticker: string,
  tf: SuperchartTimeframe,
  startDate: string,
  endDate: string,
  limit: number,
  apiKey: string,
): Promise<SuperchartCandleResponse> {
  const span = POLYGON_SPANS[tf] ?? { multiplier: 15, timespan: "minute" };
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

async function fetchAlphaVantageFX(
  fromSym: string,
  toSym: string,
  tf: SuperchartTimeframe,
  apiKey: string,
): Promise<SuperchartCandleResponse> {
  const isDailyUp = tf === "1D" || tf === "1W" || tf === "1M";
  const func = tf === "1W" ? "FX_WEEKLY" : tf === "1M" ? "FX_MONTHLY" : isDailyUp ? "FX_DAILY" : "FX_INTRADAY";
  const avMap: Partial<Record<SuperchartTimeframe, string>> = {
    "1m": "1min",
    "5m": "5min",
    "15m": "15min",
    "30m": "30min",
    "1h": "60min",
  };
  if (!isDailyUp && !avMap[tf]) {
    return {
      ok: false,
      candles: [],
      providerUsed: "Alpha Vantage",
      earliestAvailableDate: null,
      message: `Alpha Vantage FX does not support ${tf} interval.`,
    };
  }

  const url = new URL("https://www.alphavantage.co/query");
  url.searchParams.set("function", func);
  url.searchParams.set("from_symbol", fromSym);
  url.searchParams.set("to_symbol", toSym);
  url.searchParams.set("outputsize", "full");
  if (!isDailyUp) url.searchParams.set("interval", avMap[tf]!);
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
      message: payload?.Note || payload?.["Error Message"] || "No Alpha Vantage series returned.",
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

export async function queryHistoricalCandles(
  data: SuperchartCandleRequest,
): Promise<SuperchartCandleResponse> {
    const meta = getSuperchartSymbolInfo(data.symbol);
    const tf = normalizeTf(data.timeframe);
    const limit = Math.max(100, Math.min(25000, data.limit ?? 1500));
    const startDate = data.startDate ?? "2000-01-01";
    const endDate = data.endDate ?? new Date().toISOString().slice(0, 10);

    const parseMs = (raw: string, endOfDay: boolean) =>
      Date.parse(raw.includes("T") ? raw : `${raw}T${endOfDay ? "23:59:59Z" : "00:00:00Z"}`);
    const startMs = parseMs(startDate, false);
    const endMs = parseMs(endDate, true);

    const env = typeof process !== "undefined" ? process.env : {};
    const twelveKey = data.apiKeys?.twelveDataKey || env["TWELVE_DATA_API_KEY"];
    const polygonKey = data.apiKeys?.polygonKey || env["POLYGON_API_KEY"];
    const avKey = data.apiKeys?.alphaVantageKey || env["ALPHA_VANTAGE_API_KEY"];
    const eodKey = data.apiKeys?.eodhdKey || env["EODHD_API_KEY"];
    const preferred = data.provider ?? "auto";

    const isSubMinute = tf === "1s" || tf === "5s" || tf === "15s" || tf === "30s" || data.timeframe === "45s";
    const isDxy = meta.symbol === "DXY" || meta.symbol === "TVCDXY";

    if (isDxy && preferred === "oanda") {
      return {
        ok: false,
        candles: [],
        providerUsed: "BiQuote Free (Not OANDA)",
        earliestAvailableDate: null,
        requiresConfiguration: false,
        message:
          "DXY is never fetched from OANDA. Switch Data Provider to Auto or BiQuote Free Public API.",
      };
    }

    // Route BiQuote explicitly selected OR Auto-routed for DXY (free public API, no key required)
    if (preferred === "biquote" || (preferred === "auto" && Boolean(meta.providers.biquote))) {
      const bqRes = await fetchBiQuoteHistoricalCandles({
        symbol: meta.providers.biquote || meta.symbol,
        timeframe: tf,
        ...(data.startDate ? { startDate: data.startDate } : {}),
        ...(data.endDate ? { endDate: data.endDate } : {}),
        limit,
      });
      if (bqRes.ok || preferred === "biquote" || isDxy) {
        return bqRes;
      }
    }

    // Route OANDA explicitly selected OR Auto-routed for FX/Metals/OANDA instruments when configured (never DXY)
    const oandaCreds = await getOandaCredentials();
    let oandaDisabledNote: string | null = null;
    const oandaCandidate = isDxy ? null : resolveOandaInstrumentName(meta.symbol);
    if (preferred === "oanda" || (preferred === "auto" && !isDxy && !meta.providers.binance && Boolean(oandaCandidate))) {
      if (oandaCreds) {
        const oandaRes = await fetchOandaHistoricalCandles({
          symbol: meta.symbol,
          timeframe: tf,
          ...(data.startDate ? { startDate: data.startDate } : {}),
          ...(data.endDate ? { endDate: data.endDate } : {}),
          limit,
        });
        console.info(
          `[MarketData] OANDA candles symbol=${meta.symbol} tf=${tf} ok=${oandaRes.ok} count=${oandaRes.candles.length}${oandaRes.message ? ` msg="${oandaRes.message}"` : ""}`,
        );
        if (oandaRes.ok || preferred === "oanda") {
          return oandaRes;
        }
        if (oandaRes.message?.includes("authentication failed")) {
          return oandaRes;
        }
        oandaDisabledNote = oandaRes.message ?? null;
      } else if (preferred === "oanda") {
        return {
          ok: false,
          candles: [],
          providerUsed: "OANDA (Not Configured)",
          earliestAvailableDate: null,
          requiresConfiguration: true,
          message: "OANDA_API_TOKEN and OANDA_ACCOUNT_ID are not configured in server environment variables.",
        };
      }
    }

    if ((preferred === "polygon" || (preferred === "auto" && isSubMinute)) && polygonKey && meta.providers.polygon) {
      return fetchPolygon(meta.providers.polygon, tf, startDate, endDate, limit, polygonKey);
    }
    if ((preferred === "twelvedata" || preferred === "auto") && twelveKey && meta.providers.twelveData) {
      return fetchTwelveData(meta.providers.twelveData, tf, data.startDate, data.endDate, limit, twelveKey);
    }
    if ((preferred === "polygon" || preferred === "auto") && polygonKey && meta.providers.polygon) {
      return fetchPolygon(meta.providers.polygon, tf, startDate, endDate, limit, polygonKey);
    }
    if ((preferred === "alphavantage" || preferred === "auto") && avKey && meta.providers.alphaVantageFX) {
      return fetchAlphaVantageFX(meta.providers.alphaVantageFX.from, meta.providers.alphaVantageFX.to, tf, avKey);
    }
    if ((preferred === "eodhd" || preferred === "auto") && eodKey && meta.providers.eodhd && (tf === "1D" || tf === "1W" || tf === "1M")) {
      const pMap: Record<string, string> = { "1D": "d", "1W": "w", "1M": "m" };
      const period = pMap[tf] ?? "d";
      const url = new URL(`https://eodhd.com/api/eod/${encodeURIComponent(meta.providers.eodhd)}`);
      url.searchParams.set("from", startDate);
      url.searchParams.set("to", endDate);
      url.searchParams.set("period", period);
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

    if ((preferred === "binance" || preferred === "auto") && meta.providers.binance) {
      return fetchBinance(
        meta.providers.binance,
        tf,
        data.startDate?.trim() ? startMs : undefined,
        data.endDate?.trim() ? endMs : undefined,
        limit,
      );
    }

    if (isDxy) {
      console.warn(`[MarketData] DXY requested (${tf}) without configured Twelve Data / EODHD / Polygon key.`);
      return {
        ok: false,
        candles: [],
        providerUsed: "TVC:DXY (Key Required)",
        earliestAvailableDate: null,
        requiresConfiguration: true,
        supportedProviders: [
          "Twelve Data (TWELVE_DATA_API_KEY — symbol: DXY)",
          "EODHD (EODHD_API_KEY — symbol: DXY.INDX, Daily+)",
          "Polygon.io Indices (POLYGON_API_KEY — symbol: I:DXY)",
          "Historical CSV/JSON Import",
        ],
        message:
          "TradingView TVC:DXY does not provide a public REST API. Configure TWELVE_DATA_API_KEY (recommended for intraday + daily DXY), EODHD_API_KEY (DXY.INDX), or upload a DXY CSV/JSON file.",
      };
    }

    return {
      ok: false,
      candles: [],
      providerUsed: "Not Connected",
      earliestAvailableDate: null,
      requiresConfiguration: true,
      supportedProviders: [
        "OANDA V20 Demo/Live (OANDA_API_TOKEN & OANDA_ACCOUNT_ID on server)",
        "Twelve Data (TWELVE_DATA_API_KEY)",
        "Polygon.io / Massive (POLYGON_API_KEY)",
        "Alpha Vantage (ALPHA_VANTAGE_API_KEY)",
        "EODHD (EODHD_API_KEY)",
        "Historical CSV/JSON Import",
      ],
      message:
        (oandaDisabledNote ? `${oandaDisabledNote} ` : "") +
        `Connect Twelve Data, Polygon.io, Alpha Vantage, EODHD, or upload a CSV/JSON file for ${meta.symbol} (${tf}).`,
    };
}

export const fetchHistoricalCandles = createServerFn({ method: "POST" })
  .validator((req: SuperchartCandleRequest) => req)
  .handler(async ({ data }): Promise<SuperchartCandleResponse> => queryHistoricalCandles(data));

export const fetchWatchlistQuotes = createServerFn({ method: "POST" })
  .validator(
    (req: {
      symbols: string[];
      apiKeys?: {
        twelveDataKey?: string | undefined;
        polygonKey?: string | undefined;
        eodhdKey?: string | undefined;
      };
    }) => req,
  )
  .handler(async ({ data }): Promise<WatchlistQuote[]> => {
    const env = typeof process !== "undefined" ? process.env : {};
    const twelveKey = data.apiKeys?.twelveDataKey || env["TWELVE_DATA_API_KEY"];
    const eodKey = data.apiKeys?.eodhdKey || env["EODHD_API_KEY"];
    const results: WatchlistQuote[] = [];

    const binanceSyms = data.symbols
      .map((s) => ({ s, m: getSuperchartSymbolInfo(s) }))
      .filter((x) => Boolean(x.m.providers.binance));

    const binanceMap = new Map<string, WatchlistQuote>();
    await Promise.all(
      binanceSyms.map(async ({ s, m }) => {
        try {
          const r = await fetch(
            `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(m.providers.binance!)}`,
            { signal: AbortSignal.timeout(5000) },
          );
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
          // ignore per-ticker network error
        }
      }),
    );

    const tdMap = new Map<string, WatchlistQuote>();
    if (twelveKey) {
      const tdSyms = data.symbols
        .filter((s) => !binanceMap.has(s))
        .map((s) => ({ s, td: getSuperchartSymbolInfo(s).providers.twelveData }))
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
          // ignore batch quote failure
        }
      }
    }

    const nonBinanceOandaSyms = data.symbols.filter(
      (s) => !binanceMap.has(s) && s.toUpperCase() !== "DXY" && s.toUpperCase() !== "TVCDXY",
    );
    const oandaMap = new Map<string, WatchlistQuote>();
    if (nonBinanceOandaSyms.length > 0) {
      const oandaQuotes = await fetchOandaPricingSnapshot(nonBinanceOandaSyms).catch(() => []);
      for (const oq of oandaQuotes) {
        if (oq.last !== null) oandaMap.set(oq.symbol, oq);
      }
    }

    const eodMap = new Map<string, WatchlistQuote>();
    if (eodKey) {
      const eodSyms = data.symbols
        .filter((s) => !binanceMap.has(s) && !oandaMap.has(s) && !tdMap.has(s))
        .map((s) => ({ s, eod: getSuperchartSymbolInfo(s).providers.eodhd }))
        .filter((x): x is { s: string; eod: string } => Boolean(x.eod));

      await Promise.all(
        eodSyms.map(async ({ s, eod }) => {
          try {
            const r = await fetch(
              `https://eodhd.com/api/real-time/${encodeURIComponent(eod)}?api_token=${encodeURIComponent(eodKey)}&fmt=json`,
              { signal: AbortSignal.timeout(6000) },
            );
            if (r.ok) {
              const q = (await r.json()) as any;
              const last = Number(q.close ?? q.previousClose);
              if (Number.isFinite(last) && last > 0) {
                const chg = Number(q.change);
                const chgPct = Number(q.change_p);
                eodMap.set(s, {
                  symbol: s,
                  last,
                  change: Number.isFinite(chg) ? chg : null,
                  changePct: Number.isFinite(chgPct) ? chgPct : null,
                  source: "EODHD",
                  updatedAt: new Date().toISOString(),
                });
              }
            }
          } catch {
            // ignore EODHD quote timeout
          }
        }),
      );
    }

    const biquoteSyms = data.symbols.filter(
      (s) => !binanceMap.has(s) && !oandaMap.has(s) && !tdMap.has(s) && !eodMap.has(s) && Boolean(getSuperchartSymbolInfo(s).providers.biquote),
    );
    const biquoteMap = new Map<string, WatchlistQuote>();
    if (biquoteSyms.length > 0) {
      const bqQuotes = await fetchBiQuoteWatchlistQuotes(biquoteSyms).catch(() => []);
      for (const bq of bqQuotes) {
        biquoteMap.set(bq.symbol, bq);
      }
    }

    for (const sym of data.symbols) {
      if (binanceMap.has(sym)) results.push(binanceMap.get(sym)!);
      else if (oandaMap.has(sym)) results.push(oandaMap.get(sym)!);
      else if (tdMap.has(sym)) results.push(tdMap.get(sym)!);
      else if (eodMap.has(sym)) results.push(eodMap.get(sym)!);
      else if (biquoteMap.has(sym)) results.push(biquoteMap.get(sym)!);
      else results.push({ symbol: sym, last: null, change: null, changePct: null, source: "Awaiting Feed" });
    }
    return results;
  });

export const fetchBiQuoteSymbolQuote = createServerFn({ method: "POST" })
  .validator((req: { symbols: string[] }) => req)
  .handler(
    async ({
      data,
    }): Promise<{
      ok: boolean;
      quotes: BiQuoteTickSnapshot[];
      error?: string;
    }> => fetchBiQuoteDetailedQuotes(data.symbols),
  );

export const fetchOandaAccountInfo = createServerFn({ method: "GET" }).handler(
  async (): Promise<OandaHealthStatus> => getOandaAccountStatus(),
);

export const fetchOandaSymbolPricing = createServerFn({ method: "POST" })
  .validator((req: { symbols: string[] }) => req)
  .handler(
    async ({
      data,
    }): Promise<{
      ok: boolean;
      environment: "practice" | "live";
      quotes: OandaPricingQuoteDetail[];
      unavailableSymbols: string[];
      error?: string;
    }> => fetchOandaDetailedPricing(data.symbols),
  );

export const fetchOandaInstrumentsList = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    ok: boolean;
    instruments: DiscoveredOandaInstrument[];
    error?: string;
  }> => {
    const creds = await getOandaCredentials();
    if (!creds) {
      return {
        ok: false,
        instruments: [],
        error: "OANDA server credentials not configured.",
      };
    }
    try {
      const instruments = await discoverOandaInstruments();
      return { ok: true, instruments };
    } catch (err) {
      return {
        ok: false,
        instruments: [],
        error: err instanceof Error ? err.message : "Failed to load OANDA instruments.",
      };
    }
  },
);

export const fetchMarketNews = createServerFn({ method: "POST" })
  .validator(
    (req: { symbol: string; apiKeys?: { polygonKey?: string | undefined; alphaVantageKey?: string | undefined } }) => req,
  )
  .handler(async ({ data }): Promise<{ ok: boolean; articles: MarketNewsArticle[]; message?: string }> => {
    const env = typeof process !== "undefined" ? process.env : {};
    const polygonKey = data.apiKeys?.polygonKey || env["POLYGON_API_KEY"];
    const avKey = data.apiKeys?.alphaVantageKey || env["ALPHA_VANTAGE_API_KEY"];

    if (polygonKey) {
      try {
        const ticker = getSuperchartSymbolInfo(data.symbol).providers.polygon || data.symbol;
        const r = await fetch(
          `https://api.polygon.io/v2/reference/news?ticker=${encodeURIComponent(ticker)}&limit=15&apiKey=${encodeURIComponent(polygonKey)}`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (r.ok) {
          const raw = (await r.json()) as any;
          if (Array.isArray(raw.results)) {
            return {
              ok: true,
              articles: raw.results.map((a: any) => ({
                id: String(a.id || a.article_url),
                title: String(a.title),
                summary: String(a.description || ""),
                source: String(a.publisher?.name || "Polygon News"),
                url: String(a.article_url),
                publishedAt: String(a.published_utc),
              })),
            };
          }
        }
      } catch {
        // fallback below
      }
    }

    if (avKey) {
      try {
        const r = await fetch(
          `https://www.alphavantage.co/query?function=NEWS_SENTIMENT&limit=15&apikey=${encodeURIComponent(avKey)}`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (r.ok) {
          const raw = (await r.json()) as any;
          if (Array.isArray(raw.feed)) {
            return {
              ok: true,
              articles: raw.feed.map((a: any, idx: number) => ({
                id: `${idx}-${a.url}`,
                title: String(a.title),
                summary: String(a.summary || ""),
                source: String(a.source || "Alpha Vantage"),
                url: String(a.url),
                publishedAt: String(a.time_published),
                sentiment: String(a.overall_sentiment_label || ""),
              })),
            };
          }
        }
      } catch {
        // fallback below
      }
    }

    return {
      ok: false,
      articles: [],
      message:
        "Live market headlines require POLYGON_API_KEY or ALPHA_VANTAGE_API_KEY configured in Data Settings or server environment variables.",
    };
  });
