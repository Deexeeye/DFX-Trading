import type { CandleBar, WatchlistQuote } from "@/components/dfx/backtest-live/types";
import {
  getSuperchartSymbolInfo,
  normalizeCanonicalSymbol,
  type DiscoveredOandaInstrument,
  type SuperchartTimeframe,
} from "@/components/dfx/superchart/types";
import {
  aggregateCandlesToTimeframe,
  normalizeTimeframeId,
  selectOptimalSourceInterval,
  type NativeIntervalOption,
} from "@/lib/superchart/timeframes";
import type { SuperchartCandleResponse } from "./server";

export type OandaEnvironment = "practice" | "live";

export interface OandaCredentials {
  token: string;
  accountId: string;
  environment: OandaEnvironment;
  restBaseUrl: string;
  streamBaseUrl: string;
}

export interface OandaHealthStatus {
  ok: boolean;
  configured: boolean;
  authenticated: boolean;
  environment: OandaEnvironment;
  accountIdMasked: string | null;
  currency?: string;
  balance?: number;
  instrumentCount?: number;
  error?: string;
  code?: "MISSING_CREDENTIALS" | "UNAUTHORIZED" | "INVALID_ACCOUNT" | "NETWORK_ERROR";
}

export interface OandaStreamTick {
  kind: "tick";
  symbol: string;
  instrument: string;
  timeMs: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  spreadPips: number;
  tradeable: boolean;
}

export interface OandaStreamHeartbeat {
  kind: "heartbeat";
  timeMs: number;
}

export type OandaStreamEvent = OandaStreamTick | OandaStreamHeartbeat;

export const OANDA_NATIVE_INTERVALS: readonly NativeIntervalOption[] = [
  { id: "5s", apiValue: "S5", seconds: 5 },
  { id: "15s", apiValue: "S15", seconds: 15 },
  { id: "30s", apiValue: "S30", seconds: 30 },
  { id: "1m", apiValue: "M1", seconds: 60 },
  { id: "2m", apiValue: "M2", seconds: 120 },
  { id: "4m", apiValue: "M4", seconds: 240 },
  { id: "5m", apiValue: "M5", seconds: 300 },
  { id: "10m", apiValue: "M10", seconds: 600 },
  { id: "15m", apiValue: "M15", seconds: 900 },
  { id: "30m", apiValue: "M30", seconds: 1800 },
  { id: "1h", apiValue: "H1", seconds: 3600 },
  { id: "2h", apiValue: "H2", seconds: 7200 },
  { id: "3h", apiValue: "H3", seconds: 10800 },
  { id: "4h", apiValue: "H4", seconds: 14400 },
  { id: "6h", apiValue: "H6", seconds: 21600 },
  { id: "8h", apiValue: "H8", seconds: 28800 },
  { id: "12h", apiValue: "H12", seconds: 43200 },
  { id: "1D", apiValue: "D", seconds: 86400 },
  { id: "1W", apiValue: "W", seconds: 604800 },
  { id: "1M", apiValue: "M", seconds: 2592000 },
];

const REQUIRED_FX_METALS = new Map<string, string>([
  ["EURUSD", "EUR_USD"],
  ["GBPUSD", "GBP_USD"],
  ["USDJPY", "USD_JPY"],
  ["USDCHF", "USD_CHF"],
  ["AUDUSD", "AUD_USD"],
  ["NZDUSD", "NZD_USD"],
  ["USDCAD", "USD_CAD"],
  ["EURJPY", "EUR_JPY"],
  ["GBPJPY", "GBP_JPY"],
  ["EURGBP", "EUR_GBP"],
  ["XAUUSD", "XAU_USD"],
  ["XAGUSD", "XAG_USD"],
]);

let cachedFileEnv: Record<string, string> | null = null;
let cachedInstruments: {
  cacheKey: string;
  fetchedAt: number;
  items: DiscoveredOandaInstrument[];
} | null = null;

async function readLocalEnvFallback(): Promise<Record<string, string>> {
  if (cachedFileEnv) return cachedFileEnv;
  const loaded: Record<string, string> = {};
  if (typeof process === "undefined") {
    cachedFileEnv = loaded;
    return loaded;
  }

  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const cwd = process.cwd();
    for (const fileName of [".env", ".env.local"]) {
      const fullPath = path.join(cwd, fileName);
      if (!fs.existsSync(fullPath)) continue;
      const content = fs.readFileSync(fullPath, "utf8").replace(/^\uFEFF/, "");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) continue;
        const k = line.slice(0, eq).replace(/^\uFEFF/, "").trim();
        let v = line.slice(eq + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1);
        }
        if (v !== "") loaded[k] = v;
      }
    }
  } catch {
    // Non-Node runtimes (e.g. Cloudflare Workers) rely strictly on injected env bindings.
  }

  cachedFileEnv = loaded;
  return loaded;
}

export function clearOandaServerCaches() {
  cachedFileEnv = null;
  cachedInstruments = null;
}

export function maskAccountId(accountId: string): string {
  const clean = accountId.trim();
  if (!clean) return "";
  if (clean.length <= 6) return "***";
  return `${clean.slice(0, 7)}••••${clean.slice(-4)}`;
}

export async function getOandaCredentials(): Promise<OandaCredentials | null> {
  const envObj = typeof process !== "undefined" ? process.env : {};
  let token = (envObj["OANDA_API_TOKEN"] ?? envObj["\uFEFFOANDA_API_TOKEN"])?.trim() ?? "";
  let accountId = (envObj["OANDA_ACCOUNT_ID"] ?? envObj["\uFEFFOANDA_ACCOUNT_ID"])?.trim() ?? "";
  let envNameRaw = (envObj["OANDA_ENVIRONMENT"] ?? envObj["\uFEFFOANDA_ENVIRONMENT"])?.trim().toLowerCase() ?? "";

  if (!token || !accountId || !envNameRaw) {
    const fileVars = await readLocalEnvFallback();
    if (!token) token = fileVars["OANDA_API_TOKEN"]?.trim() ?? "";
    if (!accountId) accountId = fileVars["OANDA_ACCOUNT_ID"]?.trim() ?? "";
    if (!envNameRaw) envNameRaw = fileVars["OANDA_ENVIRONMENT"]?.trim().toLowerCase() ?? "";
  }

  if (!token || !accountId) return null;

  const environment: OandaEnvironment =
    envNameRaw === "live" || envNameRaw.includes("fxtrade") ? "live" : "practice";
  return {
    token,
    accountId,
    environment,
    restBaseUrl:
      environment === "live"
        ? "https://api-fxtrade.oanda.com"
        : "https://api-fxpractice.oanda.com",
    streamBaseUrl:
      environment === "live"
        ? "https://stream-fxtrade.oanda.com"
        : "https://stream-fxpractice.oanda.com",
  };
}

function getAuthHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "Accept-Datetime-Format": "RFC3339",
  };
}

export function mapOandaInstrumentToCanonical(oandaInstrument: string): string {
  return normalizeCanonicalSymbol(oandaInstrument);
}

export function resolveOandaInstrumentName(
  symbol: string,
  discovered?: DiscoveredOandaInstrument[],
): string | null {
  const canonical = normalizeCanonicalSymbol(symbol);
  if (!canonical) return null;
  // DXY must never be requested from OANDA
  if (canonical === "DXY" || canonical === "TVCDXY") return null;

  if (discovered && discovered.length > 0) {
    const match = discovered.find(
      (d) =>
        d.symbol === canonical ||
        normalizeCanonicalSymbol(d.instrument) === canonical ||
        normalizeCanonicalSymbol(d.displayName) === canonical,
    );
    if (match) return match.instrument;
  }

  const required = REQUIRED_FX_METALS.get(canonical);
  if (required) return required;

  const meta = getSuperchartSymbolInfo(canonical);
  if (meta.providers.oanda) return meta.providers.oanda;

  if (symbol.includes("_")) return symbol.trim().toUpperCase();
  if (/^[A-Z]{6}$/.test(canonical) && !/BTC|ETH|SOL|BNB|XRP|ADA|DOGE/.test(canonical)) {
    return `${canonical.slice(0, 3)}_${canonical.slice(3)}`;
  }
  return null;
}

export function mapOandaGranularity(tf: string): {
  granularity: string | null;
  aggregated: boolean;
  multiplier: number;
  error?: string;
} {
  const norm = normalizeTimeframeId(tf);
  if (norm === "1s") {
    return {
      granularity: null,
      aggregated: false,
      multiplier: 1,
      error: "OANDA V20 smallest candlestick granularity is 5s (S5). Select 5s or higher.",
    };
  }
  const resolved = selectOptimalSourceInterval(norm, OANDA_NATIVE_INTERVALS);
  if (!resolved.supported) {
    return {
      granularity: null,
      aggregated: false,
      multiplier: 1,
      error: resolved.reason,
    };
  }
  return {
    granularity: resolved.source.apiValue,
    aggregated: resolved.aggregated,
    multiplier: resolved.multiplier,
  };
}

function mapHttpError(status: number, rawMessage: string, accountId: string): {
  code: OandaHealthStatus["code"];
  message: string;
} {
  if (status === 401 || status === 403) {
    return {
      code: "UNAUTHORIZED",
      message: "OANDA API authentication failed (HTTP " + status + "). Verify your OANDA_API_TOKEN and OANDA_ENVIRONMENT.",
    };
  }
  if (status === 404 || rawMessage.toLowerCase().includes("account")) {
    return {
      code: "INVALID_ACCOUNT",
      message: `OANDA account ${maskAccountId(accountId)} was not found or is inaccessible (${rawMessage}).`,
    };
  }
  return {
    code: "NETWORK_ERROR",
    message: rawMessage || `OANDA API returned HTTP ${status}.`,
  };
}

export async function getOandaAccountStatus(): Promise<OandaHealthStatus> {
  const creds = await getOandaCredentials();
  if (!creds) {
    return {
      ok: false,
      configured: false,
      authenticated: false,
      environment: "practice",
      accountIdMasked: null,
      code: "MISSING_CREDENTIALS",
      error:
        "OANDA_API_TOKEN and OANDA_ACCOUNT_ID must be configured in server environment variables (.env.local or deployment secrets).",
    };
  }

  try {
    const res = await fetch(
      `${creds.restBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/summary`,
      {
        headers: getAuthHeaders(creds.token),
        signal: AbortSignal.timeout(10000),
      },
    );
    const body = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) {
      const mapped = mapHttpError(res.status, String(body?.errorMessage || res.statusText), creds.accountId);
      return {
        ok: false,
        configured: true,
        authenticated: false,
        environment: creds.environment,
        accountIdMasked: maskAccountId(creds.accountId),
        ...(mapped.code ? { code: mapped.code } : {}),
        error: mapped.message,
      };
    }

    const instruments = await discoverOandaInstruments().catch(() => []);
    return {
      ok: true,
      configured: true,
      authenticated: true,
      environment: creds.environment,
      accountIdMasked: maskAccountId(creds.accountId),
      currency: String(body?.account?.currency || "USD"),
      balance: Number(body?.account?.balance ?? 0),
      instrumentCount: instruments.length,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      authenticated: false,
      environment: creds.environment,
      accountIdMasked: maskAccountId(creds.accountId),
      code: "NETWORK_ERROR",
      error: err instanceof Error ? err.message : "Failed to connect to OANDA Practice/Live API.",
    };
  }
}

async function fetchWithRateLimitRetry(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<Response> {
  const resp = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (resp.status === 429) {
    const retryAfterSec = Number(resp.headers.get("retry-after") || "1");
    await delay(Math.min(2000, Math.max(300, retryAfterSec * 1000)));
    return fetch(url, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
  }
  return resp;
}

export async function discoverOandaInstruments(forceRefresh = false): Promise<DiscoveredOandaInstrument[]> {
  const creds = await getOandaCredentials();
  if (!creds) return [];

  const cacheKey = `${creds.environment}:${creds.accountId}`;
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedInstruments &&
    cachedInstruments.cacheKey === cacheKey &&
    now - cachedInstruments.fetchedAt < 5 * 60 * 1000
  ) {
    return cachedInstruments.items;
  }

  const res = await fetchWithRateLimitRetry(
    `${creds.restBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/instruments`,
    getAuthHeaders(creds.token),
    12000,
  );
  const body = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const mapped = mapHttpError(res.status, String(body?.errorMessage || res.statusText), creds.accountId);
    throw new Error(mapped.message);
  }

  const rawList = Array.isArray(body?.instruments) ? (body.instruments as any[]) : [];
  const items: DiscoveredOandaInstrument[] = rawList.map((inst) => {
    const name = String(inst.name || "");
    const type = String(inst.type || "CURRENCY");
    const pipLocation = typeof inst.pipLocation === "number" ? inst.pipLocation : -4;
    const displayPrecision = typeof inst.displayPrecision === "number" ? inst.displayPrecision : Math.max(0, -pipLocation + 1);
    const pipSize = Math.pow(10, pipLocation);
    let category: DiscoveredOandaInstrument["category"] = "Forex";
    if (type === "METAL" || name.startsWith("XAU_") || name.startsWith("XAG_") || name.startsWith("XPT_") || name.startsWith("XPD_")) {
      category = "Metals";
    } else if (type === "CFD") {
      category = /SPX|NAS|US30|UK100|DE30|JP225|HK33|EU50/i.test(name) ? "Indices" : "Futures";
    }

    return {
      symbol: mapOandaInstrumentToCanonical(name),
      instrument: name,
      displayName: String(inst.displayName || name.replace("_", "/")),
      type,
      category,
      pipLocation,
      pipSize,
      decimals: displayPrecision,
      ...(typeof inst.tradeUnitsPrecision === "number" ? { tradeUnitsPrecision: inst.tradeUnitsPrecision } : {}),
      ...(inst.minimumTradeSize != null ? { minimumTradeSize: String(inst.minimumTradeSize) } : {}),
    };
  });

  // Some OANDA Practice accounts (e.g. 101-001) omit Metals/Indices from /instruments
  // even though /pricing, /candles, and /pricing/stream actively serve them.
  const SUPPLEMENTAL_OANDA_INSTRUMENTS: DiscoveredOandaInstrument[] = [
    { symbol: "XAUUSD", instrument: "XAU_USD", displayName: "Gold / US Dollar", type: "METAL", category: "Metals", pipLocation: -1, pipSize: 0.1, decimals: 2 },
    { symbol: "XAGUSD", instrument: "XAG_USD", displayName: "Silver / US Dollar", type: "METAL", category: "Metals", pipLocation: -4, pipSize: 0.0001, decimals: 4 },
    { symbol: "NAS100", instrument: "NAS100_USD", displayName: "US Nas 100", type: "CFD", category: "Indices", pipLocation: 0, pipSize: 1, decimals: 2 },
    { symbol: "US30", instrument: "US30_USD", displayName: "US Wall St 30", type: "CFD", category: "Indices", pipLocation: 0, pipSize: 1, decimals: 2 },
    { symbol: "SPX500", instrument: "SPX500_USD", displayName: "US SPX 500", type: "CFD", category: "Indices", pipLocation: -2, pipSize: 0.25, decimals: 2 },
  ];

  const missingSupplemental = SUPPLEMENTAL_OANDA_INSTRUMENTS.filter(
    (s) => !items.some((it) => it.instrument === s.instrument),
  );
  if (missingSupplemental.length > 0) {
    try {
      const probeUrl = new URL(
        `${creds.restBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/pricing`,
      );
      probeUrl.searchParams.set("instruments", missingSupplemental.map((s) => s.instrument).join(","));
      const probeRes = await fetchWithRateLimitRetry(probeUrl.toString(), getAuthHeaders(creds.token), 8000);
      if (probeRes.ok) {
        const probeBody = (await probeRes.json().catch(() => ({}))) as any;
        const prices = Array.isArray(probeBody?.prices) ? (probeBody.prices as any[]) : [];
        const liveNames = new Set(
          prices
            .filter((p) => p?.instrument && (p.bids?.length || p.asks?.length || p.closeoutBid || p.closeoutAsk))
            .map((p) => String(p.instrument)),
        );
        for (const s of missingSupplemental) {
          if (liveNames.has(s.instrument)) items.push(s);
        }
        console.info(
          `[OANDA] Probed supplemental instruments (${maskAccountId(creds.accountId)}): enabled=${Array.from(liveNames).join(",") || "none"}`,
        );
      } else {
        // Fallback: probe XAU_USD individually so one unsupported CFD doesn't hide Gold
        for (const s of missingSupplemental) {
          const singleUrl = new URL(
            `${creds.restBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/pricing`,
          );
          singleUrl.searchParams.set("instruments", s.instrument);
          const sr = await fetch(singleUrl.toString(), {
            headers: getAuthHeaders(creds.token),
            signal: AbortSignal.timeout(5000),
          }).catch(() => null);
          if (sr?.ok) {
            const sb = (await sr.json().catch(() => ({}))) as any;
            if (Array.isArray(sb?.prices) && sb.prices.length > 0) items.push(s);
          }
        }
      }
    } catch (err) {
      console.warn(
        `[OANDA] Supplemental instrument probe skipped: ${err instanceof Error ? err.message : "unknown"}`,
      );
    }
  }

  cachedInstruments = { cacheKey, fetchedAt: now, items };
  return items;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchOandaHistoricalCandles(params: {
  symbol: string;
  timeframe: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  maxPages?: number;
}): Promise<SuperchartCandleResponse> {
  const creds = await getOandaCredentials();
  if (!creds) {
    return {
      ok: false,
      candles: [],
      providerUsed: "OANDA (Not Configured)",
      earliestAvailableDate: null,
      requiresConfiguration: true,
      message: "OANDA_API_TOKEN and OANDA_ACCOUNT_ID are not set in server environment variables.",
    };
  }

  const tf = normalizeTimeframeId(params.timeframe);
  const gran = mapOandaGranularity(tf);
  if (!gran.granularity) {
    return {
      ok: false,
      candles: [],
      providerUsed: "OANDA V20",
      earliestAvailableDate: null,
      message: gran.error || `Unsupported OANDA timeframe ${tf}.`,
    };
  }

  // Dynamically check account instruments when possible
  let discovered: DiscoveredOandaInstrument[] = [];
  try {
    discovered = await discoverOandaInstruments();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OANDA instrument discovery failed.";
    return {
      ok: false,
      candles: [],
      providerUsed: `OANDA V20 (${creds.environment})`,
      earliestAvailableDate: null,
      requiresConfiguration: true,
      message: msg,
    };
  }

  const instrument = resolveOandaInstrumentName(params.symbol, discovered);
  if (!instrument) {
    console.warn(`[OANDA] Candles rejected: symbol=${params.symbol} does not map to an OANDA instrument.`);
    return {
      ok: false,
      candles: [],
      providerUsed: `OANDA V20 (${creds.environment})`,
      earliestAvailableDate: null,
      message: `Symbol ${params.symbol} does not map to an OANDA instrument.`,
    };
  }

  // Note: Do not pre-reject mapped instruments (e.g. XAU_USD) solely based on /instruments;
  // OANDA's /candles endpoint is the authoritative check and returns HTTP 400/404 if unsupported.

  const requestedLimit = Math.max(100, Math.min(25000, params.limit ?? 1500));
  const rawLimitTarget = gran.aggregated
    ? Math.min(25000, requestedLimit * Math.max(2, gran.multiplier))
    : requestedLimit;
  const maxPages = Math.max(1, Math.min(10, params.maxPages ?? Math.ceil(rawLimitTarget / 5000)));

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
  // OANDA V20 rejects 'to' timestamps in the future with HTTP 400
  const endSec = rawEndSec !== null && rawEndSec < nowSec - 2 ? rawEndSec : null;

  if (startSec !== null && startSec > nowSec) {
    return {
      ok: true,
      candles: [],
      providerUsed: `OANDA ${creds.environment === "live" ? "Live" : "Practice"}`,
      earliestAvailableDate: null,
    };
  }

  let cursorToSec = endSec;
  const collected = new Map<number, CandleBar>();

  for (let page = 0; page < maxPages; page++) {
    const remaining = rawLimitTarget - collected.size;
    if (remaining <= 0) break;
    const batchCount = Math.min(5000, Math.max(10, remaining));

    const url = new URL(
      `${creds.restBaseUrl}/v3/instruments/${encodeURIComponent(instrument)}/candles`,
    );
    url.searchParams.set("granularity", gran.granularity);
    // Match TradingView OANDA:* charts exactly: Midpoint (M) candles aligned to 17:00 America/New_York, Friday weekly rollover
    url.searchParams.set("price", "M");
    url.searchParams.set("dailyAlignment", "17");
    url.searchParams.set("alignmentTimezone", "America/New_York");
    url.searchParams.set("weeklyAlignment", "Friday");
    url.searchParams.set("count", String(batchCount));
    if (cursorToSec !== null && cursorToSec < nowSec - 2) {
      url.searchParams.set("to", new Date(cursorToSec * 1000).toISOString());
    }

    const resp = await fetchWithRateLimitRetry(url.toString(), getAuthHeaders(creds.token), 15000);

    const body = (await resp.json().catch(() => ({}))) as any;
    if (!resp.ok) {
      if (collected.size > 0) break;
      const rawErr = String(body?.errorMessage || resp.statusText);
      const mapped = mapHttpError(resp.status, rawErr, creds.accountId);
      console.warn(
        `[OANDA] Candles HTTP ${resp.status} for ${instrument} (${gran.granularity}, account=${maskAccountId(creds.accountId)}): ${rawErr}`,
      );
      return {
        ok: false,
        candles: [],
        providerUsed: `OANDA V20 (${creds.environment})`,
        earliestAvailableDate: null,
        message: mapped.message,
      };
    }

    const rawCandles = Array.isArray(body?.candles) ? (body.candles as any[]) : [];
    if (rawCandles.length === 0) break;

    let oldestInPage = Number.POSITIVE_INFINITY;
    let addedCount = 0;

    for (const row of rawCandles) {
      const mid = row?.mid;
      if (!mid) continue;
      const tSec = Math.floor(Date.parse(String(row.time)) / 1000);
      if (!Number.isFinite(tSec)) continue;
      if (tSec < oldestInPage) oldestInPage = tSec;

      const o = Number(mid.o);
      const h = Number(mid.h);
      const l = Number(mid.l);
      const c = Number(mid.c);
      if (!Number.isFinite(o) || !Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(c)) {
        continue;
      }

      if (!collected.has(tSec)) addedCount++;
      collected.set(tSec, {
        time: tSec,
        open: o,
        high: h,
        low: l,
        close: c,
        ...(row.volume !== undefined ? { volume: Number(row.volume) } : {}),
      });
    }

    if (addedCount === 0 || !Number.isFinite(oldestInPage)) break;
    if (startSec !== null && oldestInPage <= startSec) break;
    if (rawCandles.length < batchCount) break; // Reached genuine earliest available OANDA history

    cursorToSec = oldestInPage - 1;
    if (page + 1 < maxPages) {
      await delay(90);
    }
  }

  let candles = Array.from(collected.values()).sort((a, b) => a.time - b.time);
  if (gran.aggregated) {
    candles = aggregateCandlesToTimeframe(candles, tf, "oanda-ny");
  }
  if (startSec !== null) candles = candles.filter((c) => c.time >= startSec);
  if (endSec !== null) candles = candles.filter((c) => c.time <= endSec);

  if (candles.length > requestedLimit && !params.startDate) {
    candles = candles.slice(-requestedLimit);
  }

  const earliestVerified =
    candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : null;

  return {
    ok: true,
    candles,
    providerUsed:
      gran.aggregated
        ? `OANDA ${creds.environment === "live" ? "Live" : "Practice"} (${gran.granularity} → ${tf})`
        : `OANDA ${creds.environment === "live" ? "Live" : "Practice"}`,
    earliestAvailableDate: earliestVerified,
  };
}

export interface OandaPricingQuoteDetail {
  symbol: string;
  instrument: string;
  bid: number | null;
  ask: number | null;
  mid: number | null;
  spread: number | null;
  spreadPips: number | null;
  tradeable: boolean;
  time: string | null;
}

export async function fetchOandaDetailedPricing(symbols: string[]): Promise<{
  ok: boolean;
  environment: OandaEnvironment;
  quotes: OandaPricingQuoteDetail[];
  unavailableSymbols: string[];
  error?: string;
}> {
  const creds = await getOandaCredentials();
  if (!creds) {
    return {
      ok: false,
      environment: "practice",
      quotes: [],
      unavailableSymbols: symbols.map((s) => normalizeCanonicalSymbol(s)),
      error: "OANDA_API_TOKEN and OANDA_ACCOUNT_ID must be configured in server environment variables.",
    };
  }
  if (symbols.length === 0) {
    return { ok: true, environment: creds.environment, quotes: [], unavailableSymbols: [] };
  }

  let discovered: DiscoveredOandaInstrument[] = [];
  try {
    discovered = await discoverOandaInstruments();
  } catch (err) {
    return {
      ok: false,
      environment: creds.environment,
      quotes: [],
      unavailableSymbols: symbols.map((s) => normalizeCanonicalSymbol(s)),
      error: err instanceof Error ? err.message : "Failed to load OANDA instruments.",
    };
  }

  const unavailableSymbols: string[] = [];
  const pairs: { symbol: string; instrument: string; pipSize: number }[] = [];

  for (const rawSym of symbols) {
    const canonical = normalizeCanonicalSymbol(rawSym);
    const instrument = resolveOandaInstrumentName(rawSym, discovered);
    const instMeta = instrument ? discovered.find((d) => d.instrument === instrument) : undefined;
    if (!instrument) {
      unavailableSymbols.push(canonical);
      continue;
    }
    if (!pairs.some((p) => p.instrument === instrument)) {
      const pipSize = instMeta?.pipSize ?? getSuperchartSymbolInfo(canonical).pipSize;
      pairs.push({ symbol: canonical, instrument, pipSize });
    }
  }

  if (pairs.length === 0) {
    return {
      ok: true,
      environment: creds.environment,
      quotes: [],
      unavailableSymbols,
    };
  }

  const url = new URL(
    `${creds.restBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/pricing`,
  );
  url.searchParams.set("instruments", pairs.map((p) => p.instrument).join(","));

  let resp = await fetchWithRateLimitRetry(url.toString(), getAuthHeaders(creds.token), 8000);
  let payload = (await resp.json().catch(() => ({}))) as any;
  const instMap = new Map<string, any>();

  if (!resp.ok) {
    // If one symbol in a multi-instrument batch failed (HTTP 400), probe individually so valid symbols still succeed
    if (resp.status === 400 && pairs.length > 1) {
      console.warn(
        `[OANDA] Batch pricing HTTP 400 (${String(payload?.errorMessage || resp.statusText)}); falling back to per-instrument pricing.`,
      );
      await Promise.all(
        pairs.map(async (pair) => {
          const singleUrl = new URL(
            `${creds.restBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/pricing`,
          );
          singleUrl.searchParams.set("instruments", pair.instrument);
          const sr = await fetchWithRateLimitRetry(singleUrl.toString(), getAuthHeaders(creds.token), 6000).catch(() => null);
          if (sr?.ok) {
            const sb = (await sr.json().catch(() => ({}))) as any;
            const p = Array.isArray(sb?.prices) ? sb.prices[0] : null;
            if (p?.instrument) instMap.set(String(p.instrument), p);
          } else {
            unavailableSymbols.push(pair.symbol);
          }
        }),
      );
    } else {
      const rawErr = String(payload?.errorMessage || resp.statusText);
      const mapped = mapHttpError(resp.status, rawErr, creds.accountId);
      console.warn(
        `[OANDA] Pricing HTTP ${resp.status} for ${pairs.map((p) => p.instrument).join(",")} (${maskAccountId(creds.accountId)}): ${rawErr}`,
      );
      return {
        ok: false,
        environment: creds.environment,
        quotes: [],
        unavailableSymbols,
        error: mapped.message,
      };
    }
  } else {
    const prices = Array.isArray(payload?.prices) ? (payload.prices as any[]) : [];
    for (const p of prices) {
      if (p?.instrument) instMap.set(String(p.instrument), p);
    }
  }

  const quotes: OandaPricingQuoteDetail[] = pairs.map(({ symbol, instrument, pipSize }) => {
    const p = instMap.get(instrument);
    if (!p) {
      return {
        symbol,
        instrument,
        bid: null,
        ask: null,
        mid: null,
        spread: null,
        spreadPips: null,
        tradeable: false,
        time: null,
      };
    }
    const bidRaw = Number(p.bids?.[0]?.price ?? p.closeoutBid);
    const askRaw = Number(p.asks?.[0]?.price ?? p.closeoutAsk);
    const bid = Number.isFinite(bidRaw) ? bidRaw : null;
    const ask = Number.isFinite(askRaw) ? askRaw : null;
    const mid = bid !== null && ask !== null ? (bid + ask) / 2 : bid ?? ask;
    const spread = bid !== null && ask !== null ? Math.max(0, ask - bid) : null;
    const spreadPips = spread !== null && pipSize > 0 ? spread / pipSize : spread;
    return {
      symbol,
      instrument,
      bid,
      ask,
      mid,
      spread,
      spreadPips,
      tradeable: p.tradeable !== false,
      time: p.time ? String(p.time) : null,
    };
  });

  return {
    ok: true,
    environment: creds.environment,
    quotes,
    unavailableSymbols,
  };
}

const prevDailyCloseCache = new Map<string, { fetchedAt: number; prevClose: number }>();

async function getOandaPrevDailyClose(
  creds: OandaCredentials,
  instrument: string,
): Promise<number | null> {
  const key = `${creds.environment}:${instrument}`;
  const cached = prevDailyCloseCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
    return cached.prevClose;
  }
  try {
    const url = `${creds.restBaseUrl}/v3/instruments/${encodeURIComponent(instrument)}/candles?granularity=D&price=M&count=2`;
    const r = await fetch(url, {
      headers: getAuthHeaders(creds.token),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return null;
    const b = (await r.json().catch(() => ({}))) as any;
    const arr = Array.isArray(b?.candles) ? (b.candles as any[]) : [];
    const refBar = arr.length >= 2 ? arr[arr.length - 2] : arr[0];
    const val = Number(arr.length >= 2 ? refBar?.mid?.c : refBar?.mid?.o);
    if (Number.isFinite(val) && val > 0) {
      prevDailyCloseCache.set(key, { fetchedAt: Date.now(), prevClose: val });
      return val;
    }
  } catch {
    // ignore daily reference fetch error
  }
  return null;
}

export async function fetchOandaPricingSnapshot(symbols: string[]): Promise<WatchlistQuote[]> {
  const detailed = await fetchOandaDetailedPricing(symbols);
  if (!detailed.ok || detailed.quotes.length === 0) return [];
  const creds = await getOandaCredentials();

  const prevCloses = creds
    ? await Promise.all(detailed.quotes.map((q) => getOandaPrevDailyClose(creds, q.instrument)))
    : detailed.quotes.map(() => null);

  return detailed.quotes.map((q, idx): WatchlistQuote => {
    const prevClose = prevCloses[idx] ?? null;
    const change =
      q.mid !== null && prevClose !== null && prevClose > 0 ? q.mid - prevClose : null;
    const changePct =
      change !== null && prevClose !== null && prevClose > 0 ? (change / prevClose) * 100 : null;
    return {
      symbol: q.symbol,
      last: q.mid,
      bid: q.bid,
      ask: q.ask,
      spread: q.spread,
      spreadPips: q.spreadPips,
      tradeable: q.tradeable,
      change,
      changePct,
      source: `OANDA ${q.tradeable ? "Live" : "Closed"}`,
      ...(q.time ? { updatedAt: q.time } : {}),
    };
  });
}

export function parseOandaStreamLine(
  rawLine: string,
  pipSizeLookup: (oandaInstrument: string) => number,
): OandaStreamEvent | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  let msg: any;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    return null;
  }

  if (msg?.type === "HEARTBEAT") {
    const tMs = Date.parse(String(msg.time || ""));
    return {
      kind: "heartbeat",
      timeMs: Number.isFinite(tMs) ? tMs : Date.now(),
    };
  }

  if (msg?.type !== "PRICE" || !msg.instrument) return null;

  const instrument = String(msg.instrument);
  const bid = Number(msg.bids?.[0]?.price ?? msg.closeoutBid);
  const ask = Number(msg.asks?.[0]?.price ?? msg.closeoutAsk);
  if (!Number.isFinite(bid) || !Number.isFinite(ask)) return null;

  const mid = (bid + ask) / 2;
  const spread = Math.max(0, ask - bid);
  const pipSize = pipSizeLookup(instrument);
  const spreadPips = pipSize > 0 ? spread / pipSize : spread;
  const parsedTime = Date.parse(String(msg.time || ""));

  return {
    kind: "tick",
    symbol: mapOandaInstrumentToCanonical(instrument),
    instrument,
    timeMs: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
    bid,
    ask,
    mid,
    spread,
    spreadPips,
    tradeable: msg.tradeable !== false,
  };
}

export async function openOandaPricingStream(params: {
  symbols: string[];
  signal: AbortSignal;
  onOpen?: () => void;
  onEvent: (event: OandaStreamEvent) => void;
  onError: (err: Error) => void;
}): Promise<void> {
  const creds = await getOandaCredentials();
  if (!creds) {
    params.onError(new Error("OANDA_API_TOKEN and OANDA_ACCOUNT_ID are not configured on the server."));
    return;
  }

  const discovered = await discoverOandaInstruments().catch(() => [] as DiscoveredOandaInstrument[]);
  const pipLookup = (inst: string) => {
    const found = discovered.find((d) => d.instrument === inst);
    if (found) return found.pipSize;
    return getSuperchartSymbolInfo(mapOandaInstrumentToCanonical(inst)).pipSize;
  };

  const rawInstruments = Array.from(
    new Set(
      params.symbols
        .map((s) => resolveOandaInstrumentName(s, discovered))
        .filter((x): x is string => Boolean(x)),
    ),
  );

  if (rawInstruments.length === 0) {
    params.onError(new Error("No valid OANDA instruments provided for streaming."));
    return;
  }

  const instruments = rawInstruments;

  const streamUrl = new URL(
    `${creds.streamBaseUrl}/v3/accounts/${encodeURIComponent(creds.accountId)}/pricing/stream`,
  );
  streamUrl.searchParams.set("instruments", instruments.join(","));

  console.info(
    `[OANDA] Opening stream (${maskAccountId(creds.accountId)}) instruments=${instruments.join(",")}`,
  );
  const resp = await fetch(streamUrl.toString(), {
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Accept-Datetime-Format": "RFC3339",
    },
    signal: params.signal,
  });

  if (!resp.ok || !resp.body) {
    const errBody = await resp.text().catch(() => resp.statusText);
    const mapped = mapHttpError(resp.status, errBody, creds.accountId);
    console.warn(
      `[OANDA] Stream HTTP ${resp.status} for ${instruments.join(",")} (${maskAccountId(creds.accountId)}): ${errBody.slice(0, 200)}`,
    );
    params.onError(new Error(mapped.message));
    return;
  }

  params.onOpen?.();

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (!params.signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const evt = parseOandaStreamLine(line, pipLookup);
        if (evt) params.onEvent(evt);
      }
    }
    if (buffer.trim()) {
      const evt = parseOandaStreamLine(buffer, pipLookup);
      if (evt) params.onEvent(evt);
    }
  } catch (err) {
    if (!params.signal.aborted) {
      params.onError(err instanceof Error ? err : new Error("OANDA stream interrupted."));
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore stream cancel cleanup
    }
  }
}
