import type { CandleBar } from "@/components/dfx/backtest-live/types";

export interface TimeframeSpec {
  id: string;
  label: string;
  shortLabel: string;
  seconds: number;
  group: "Seconds" | "Minutes" | "Hours" | "Days+" | "Custom";
  unit: "s" | "m" | "h" | "D" | "W" | "M";
  value: number;
  isCustom?: boolean;
}

export const STANDARD_TIMEFRAMES: TimeframeSpec[] = [
  { id: "1s", label: "1 second", shortLabel: "1s", seconds: 1, group: "Seconds", unit: "s", value: 1 },
  { id: "5s", label: "5 seconds", shortLabel: "5s", seconds: 5, group: "Seconds", unit: "s", value: 5 },
  { id: "15s", label: "15 seconds", shortLabel: "15s", seconds: 15, group: "Seconds", unit: "s", value: 15 },
  { id: "30s", label: "30 seconds", shortLabel: "30s", seconds: 30, group: "Seconds", unit: "s", value: 30 },
  { id: "1m", label: "1 minute", shortLabel: "1m", seconds: 60, group: "Minutes", unit: "m", value: 1 },
  { id: "2m", label: "2 minutes", shortLabel: "2m", seconds: 120, group: "Minutes", unit: "m", value: 2 },
  { id: "3m", label: "3 minutes", shortLabel: "3m", seconds: 180, group: "Minutes", unit: "m", value: 3 },
  { id: "5m", label: "5 minutes", shortLabel: "5m", seconds: 300, group: "Minutes", unit: "m", value: 5 },
  { id: "10m", label: "10 minutes", shortLabel: "10m", seconds: 600, group: "Minutes", unit: "m", value: 10 },
  { id: "15m", label: "15 minutes", shortLabel: "15m", seconds: 900, group: "Minutes", unit: "m", value: 15 },
  { id: "30m", label: "30 minutes", shortLabel: "30m", seconds: 1800, group: "Minutes", unit: "m", value: 30 },
  { id: "45m", label: "45 minutes", shortLabel: "45m", seconds: 2700, group: "Minutes", unit: "m", value: 45 },
  { id: "1h", label: "1 hour", shortLabel: "1h", seconds: 3600, group: "Hours", unit: "h", value: 1 },
  { id: "2h", label: "2 hours", shortLabel: "2h", seconds: 7200, group: "Hours", unit: "h", value: 2 },
  { id: "3h", label: "3 hours", shortLabel: "3h", seconds: 10800, group: "Hours", unit: "h", value: 3 },
  { id: "4h", label: "4 hours", shortLabel: "4h", seconds: 14400, group: "Hours", unit: "h", value: 4 },
  { id: "6h", label: "6 hours", shortLabel: "6h", seconds: 21600, group: "Hours", unit: "h", value: 6 },
  { id: "8h", label: "8 hours", shortLabel: "8h", seconds: 28800, group: "Hours", unit: "h", value: 8 },
  { id: "12h", label: "12 hours", shortLabel: "12h", seconds: 43200, group: "Hours", unit: "h", value: 12 },
  { id: "1D", label: "1 day", shortLabel: "D", seconds: 86400, group: "Days+", unit: "D", value: 1 },
  { id: "1W", label: "1 week", shortLabel: "W", seconds: 604800, group: "Days+", unit: "W", value: 1 },
  { id: "1M", label: "1 month", shortLabel: "M", seconds: 2592000, group: "Days+", unit: "M", value: 1 },
];

export interface NativeIntervalOption {
  id: string;
  apiValue: string;
  seconds: number;
}

export function normalizeTimeframeId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "15m";
  if (trimmed === "D" || trimmed === "1d") return "1D";
  if (trimmed === "W" || trimmed === "1w") return "1W";
  if (trimmed === "M") return "1M";

  // Match TradingView-style or shorthand strings e.g. "7m", "20m", "2h", "3d", "2W", "3M"
  const m = /^(\d+)\s*(s|S|m|min|h|H|d|D|w|W|M|mo|MO)$/.exec(trimmed);
  if (!m) return trimmed;
  const val = Number(m[1]);
  const rawUnit = m[2]!;
  if (rawUnit === "M" || rawUnit.toLowerCase() === "mo") return `${val}M`;
  const lower = rawUnit.toLowerCase();
  if (lower === "s") return `${val}s`;
  if (lower === "m" || lower === "min") return `${val}m`;
  if (lower === "h") return `${val}h`;
  if (lower === "d") return `${val}D`;
  if (lower === "w") return `${val}W`;
  return trimmed;
}

export function parseTimeframeSpec(raw: string): TimeframeSpec | null {
  const id = normalizeTimeframeId(raw);
  const std = STANDARD_TIMEFRAMES.find((t) => t.id === id);
  if (std) return std;

  const m = /^(\d+)(s|m|h|D|W|M)$/.exec(id);
  if (!m) return null;
  const value = Number(m[1]);
  const unit = m[2] as TimeframeSpec["unit"];
  if (!Number.isInteger(value) || value <= 0) return null;

  const unitSeconds =
    unit === "s"
      ? 1
      : unit === "m"
        ? 60
        : unit === "h"
          ? 3600
          : unit === "D"
            ? 86400
            : unit === "W"
              ? 604800
              : 2592000;
  const seconds = value * unitSeconds;
  if (seconds > 365 * 86400) return null;

  const unitLabel =
    unit === "s"
      ? value === 1 ? "second" : "seconds"
      : unit === "m"
        ? value === 1 ? "minute" : "minutes"
        : unit === "h"
          ? value === 1 ? "hour" : "hours"
          : unit === "D"
            ? value === 1 ? "day" : "days"
            : unit === "W"
              ? value === 1 ? "week" : "weeks"
              : value === 1 ? "month" : "months";

  return {
    id,
    label: `${value} ${unitLabel}`,
    shortLabel: id,
    seconds,
    group: "Custom",
    unit,
    value,
    isCustom: true,
  };
}

export function validateCustomTimeframeInput(raw: string): {
  ok: boolean;
  spec?: TimeframeSpec;
  error?: string;
} {
  const clean = raw.trim();
  if (!clean) return { ok: false, error: "Enter a timeframe such as 2m, 7m, 20m, 90m, 6h, or 2D." };
  const spec = parseTimeframeSpec(clean);
  if (!spec) {
    return {
      ok: false,
      error: "Invalid format. Use <number><unit>, e.g. 2m, 7m, 45m, 6h, 2D, 1W.",
    };
  }
  if (spec.seconds < 60) {
    return {
      ok: false,
      error: "Custom aggregated timeframes must be 1 minute (1m) or higher.",
    };
  }
  return { ok: true, spec };
}

export function getTimeframeSeconds(tf: string): number {
  return parseTimeframeSpec(tf)?.seconds ?? 900;
}

/**
 * Aligns any UTC epoch timestamp (seconds) to the exact start of its candle bucket.
 * Handles fixed-second intervals, UTC midnight days, UTC Monday weeks, and UTC 1st-of-month bars.
 */
export function getCandleBucketStart(timeSec: number, tf: string): number {
  const spec = parseTimeframeSpec(tf);
  if (!spec) return Math.floor(timeSec / 900) * 900;

  if (spec.unit === "M") {
    const d = new Date(timeSec * 1000);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const alignedMonth = Math.floor(m / spec.value) * spec.value;
    return Math.floor(Date.UTC(y, alignedMonth, 1, 0, 0, 0) / 1000);
  }

  if (spec.unit === "W") {
    const d = new Date(timeSec * 1000);
    const utcDay = d.getUTCDay(); // 0=Sun..6=Sat
    const daysSinceMonday = (utcDay + 6) % 7;
    const mondayMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday, 0, 0, 0);
    if (spec.value === 1) return Math.floor(mondayMs / 1000);
    const weekEpochSec = Math.floor(mondayMs / 1000);
    const span = spec.value * 604800;
    // Anchor multi-week buckets to a Monday epoch (1970-01-05 = 345600)
    const mondayOrigin = 345600;
    return mondayOrigin + Math.floor((weekEpochSec - mondayOrigin) / span) * span;
  }

  const step = Math.max(1, spec.seconds);
  return Math.floor(timeSec / step) * step;
}

export type SourceIntervalResolution =
  | {
      supported: true;
      source: NativeIntervalOption;
      aggregated: boolean;
      multiplier: number;
    }
  | {
      supported: false;
      reason: string;
    };

/**
 * Picks the largest native source interval from a provider that evenly constructs `targetTf`.
 */
export function selectOptimalSourceInterval(
  targetTf: string,
  nativeOptions: readonly NativeIntervalOption[],
): SourceIntervalResolution {
  const spec = parseTimeframeSpec(targetTf);
  if (!spec) {
    return { supported: false, reason: `Unrecognized timeframe '${targetTf}'.` };
  }

  const sortedAsc = [...nativeOptions].sort((a, b) => a.seconds - b.seconds);
  const exact = sortedAsc.find(
    (opt) => normalizeTimeframeId(opt.id) === spec.id || (opt.seconds === spec.seconds && spec.unit !== "M" && spec.unit !== "W"),
  );
  if (exact) {
    return { supported: true, source: exact, aggregated: false, multiplier: 1 };
  }

  // Monthly & Weekly candles should be aggregated from daily (1D) when not native
  if (spec.unit === "M" || spec.unit === "W") {
    const daily = [...sortedAsc].reverse().find((opt) => opt.seconds <= 86400 && 86400 % opt.seconds === 0);
    if (!daily) {
      return {
        supported: false,
        reason: `Timeframe '${spec.id}' requires daily (1D) or finer source data, which is not available on this provider.`,
      };
    }
    return {
      supported: true,
      source: daily,
      aggregated: true,
      multiplier: Math.max(1, Math.round(spec.seconds / daily.seconds)),
    };
  }

  // Pick the largest native interval that cleanly divides target seconds
  for (let i = sortedAsc.length - 1; i >= 0; i--) {
    const candidate = sortedAsc[i]!;
    if (candidate.seconds <= spec.seconds && spec.seconds % candidate.seconds === 0) {
      return {
        supported: true,
        source: candidate,
        aggregated: candidate.seconds !== spec.seconds,
        multiplier: Math.round(spec.seconds / candidate.seconds),
      };
    }
  }

  const finest = sortedAsc[0];
  return {
    supported: false,
    reason: finest
      ? `Timeframe '${spec.id}' (${spec.seconds}s) cannot be accurately generated from finest available source interval '${finest.id}' (${finest.seconds}s).`
      : `No native intervals available to build '${spec.id}'.`,
  };
}

/**
 * Aggregates ascending source OHLC candles into aligned target timeframe candles.
 * Preserves chronological UTC order, never peeks ahead, deduplicates timestamps, and
 * sums volume only when genuine source volume is present.
 */
export function aggregateCandlesToTimeframe(
  sourceBars: CandleBar[],
  targetTf: string,
): CandleBar[] {
  if (sourceBars.length === 0) return [];

  // Deduplicate & sort source bars chronologically first
  const dedupSource = new Map<number, CandleBar>();
  for (const bar of sourceBars) {
    if (
      !Number.isFinite(bar.time) ||
      !Number.isFinite(bar.open) ||
      !Number.isFinite(bar.high) ||
      !Number.isFinite(bar.low) ||
      !Number.isFinite(bar.close)
    ) {
      continue;
    }
    dedupSource.set(bar.time, bar);
  }
  const ordered = Array.from(dedupSource.values()).sort((a, b) => a.time - b.time);

  const buckets = new Map<number, CandleBar>();
  for (const bar of ordered) {
    const bt = getCandleBucketStart(bar.time, targetTf);
    const prev = buckets.get(bt);
    if (!prev) {
      buckets.set(bt, {
        time: bt,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        ...(bar.volume !== undefined ? { volume: bar.volume } : {}),
      });
    } else {
      prev.high = Math.max(prev.high, bar.high);
      prev.low = Math.min(prev.low, bar.low);
      prev.close = bar.close;
      if (bar.volume !== undefined) {
        prev.volume = (prev.volume ?? 0) + bar.volume;
      }
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

const CUSTOM_TF_STORAGE_PFX = "dfx_supercharts_custom_tfs_v1";

export function loadCustomTimeframes(userId?: string): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${CUSTOM_TF_STORAGE_PFX}_${userId || "guest"}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => normalizeTimeframeId(String(x)))
      .filter((x) => Boolean(parseTimeframeSpec(x)));
  } catch {
    return [];
  }
}

export function saveCustomTimeframes(tfs: string[], userId?: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(`${CUSTOM_TF_STORAGE_PFX}_${userId || "guest"}`, JSON.stringify(tfs));
  } catch {
    // ignore quota errors
  }
}
