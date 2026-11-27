import type { CandleBar, Timeframe } from "@/components/dfx/backtest-live/types";
import { getTimeframeSeconds } from "@/components/dfx/backtest-live/types";

/**
 * Resample base candles into any higher equal-or-larger timeframe bucket
 * without inventing or interpolating sub-bar prices.
 */
export function resampleCandles(base: CandleBar[], targetTf: Timeframe): CandleBar[] {
  if (base.length === 0) return [];
  const step = getTimeframeSeconds(targetTf);
  const buckets = new Map<number, CandleBar>();

  for (const bar of base) {
    let bucketTime: number;
    if (targetTf === "M") {
      const d = new Date(bar.time * 1000);
      bucketTime = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000);
    } else if (targetTf === "W") {
      const d = new Date(bar.time * 1000);
      const day = d.getUTCDay();
      const diff = day === 0 ? -6 : 1 - day;
      const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
      bucketTime = Math.floor(mon.getTime() / 1000);
    } else {
      bucketTime = Math.floor(bar.time / step) * step;
    }

    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, {
        time: bucketTime,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume ?? 0,
      });
    } else {
      existing.high = Math.max(existing.high, bar.high);
      existing.low = Math.min(existing.low, bar.low);
      existing.close = bar.close;
      if (bar.volume !== undefined) {
        existing.volume = (existing.volume ?? 0) + bar.volume;
      }
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

/**
 * Parse historical market OHLCV data exported from TradingView, MetaTrader (MT4/MT5),
 * Dukascopy, Twelve Data, or generic CSV/JSON files cleanly.
 */
export function parseHistoricalFile(content: string): {
  candles: CandleBar[];
  earliestIso: string | null;
  latestIso: string | null;
} {
  const trimmed = content.trim();
  if (!trimmed) return { candles: [], earliestIso: null, latestIso: null };

  // JSON format check
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr: any[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed.values) ? parsed.values : Array.isArray(parsed.data) ? parsed.data : [];
      const bars: CandleBar[] = [];
      for (const item of arr) {
        const rawTime = item.time ?? item.timestamp ?? item.datetime ?? item.date ?? item.t;
        const sec = parseFlexibleTimestamp(rawTime);
        const o = Number(item.open ?? item.o);
        const h = Number(item.high ?? item.h);
        const l = Number(item.low ?? item.l);
        const c = Number(item.close ?? item.c);
        const v = item.volume ?? item.v;
        if (sec && Number.isFinite(o) && Number.isFinite(h) && Number.isFinite(l) && Number.isFinite(c)) {
          bars.push({
            time: sec,
            open: o,
            high: h,
            low: l,
            close: c,
            ...(v !== undefined && Number.isFinite(Number(v)) ? { volume: Number(v) } : {}),
          });
        }
      }
      return finalizeParsed(bars);
    } catch {
      // fall through to CSV parser
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { candles: [], earliestIso: null, latestIso: null };

  const delimiter = lines[0]!.includes("\t") ? "\t" : lines[0]!.includes(";") ? ";" : ",";
  const firstCols = lines[0]!.split(delimiter).map((s) => s.trim().toLowerCase().replace(/^"|"$/g, ""));

  const hasHeader = firstCols.some((c) => /open|high|low|close|time|date/.test(c));
  let idxDate = 0;
  let idxTimeOnly = -1;
  let idxO = 1;
  let idxH = 2;
  let idxL = 3;
  let idxC = 4;
  let idxV = 5;

  if (hasHeader) {
    idxDate = firstCols.findIndex((c) => c === "time" || c === "timestamp" || c === "datetime" || c === "date" || c.includes("utc"));
    if (idxDate < 0) idxDate = 0;
    idxTimeOnly = firstCols.findIndex((c) => c === "<time>" || (c === "time" && firstCols.includes("<date>")));
    const dCol = firstCols.findIndex((c) => c === "<date>" || c === "date");
    if (dCol >= 0 && firstCols.some((c) => c === "<time>" || c === "time") && dCol !== firstCols.findIndex((c) => c === "<time>" || c === "time")) {
      idxDate = dCol;
      idxTimeOnly = firstCols.findIndex((c) => c === "<time>" || c === "time");
    }
    const oCol = firstCols.findIndex((c) => c.includes("open"));
    const hCol = firstCols.findIndex((c) => c.includes("high"));
    const lCol = firstCols.findIndex((c) => c.includes("low"));
    const cCol = firstCols.findIndex((c) => c.includes("close"));
    const vCol = firstCols.findIndex((c) => c.includes("vol"));
    if (oCol >= 0) idxO = oCol;
    if (hCol >= 0) idxH = hCol;
    if (lCol >= 0) idxL = lCol;
    if (cCol >= 0) idxC = cCol;
    idxV = vCol;
  } else {
    // Support MT4/MT5 headerless `2020.01.02,08:00,1.1200,1.1210,1.1190,1.1205,100`
    if (firstCols.length >= 6 && /^\d{4}[.\-/]\d{2}[.\-/]\d{2}$/.test(firstCols[0]!) && /^\d{2}:\d{2}/.test(firstCols[1]!)) {
      idxDate = 0;
      idxTimeOnly = 1;
      idxO = 2;
      idxH = 3;
      idxL = 4;
      idxC = 5;
      idxV = firstCols.length > 6 ? 6 : -1;
    }
  }

  const startRow = hasHeader ? 1 : 0;
  const bars: CandleBar[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = lines[i]!.split(delimiter).map((s) => s.trim().replace(/^"|"$/g, ""));
    if (cols.length < 5) continue;

    const timeInput = idxTimeOnly >= 0 && cols[idxTimeOnly] ? `${cols[idxDate]} ${cols[idxTimeOnly]}` : cols[idxDate];
    const sec = parseFlexibleTimestamp(timeInput);
    const o = Number(cols[idxO]);
    const h = Number(cols[idxH]);
    const l = Number(cols[idxL]);
    const c = Number(cols[idxC]);
    const v = idxV >= 0 && cols[idxV] !== undefined ? Number(cols[idxV]) : undefined;

    if (sec && Number.isFinite(o) && Number.isFinite(h) && Number.isFinite(l) && Number.isFinite(c)) {
      bars.push({
        time: sec,
        open: o,
        high: h,
        low: l,
        close: c,
        ...(v !== undefined && Number.isFinite(v) ? { volume: v } : {}),
      });
    }
  }

  return finalizeParsed(bars);
}

function finalizeParsed(bars: CandleBar[]) {
  const dedup = new Map<number, CandleBar>();
  for (const b of bars) dedup.set(b.time, b);
  const sorted = Array.from(dedup.values()).sort((a, b) => a.time - b.time);
  const earliestIso = sorted.length > 0 ? new Date(sorted[0]!.time * 1000).toISOString().slice(0, 10) : null;
  const latestIso = sorted.length > 0 ? new Date(sorted[sorted.length - 1]!.time * 1000).toISOString().slice(0, 10) : null;
  return { candles: sorted, earliestIso, latestIso };
}

function parseFlexibleTimestamp(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw > 1e12 ? Math.floor(raw / 1000) : Math.floor(raw);
  }
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
  }
  // Normalize MT4 YYYY.MM.DD -> YYYY-MM-DD
  const normalized = s.replace(/^(\d{4})\.(\d{2})\.(\d{2})/, "$1-$2-$3");
  const ms = Date.parse(normalized.includes("T") || normalized.includes("Z") || normalized.includes("+") ? normalized : `${normalized} UTC`);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}
