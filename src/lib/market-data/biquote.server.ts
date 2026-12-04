import type { CandleBar, WatchlistQuote } from "@/components/dfx/backtest-live/types";
import { getSuperchartSymbolInfo, normalizeCanonicalSymbol } from "@/components/dfx/superchart/types";
import {
  aggregateCandlesToTimeframe,
  normalizeTimeframeId,
  selectOptimalSourceInterval,
  type NativeIntervalOption,
} from "@/lib/superchart/timeframes";
import type { SuperchartCandleResponse } from "./server";

export const BIQUOTE_BASE_URL = "https://biquote.io";

export const BIQUOTE_NATIVE_INTERVALS: readonly NativeIntervalOption[] = [
  { id: "1m", apiValue: "1m", seconds: 60 },
  { id: "5m", apiValue: "5m", seconds: 300 },
  { id: "15m", apiValue: "15m", seconds: 900 },
  { id: "30m", apiValue: "30m", seconds: 1800 },
  { id: "1h", apiValue: "1h", seconds: 3600 },
  { id: "4h", apiValue: "4h", seconds: 14400 },
  { id: "1D", apiValue: "1d", seconds: 86400 },
];

export interface BiQuoteSymbolMeta {
  name: string;
  description: string;
  exchange: string;
  type: string;
  digits: number;
  tickSize: number;
  currency: string;
  source: string;
  isActive: boolean;
  hasData: boolean;
}

export interface BiQuoteTickSnapshot {
  symbol: string;
  description: string;
  bid: number | null;
  ask: number | null;
  mid: number | null;
  spread: number | null;
  spreadPips: number | null;
  high: number | null;
  low: number | null;
  direction: string;
  dayDiffPercent: number | null;
  timestamp: string | null;
  lastQuoteAt: string | null;
  marketState: "open" | "closed";
  stale: boolean;
  quoteAgeSeconds: number;
  source: string;
  exchange: string;
}

const symbolMetaCache = new Map<string, { fetchedAt: number; meta: BiQuoteSymbolMeta | null }>();
const ohlcCache = new Map<string, { fetchedAt: number; bars: CandleBar[] }>();

export function resolveBiQuoteSymbol(symbol: string): string | null {
  const clean = normalizeCanonicalSymbol(symbol);
  if (!clean) return null;
  if (clean === "DXY" || clean === "TVCDXY" || clean === "USDOLLARINDEX") return "DXY";
  const info = getSuperchartSymbolInfo(clean);
  if (info.providers.biquote) return info.providers.biquote;
  if (/^[A-Z0-9._-]{2,20}$/.test(clean)) return clean;
  return null;
}

export async function fetchBiQuoteSymbolMeta(symbol: string): Promise<BiQuoteSymbolMeta | null> {
  const bqSym = resolveBiQuoteSymbol(symbol);
  if (!bqSym) return null;

  const cached = symbolMetaCache.get(bqSym);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
    return cached.meta;
  }

  try {
    const resp = await fetch(`${BIQUOTE_BASE_URL}/api/symbols/${encodeURIComponent(bqSym)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      symbolMetaCache.set(bqSym, { fetchedAt: Date.now(), meta: null });
      return null;
    }
    const raw = (await resp.json()) as BiQuoteSymbolMeta;
    symbolMetaCache.set(bqSym, { fetchedAt: Date.now(), meta: raw });
    return raw;
  } catch (err) {
    console.warn(`[BiQuote] Symbol metadata fetch failed for ${bqSym}: ${err instanceof Error ? err.message : "unknown"}`);
    return null;
  }
}

export async function fetchBiQuoteHistoricalCandles(params: {
  symbol: string;
  timeframe: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<SuperchartCandleResponse> {
  const bqSym = resolveBiQuoteSymbol(params.symbol);
  if (!bqSym) {
    return {
      ok: false,
      candles: [],
      providerUsed: "BiQuote",
      earliestAvailableDate: null,
      message: `Symbol '${params.symbol}' does not map to a BiQuote instrument.`,
    };
  }

  const tf = normalizeTimeframeId(params.timeframe);
  const res = selectOptimalSourceInterval(tf, BIQUOTE_NATIVE_INTERVALS);
  if (!res.supported) {
    return {
      ok: false,
      candles: [],
      providerUsed: "BiQuote",
      earliestAvailableDate: null,
      message: res.reason,
    };
  }

  // Verify symbol exists & carries real data on BiQuote
  const meta = await fetchBiQuoteSymbolMeta(bqSym);
  if (meta && !meta.hasData) {
    return {
      ok: false,
      candles: [],
      providerUsed: "BiQuote",
      earliestAvailableDate: null,
      message: `Instrument ${bqSym} is listed on BiQuote without active market data (hasData=false).`,
    };
  }

  const parseIsoEdge = (raw: string | undefined, endOfDay: boolean): number | null => {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? `${trimmed}T${endOfDay ? "23:59:59" : "00:00:00"}Z`
      : trimmed;
    const ms = Date.parse(normalized);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = parseIsoEdge(params.startDate, false);
  const rawEndSec = parseIsoEdge(params.endDate, true);
  const endSec = rawEndSec !== null && rawEndSec < nowSec - 2 ? rawEndSec : null;

  const requestedLimit = Math.max(50, Math.min(5000, params.limit ?? 1000));
  const rawLimitTarget = res.aggregated
    ? Math.min(5000, requestedLimit * Math.max(2, res.multiplier))
    : requestedLimit;

  const cacheKey = `${bqSym}:${res.source.apiValue}:${startSec ?? "none"}:${endSec ?? "latest"}:${rawLimitTarget}`;
  const cached = ohlcCache.get(cacheKey);
  let sourceBars: CandleBar[] | null =
    cached && Date.now() - cached.fetchedAt < 12 * 1000 ? cached.bars : null;

  if (!sourceBars) {
    const collected = new Map<number, CandleBar>();
    let cursorToSec = endSec;
    const maxPages = 4;

    for (let page = 0; page < maxPages; page++) {
      const remaining = rawLimitTarget - collected.size;
      if (remaining <= 0) break;
      const batchLimit = Math.min(1000, Math.max(50, remaining));

      const url = new URL(`${BIQUOTE_BASE_URL}/api/${encodeURIComponent(bqSym)}/ohlc`);
      url.searchParams.set("interval", res.source.apiValue);
      url.searchParams.set("limit", String(batchLimit));
      if (startSec !== null) {
        url.searchParams.set("from", new Date(startSec * 1000).toISOString());
      }
      if (cursorToSec !== null) {
        url.searchParams.set("to", new Date(cursorToSec * 1000).toISOString());
      }

      let resp: Response;
      try {
        resp = await fetch(url.toString(), {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(12000),
        });
      } catch (err) {
        if (collected.size > 0) break;
        return {
          ok: false,
          candles: [],
          providerUsed: "BiQuote",
          earliestAvailableDate: null,
          message: err instanceof Error ? err.message : "Failed to connect to BiQuote API.",
        };
      }

      if (resp.status === 429) {
        const retryAfter = Number(resp.headers.get("retry-after") || "2");
        return {
          ok: false,
          candles: [],
          providerUsed: "BiQuote",
          earliestAvailableDate: null,
          message: `BiQuote rate limit exceeded. Retry after ${retryAfter}s.`,
        };
      }

      const payload = (await resp.json().catch(() => ({}))) as any;
      if (!resp.ok) {
        if (collected.size > 0) break;
        const msg = String(payload?.message || payload?.title || `BiQuote HTTP ${resp.status}`);
        console.warn(`[BiQuote] OHLC HTTP ${resp.status} for ${bqSym} (${res.source.apiValue}): ${msg}`);
        return {
          ok: false,
          candles: [],
          providerUsed: "BiQuote",
          earliestAvailableDate: null,
          message: msg,
        };
      }

      const rawBars = Array.isArray(payload?.bars) ? (payload.bars as any[]) : [];
      if (rawBars.length === 0) break;

      let oldestInPage = Number.POSITIVE_INFINITY;
      let addedCount = 0;

      for (const b of rawBars) {
        const tSec = Math.floor(Date.parse(String(b.openTime || "")) / 1000);
        const o = Number(b.open);
        const h = Number(b.high);
        const l = Number(b.low);
        const c = Number(b.close);
        if (!Number.isFinite(tSec) || !Number.isFinite(o) || !Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(c)) {
          continue;
        }
        if (tSec < oldestInPage) oldestInPage = tSec;
        if (!collected.has(tSec)) addedCount++;

        const tickVol = Number(b.tickVolume);
        collected.set(tSec, {
          time: tSec,
          open: o,
          high: h,
          low: l,
          close: c,
          ...(Number.isFinite(tickVol) && tickVol > 0 ? { volume: tickVol } : {}),
        });
      }

      if (addedCount === 0 || !Number.isFinite(oldestInPage)) break;
      if (startSec !== null && oldestInPage <= startSec) break;
      if (rawBars.length < batchLimit) break; // Reached genuine earliest available BiQuote history

      cursorToSec = oldestInPage - 1;
    }

    sourceBars = Array.from(collected.values()).sort((a, b) => a.time - b.time);
    if (sourceBars.length > 0) {
      ohlcCache.set(cacheKey, { fetchedAt: Date.now(), bars: sourceBars });
    }
  }

  let candles = res.aggregated
    ? aggregateCandlesToTimeframe(sourceBars, tf)
    : sourceBars;

  if (startSec !== null) candles = candles.filter((c) => c.time >= startSec);
  if (endSec !== null) candles = candles.filter((c) => c.time <= endSec);
  if (candles.length > requestedLimit && !params.startDate) {
    candles = candles.slice(-requestedLimit);
  }

  const earliestVerified =
    candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null;

  console.info(
    `[BiQuote] OHLC ${bqSym} tf=${tf} (src=${res.source.apiValue}, agg=${res.aggregated}) -> ${candles.length} bars, earliest=${earliestVerified ?? "none"}`,
  );

  return {
    ok: candles.length > 0,
    candles,
    providerUsed: res.aggregated
      ? `BiQuote (${res.source.id} → ${tf})`
      : "BiQuote Free",
    earliestAvailableDate: earliestVerified,
    ...(candles.length === 0 ? { message: `No historical bars returned by BiQuote for ${bqSym} (${tf}).` } : {}),
  };
}

function parseBiQuoteTickPayload(rawSym: string, item: any): BiQuoteTickSnapshot {
  const canonical = normalizeCanonicalSymbol(rawSym);
  const info = getSuperchartSymbolInfo(canonical);
  const bidRaw = Number(item?.bid);
  const askRaw = Number(item?.ask);
  const midRaw = Number(item?.mid);
  const bid = Number.isFinite(bidRaw) && bidRaw > 0 ? bidRaw : null;
  const ask = Number.isFinite(askRaw) && askRaw > 0 ? askRaw : null;
  const mid =
    Number.isFinite(midRaw) && midRaw > 0
      ? midRaw
      : bid !== null && ask !== null
        ? (bid + ask) / 2
        : bid ?? ask;
  const spreadRaw = Number(item?.spread);
  const spread =
    Number.isFinite(spreadRaw) && spreadRaw >= 0
      ? spreadRaw
      : bid !== null && ask !== null
        ? Math.max(0, ask - bid)
        : null;
  const spreadPips = spread !== null && info.pipSize > 0 ? spread / info.pipSize : spread;

  const highRaw = Number(item?.high);
  const lowRaw = Number(item?.low);
  const dayDiffRaw = Number(item?.dayDiffPercent);
  const marketState: "open" | "closed" =
    String(item?.marketState || "").toLowerCase() === "closed" ? "closed" : "open";
  const stale = Boolean(item?.stale);
  const quoteAgeSeconds = Number.isFinite(Number(item?.quoteAgeSeconds))
    ? Number(item.quoteAgeSeconds)
    : 0;

  return {
    symbol: canonical,
    description: String(item?.description || info.description),
    bid,
    ask,
    mid,
    spread,
    spreadPips,
    high: Number.isFinite(highRaw) && highRaw > 0 ? highRaw : null,
    low: Number.isFinite(lowRaw) && lowRaw > 0 ? lowRaw : null,
    direction: String(item?.direction || "FLAT"),
    dayDiffPercent: Number.isFinite(dayDiffRaw) ? dayDiffRaw : null,
    timestamp: item?.timestamp ? String(item.timestamp) : null,
    lastQuoteAt: item?.lastQuoteAt ? String(item.lastQuoteAt) : item?.timestamp ? String(item.timestamp) : null,
    marketState,
    stale,
    quoteAgeSeconds,
    source: String(item?.source || "BiQuote"),
    exchange: String(item?.exchange || info.exchange),
  };
}

export async function fetchBiQuoteDetailedQuotes(symbols: string[]): Promise<{
  ok: boolean;
  quotes: BiQuoteTickSnapshot[];
  error?: string;
}> {
  const mapped = symbols
    .map((s) => ({ canonical: normalizeCanonicalSymbol(s), bqSym: resolveBiQuoteSymbol(s) }))
    .filter((x): x is { canonical: string; bqSym: string } => Boolean(x.bqSym));

  if (mapped.length === 0) return { ok: true, quotes: [] };

  const url = new URL(`${BIQUOTE_BASE_URL}/api/latest`);
  for (const item of mapped) {
    url.searchParams.append("symbols", item.bqSym);
  }

  try {
    const resp = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    const payload = (await resp.json().catch(() => ({}))) as Record<string, any>;
    if (!resp.ok) {
      return {
        ok: false,
        quotes: [],
        error: String((payload as any)?.message || `BiQuote HTTP ${resp.status}`),
      };
    }

    const quotes: BiQuoteTickSnapshot[] = [];
    for (const { canonical, bqSym } of mapped) {
      const row = payload[bqSym] ?? payload[canonical];
      if (!row) continue;
      quotes.push(parseBiQuoteTickPayload(canonical, row));
    }
    return { ok: true, quotes };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      error: err instanceof Error ? err.message : "Failed to fetch BiQuote quotes.",
    };
  }
}

export async function fetchBiQuoteWatchlistQuotes(symbols: string[]): Promise<WatchlistQuote[]> {
  const res = await fetchBiQuoteDetailedQuotes(symbols);
  if (!res.ok || res.quotes.length === 0) return [];

  return res.quotes.map((q): WatchlistQuote => {
    const isLive = q.marketState === "open" && !q.stale;
    const chgPct = isLive && q.dayDiffPercent !== null ? q.dayDiffPercent : null;
    const chg =
      chgPct !== null && q.mid !== null
        ? (q.mid * chgPct) / (100 + chgPct)
        : null;

    return {
      symbol: q.symbol,
      last: q.mid,
      bid: q.bid,
      ask: q.ask,
      spread: q.spread,
      spreadPips: q.spreadPips,
      tradeable: q.marketState === "open",
      marketState: q.marketState,
      stale: q.stale,
      quoteAgeSeconds: q.quoteAgeSeconds,
      change: chg,
      changePct: chgPct,
      source: q.marketState === "closed" ? "BiQuote Closed" : q.stale ? "BiQuote Stale" : "BiQuote Live",
      ...(q.lastQuoteAt ? { updatedAt: q.lastQuoteAt } : {}),
    };
  });
}
