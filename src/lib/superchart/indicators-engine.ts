import type { CandleBar } from "@/components/dfx/backtest-live/types";
import type { SuperchartIndicatorInstance } from "@/components/dfx/superchart/types";

export interface TimedValue {
  time: number;
  value: number;
  color?: string;
}

export interface CalculatedIndicatorOutput {
  id: string;
  name: string;
  pane: "overlay" | "subpane";
  plots: {
    key: string;
    label: string;
    kind: "line" | "histogram" | "dots";
    color: string;
    lineWidth: 1 | 2;
    data: TimedValue[];
  }[];
  horizontalLevels?: { price: number; color: string; title: string }[];
  volumeProfile?: { priceMid: number; buyVol: number; sellVol: number }[];
  latestReadout: string;
}

export const INDICATOR_PRESETS: Omit<SuperchartIndicatorInstance, "id">[] = [
  // Trend
  { type: "sma", name: "SMA (Simple Moving Average)", visible: true, pane: "overlay", color: "#2962FF", params: { period: 20 } },
  { type: "ema", name: "EMA (Exponential Moving Average)", visible: true, pane: "overlay", color: "#FF9800", params: { period: 21 } },
  { type: "wma", name: "WMA (Weighted Moving Average)", visible: true, pane: "overlay", color: "#9C27B0", params: { period: 20 } },
  { type: "vwma", name: "VWMA (Volume Weighted MA)", visible: true, pane: "overlay", color: "#00BCD4", params: { period: 20 } },
  { type: "supertrend", name: "Supertrend", visible: true, pane: "overlay", color: "#089981", secondaryColor: "#F23645", params: { period: 10, mult: 3 } },
  { type: "ichimoku", name: "Ichimoku Cloud", visible: true, pane: "overlay", color: "#2962FF", secondaryColor: "#E91E63", params: { conv: 9, base: 26, spanB: 52 } },
  { type: "psar", name: "Parabolic SAR", visible: true, pane: "overlay", color: "#2962FF", params: { step: 0.02, max: 0.2 } },
  // Momentum
  { type: "rsi", name: "RSI (Relative Strength Index)", visible: true, pane: "subpane", color: "#7E57C2", params: { period: 14 } },
  { type: "macd", name: "MACD (12, 26, 9)", visible: true, pane: "subpane", color: "#2962FF", secondaryColor: "#FF6D00", params: { fast: 12, slow: 26, signal: 9 } },
  { type: "stoch", name: "Stochastic (14, 3, 3)", visible: true, pane: "subpane", color: "#2962FF", secondaryColor: "#FF6D00", params: { kPeriod: 14, dPeriod: 3, smooth: 3 } },
  { type: "cci", name: "CCI (Commodity Channel Index)", visible: true, pane: "subpane", color: "#2962FF", params: { period: 20 } },
  { type: "momentum", name: "Momentum (MOM)", visible: true, pane: "subpane", color: "#089981", params: { period: 10 } },
  { type: "williamsR", name: "Williams %R", visible: true, pane: "subpane", color: "#7E57C2", params: { period: 14 } },
  { type: "roc", name: "ROC (Rate of Change)", visible: true, pane: "subpane", color: "#009688", params: { period: 9 } },
  // Volume
  { type: "obv", name: "OBV (On Balance Volume)", visible: true, pane: "subpane", color: "#2962FF", params: {} },
  { type: "vwap", name: "VWAP (Session)", visible: true, pane: "overlay", color: "#FF9800", params: {} },
  { type: "volumeProfile", name: "Volume Profile (Visible Range)", visible: true, pane: "overlay", color: "#2962FF", secondaryColor: "#F23645", params: { rows: 24 } },
  { type: "mfi", name: "Money Flow Index (MFI)", visible: true, pane: "subpane", color: "#9C27B0", params: { period: 14 } },
  // Volatility
  { type: "bb", name: "Bollinger Bands", visible: true, pane: "overlay", color: "#2962FF", params: { period: 20, mult: 2 } },
  { type: "atr", name: "ATR (Average True Range)", visible: true, pane: "subpane", color: "#B71C1C", params: { period: 14 } },
  { type: "keltner", name: "Keltner Channels", visible: true, pane: "overlay", color: "#00BCD4", params: { period: 20, mult: 2 } },
  { type: "donchian", name: "Donchian Channels", visible: true, pane: "overlay", color: "#2962FF", params: { period: 20 } },
  // Structure & Levels
  { type: "pivots", name: "Pivot Points Standard", visible: true, pane: "overlay", color: "#FF9800", params: {} },
  { type: "autoFib", name: "Auto Fibonacci Retracement", visible: true, pane: "overlay", color: "#7E57C2", params: { lookback: 120 } },
  { type: "supportResistance", name: "Support & Resistance Zones", visible: true, pane: "overlay", color: "#089981", secondaryColor: "#F23645", params: { lookback: 100 } },
];

export function arraySMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i]!;
    if (i >= period) sum -= values[i - period]!;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function arrayEMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i]!;
  let prev = sum / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i]! * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function arrayWMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0) return out;
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let wSum = 0;
    for (let j = 0; j < period; j++) {
      wSum += values[i - period + 1 + j]! * (j + 1);
    }
    out[i] = wSum / denom;
  }
  return out;
}

export function arrayRSI(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i]! - closes[i - 1]!;
    if (d >= 0) gains += d;
    else losses -= d;
  }
  let avgG = gains / period;
  let avgL = losses / period;
  out[period] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i]! - closes[i - 1]!;
    avgG = (avgG * (period - 1) + (d > 0 ? d : 0)) / period;
    avgL = (avgL * (period - 1) + (d < 0 ? -d : 0)) / period;
    out[i] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
  }
  return out;
}

export function arrayATR(candles: CandleBar[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;
  const tr: number[] = [candles[0]!.high - candles[0]!.low];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i]!;
    const p = candles[i - 1]!;
    tr.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)));
  }
  let atr = tr.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = atr;
  for (let i = period + 1; i < candles.length; i++) {
    atr = (atr * (period - 1) + tr[i]!) / period;
    out[i] = atr;
  }
  return out;
}

function zipTimed(candles: CandleBar[], arr: (number | null)[]): TimedValue[] {
  const out: TimedValue[] = [];
  for (let i = 0; i < candles.length; i++) {
    const v = arr[i];
    if (v !== null && v !== undefined && Number.isFinite(v)) {
      out.push({ time: candles[i]!.time, value: v });
    }
  }
  return out;
}

export function computeIndicator(
  candles: CandleBar[],
  ind: SuperchartIndicatorInstance,
): CalculatedIndicatorOutput {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume ?? 1);
  const baseOut: CalculatedIndicatorOutput = {
    id: ind.id,
    name: ind.name,
    pane: ind.pane,
    plots: [],
    latestReadout: "—",
  };
  if (candles.length === 0 || !ind.visible) return baseOut;

  const p = ind.params;
  switch (ind.type) {
    case "sma": {
      const period = Math.max(1, Math.round(p["period"] ?? 20));
      const data = zipTimed(candles, arraySMA(closes, period));
      baseOut.name = `SMA (${period})`;
      baseOut.plots.push({ key: "sma", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "ema": {
      const period = Math.max(1, Math.round(p["period"] ?? 21));
      const data = zipTimed(candles, arrayEMA(closes, period));
      baseOut.name = `EMA (${period})`;
      baseOut.plots.push({ key: "ema", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "wma": {
      const period = Math.max(1, Math.round(p["period"] ?? 20));
      const data = zipTimed(candles, arrayWMA(closes, period));
      baseOut.name = `WMA (${period})`;
      baseOut.plots.push({ key: "wma", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "vwma": {
      const period = Math.max(1, Math.round(p["period"] ?? 20));
      const arr: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period - 1; i < candles.length; i++) {
        let pv = 0;
        let vv = 0;
        for (let j = i - period + 1; j <= i; j++) {
          pv += closes[j]! * volumes[j]!;
          vv += volumes[j]!;
        }
        arr[i] = vv > 0 ? pv / vv : null;
      }
      const data = zipTimed(candles, arr);
      baseOut.name = `VWMA (${period})`;
      baseOut.plots.push({ key: "vwma", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "supertrend": {
      const period = Math.max(2, Math.round(p["period"] ?? 10));
      const mult = p["mult"] ?? 3;
      const atrs = arrayATR(candles, period);
      const stPts: TimedValue[] = [];
      let upperBand = 0;
      let lowerBand = 0;
      let inUp = true;

      for (let i = 0; i < candles.length; i++) {
        const atr = atrs[i];
        if (atr === null || atr === undefined) continue;
        const hl2 = (candles[i]!.high + candles[i]!.low) / 2;
        const basicUp = hl2 + mult * atr;
        const basicDn = hl2 - mult * atr;
        const prevClose = i > 0 ? candles[i - 1]!.close : candles[i]!.close;
        upperBand = basicUp < upperBand || prevClose > upperBand ? basicUp : upperBand;
        lowerBand = basicDn > lowerBand || prevClose < lowerBand ? basicDn : lowerBand;
        if (candles[i]!.close > upperBand) inUp = true;
        else if (candles[i]!.close < lowerBand) inUp = false;
        const val = inUp ? lowerBand : upperBand;
        stPts.push({
          time: candles[i]!.time,
          value: val,
          color: inUp ? ind.color : ind.secondaryColor || "#F23645",
        });
      }
      baseOut.name = `Supertrend (${period}, ${mult})`;
      baseOut.plots.push({ key: "st", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data: stPts });
      baseOut.latestReadout = stPts.length ? stPts[stPts.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "ichimoku": {
      const cLen = Math.round(p["conv"] ?? 9);
      const bLen = Math.round(p["base"] ?? 26);
      const sLen = Math.round(p["spanB"] ?? 52);
      const midHL = (idx: number, len: number) => {
        if (idx < len - 1) return null;
        let hi = -Infinity;
        let lo = Infinity;
        for (let k = idx - len + 1; k <= idx; k++) {
          hi = Math.max(hi, candles[k]!.high);
          lo = Math.min(lo, candles[k]!.low);
        }
        return (hi + lo) / 2;
      };
      const tenkan = candles.map((_, i) => midHL(i, cLen));
      const kijun = candles.map((_, i) => midHL(i, bLen));
      const spanA = candles.map((_, i) => (tenkan[i] !== null && kijun[i] !== null ? (tenkan[i]! + kijun[i]!) / 2 : null));
      const spanB = candles.map((_, i) => midHL(i, sLen));
      baseOut.plots.push(
        { key: "tenkan", label: "Tenkan", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, tenkan) },
        { key: "kijun", label: "Kijun", kind: "line", color: ind.secondaryColor || "#E91E63", lineWidth: 1, data: zipTimed(candles, kijun) },
        { key: "spanA", label: "Span A", kind: "line", color: "rgba(8,153,129,0.7)", lineWidth: 1, data: zipTimed(candles, spanA) },
        { key: "spanB", label: "Span B", kind: "line", color: "rgba(242,54,69,0.7)", lineWidth: 1, data: zipTimed(candles, spanB) },
      );
      baseOut.latestReadout = kijun[kijun.length - 1] ? kijun[kijun.length - 1]!.toFixed(4) : "—";
      break;
    }
    case "psar": {
      const step = p["step"] ?? 0.02;
      const maxAf = p["max"] ?? 0.2;
      if (candles.length < 2) break;
      const pts: TimedValue[] = [];
      let bull = candles[1]!.close >= candles[0]!.close;
      let sar = bull ? candles[0]!.low : candles[0]!.high;
      let ep = bull ? candles[1]!.high : candles[1]!.low;
      let af = step;
      for (let i = 1; i < candles.length; i++) {
        const c = candles[i]!;
        sar = sar + af * (ep - sar);
        if (bull) {
          if (c.low < sar) {
            bull = false;
            sar = ep;
            ep = c.low;
            af = step;
          } else if (c.high > ep) {
            ep = c.high;
            af = Math.min(maxAf, af + step);
          }
        } else {
          if (c.high > sar) {
            bull = true;
            sar = ep;
            ep = c.high;
            af = step;
          } else if (c.low < ep) {
            ep = c.low;
            af = Math.min(maxAf, af + step);
          }
        }
        pts.push({ time: c.time, value: sar });
      }
      baseOut.plots.push({ key: "psar", label: "SAR", kind: "dots", color: ind.color, lineWidth: 2, data: pts });
      baseOut.latestReadout = pts.length ? pts[pts.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "rsi": {
      const period = Math.max(2, Math.round(p["period"] ?? 14));
      const data = zipTimed(candles, arrayRSI(closes, period));
      baseOut.name = `RSI (${period})`;
      baseOut.plots.push({ key: "rsi", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(2) : "—";
      break;
    }
    case "macd": {
      const fast = Math.round(p["fast"] ?? 12);
      const slow = Math.round(p["slow"] ?? 26);
      const sigP = Math.round(p["signal"] ?? 9);
      const eF = arrayEMA(closes, fast);
      const eS = arrayEMA(closes, slow);
      const macdRaw = candles.map((_, i) => (eF[i] !== null && eS[i] !== null ? eF[i]! - eS[i]! : null));
      const validMacd = macdRaw.filter((v): v is number => v !== null);
      const sigRaw = arrayEMA(validMacd, sigP);
      const sigAligned: (number | null)[] = new Array(candles.length).fill(null);
      let k = 0;
      for (let i = 0; i < candles.length; i++) {
        if (macdRaw[i] !== null) {
          sigAligned[i] = sigRaw[k++] ?? null;
        }
      }
      const histData: TimedValue[] = [];
      for (let i = 0; i < candles.length; i++) {
        if (macdRaw[i] !== null && sigAligned[i] !== null) {
          const h = macdRaw[i]! - sigAligned[i]!;
          histData.push({
            time: candles[i]!.time,
            value: h,
            color: h >= 0 ? "rgba(8,153,129,0.55)" : "rgba(242,54,69,0.55)",
          });
        }
      }
      const mData = zipTimed(candles, macdRaw);
      const sData = zipTimed(candles, sigAligned);
      baseOut.name = `MACD (${fast},${slow},${sigP})`;
      baseOut.plots.push(
        { key: "hist", label: "Histogram", kind: "histogram", color: "#089981", lineWidth: 1, data: histData },
        { key: "macd", label: "MACD", kind: "line", color: ind.color, lineWidth: 2, data: mData },
        { key: "signal", label: "Signal", kind: "line", color: ind.secondaryColor || "#FF6D00", lineWidth: 1, data: sData },
      );
      baseOut.latestReadout = mData.length ? mData[mData.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "stoch": {
      const kLen = Math.round(p["kPeriod"] ?? 14);
      const dLen = Math.round(p["dPeriod"] ?? 3);
      const smooth = Math.round(p["smooth"] ?? 3);
      const rawK: (number | null)[] = candles.map((c, i) => {
        if (i < kLen - 1) return null;
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = i - kLen + 1; j <= i; j++) {
          hi = Math.max(hi, candles[j]!.high);
          lo = Math.min(lo, candles[j]!.low);
        }
        return hi === lo ? 50 : ((c.close - lo) / (hi - lo)) * 100;
      });
      const validK = rawK.map((v) => v ?? 50);
      const kSmoothed = arraySMA(validK, smooth).map((v, i) => (rawK[i] !== null ? v : null));
      const dSmoothed = arraySMA(kSmoothed.map((v) => v ?? 50), dLen).map((v, i) => (kSmoothed[i] !== null ? v : null));
      const kd = zipTimed(candles, kSmoothed);
      const dd = zipTimed(candles, dSmoothed);
      baseOut.name = `Stoch (${kLen},${dLen},${smooth})`;
      baseOut.plots.push(
        { key: "k", label: "%K", kind: "line", color: ind.color, lineWidth: 2, data: kd },
        { key: "d", label: "%D", kind: "line", color: ind.secondaryColor || "#FF6D00", lineWidth: 1, data: dd },
      );
      baseOut.latestReadout = kd.length ? `${kd[kd.length - 1]!.value.toFixed(1)}%` : "—";
      break;
    }
    case "cci": {
      const period = Math.round(p["period"] ?? 20);
      const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
      const sma = arraySMA(tp, period);
      const cci: (number | null)[] = tp.map((v, i) => {
        if (sma[i] === null) return null;
        let dev = 0;
        for (let j = i - period + 1; j <= i; j++) dev += Math.abs(tp[j]! - sma[i]!);
        const meanDev = dev / period;
        return meanDev === 0 ? 0 : (v - sma[i]!) / (0.015 * meanDev);
      });
      const data = zipTimed(candles, cci);
      baseOut.name = `CCI (${period})`;
      baseOut.plots.push({ key: "cci", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(1) : "—";
      break;
    }
    case "momentum": {
      const period = Math.round(p["period"] ?? 10);
      const mom = closes.map((c, i) => (i >= period ? c - closes[i - period]! : null));
      const data = zipTimed(candles, mom);
      baseOut.name = `Momentum (${period})`;
      baseOut.plots.push({ key: "mom", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "williamsR": {
      const period = Math.round(p["period"] ?? 14);
      const wr = candles.map((c, i) => {
        if (i < period - 1) return null;
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = i - period + 1; j <= i; j++) {
          hi = Math.max(hi, candles[j]!.high);
          lo = Math.min(lo, candles[j]!.low);
        }
        return hi === lo ? -50 : ((hi - c.close) / (hi - lo)) * -100;
      });
      const data = zipTimed(candles, wr);
      baseOut.name = `Williams %R (${period})`;
      baseOut.plots.push({ key: "wr", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(1) : "—";
      break;
    }
    case "roc": {
      const period = Math.round(p["period"] ?? 9);
      const roc = closes.map((c, i) => (i >= period && closes[i - period]! !== 0 ? ((c - closes[i - period]!) / closes[i - period]!) * 100 : null));
      const data = zipTimed(candles, roc);
      baseOut.name = `ROC (${period})`;
      baseOut.plots.push({ key: "roc", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? `${data[data.length - 1]!.value.toFixed(2)}%` : "—";
      break;
    }
    case "obv": {
      let running = 0;
      const obv: TimedValue[] = candles.map((c, i) => {
        if (i > 0) {
          if (c.close > candles[i - 1]!.close) running += c.volume ?? 1;
          else if (c.close < candles[i - 1]!.close) running -= c.volume ?? 1;
        }
        return { time: c.time, value: running };
      });
      baseOut.plots.push({ key: "obv", label: "OBV", kind: "line", color: ind.color, lineWidth: 2, data: obv });
      baseOut.latestReadout = obv.length ? obv[obv.length - 1]!.value.toLocaleString() : "—";
      break;
    }
    case "vwap": {
      let pv = 0;
      let vv = 0;
      let lastDay = "";
      const pts: TimedValue[] = candles.map((c) => {
        const day = new Date(c.time * 1000).toISOString().slice(0, 10);
        if (day !== lastDay) {
          pv = 0;
          vv = 0;
          lastDay = day;
        }
        const tp = (c.high + c.low + c.close) / 3;
        const v = c.volume && c.volume > 0 ? c.volume : 1;
        pv += tp * v;
        vv += v;
        return { time: c.time, value: pv / vv };
      });
      baseOut.plots.push({ key: "vwap", label: "VWAP", kind: "line", color: ind.color, lineWidth: 2, data: pts });
      baseOut.latestReadout = pts.length ? pts[pts.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "volumeProfile": {
      const rows = Math.max(8, Math.min(48, Math.round(p["rows"] ?? 24)));
      const slice = candles.slice(-250);
      let hi = -Infinity;
      let lo = Infinity;
      for (const c of slice) {
        hi = Math.max(hi, c.high);
        lo = Math.min(lo, c.low);
      }
      if (hi > lo) {
        const step = (hi - lo) / rows;
        const bins = Array.from({ length: rows }, (_, i) => ({
          priceMid: lo + (i + 0.5) * step,
          buyVol: 0,
          sellVol: 0,
        }));
        for (const c of slice) {
          const binIdx = Math.min(rows - 1, Math.max(0, Math.floor((c.close - lo) / step)));
          const vol = c.volume ?? 1;
          if (c.close >= c.open) bins[binIdx]!.buyVol += vol;
          else bins[binIdx]!.sellVol += vol;
        }
        baseOut.volumeProfile = bins;
        const poc = bins.reduce((a, b) => (b.buyVol + b.sellVol > a.buyVol + a.sellVol ? b : a), bins[0]!);
        baseOut.latestReadout = `POC ${poc.priceMid.toFixed(2)}`;
      }
      break;
    }
    case "mfi": {
      const period = Math.round(p["period"] ?? 14);
      const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
      const mfi: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period; i < candles.length; i++) {
        let pos = 0;
        let neg = 0;
        for (let j = i - period + 1; j <= i; j++) {
          const mf = tp[j]! * (candles[j]!.volume ?? 1);
          if (tp[j]! >= tp[j - 1]!) pos += mf;
          else neg += mf;
        }
        mfi[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
      }
      const data = zipTimed(candles, mfi);
      baseOut.name = `MFI (${period})`;
      baseOut.plots.push({ key: "mfi", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(1) : "—";
      break;
    }
    case "bb": {
      const period = Math.round(p["period"] ?? 20);
      const mult = p["mult"] ?? 2;
      const mid = arraySMA(closes, period);
      const upper: (number | null)[] = new Array(candles.length).fill(null);
      const lower: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period - 1; i < candles.length; i++) {
        const m = mid[i]!;
        let sq = 0;
        for (let j = i - period + 1; j <= i; j++) sq += (closes[j]! - m) ** 2;
        const std = Math.sqrt(sq / period);
        upper[i] = m + mult * std;
        lower[i] = m - mult * std;
      }
      baseOut.name = `BB (${period}, ${mult})`;
      baseOut.plots.push(
        { key: "bbU", label: "Upper", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, upper) },
        { key: "bbM", label: "Basis", kind: "line", color: "#FF9800", lineWidth: 1, data: zipTimed(candles, mid) },
        { key: "bbL", label: "Lower", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, lower) },
      );
      baseOut.latestReadout = mid[mid.length - 1] ? mid[mid.length - 1]!.toFixed(4) : "—";
      break;
    }
    case "atr": {
      const period = Math.round(p["period"] ?? 14);
      const data = zipTimed(candles, arrayATR(candles, period));
      baseOut.name = `ATR (${period})`;
      baseOut.plots.push({ key: "atr", label: baseOut.name, kind: "line", color: ind.color, lineWidth: 2, data });
      baseOut.latestReadout = data.length ? data[data.length - 1]!.value.toFixed(4) : "—";
      break;
    }
    case "keltner": {
      const period = Math.round(p["period"] ?? 20);
      const mult = p["mult"] ?? 2;
      const mid = arrayEMA(closes, period);
      const atr = arrayATR(candles, period);
      const up = candles.map((_, i) => (mid[i] !== null && atr[i] !== null ? mid[i]! + mult * atr[i]! : null));
      const dn = candles.map((_, i) => (mid[i] !== null && atr[i] !== null ? mid[i]! - mult * atr[i]! : null));
      baseOut.name = `KC (${period}, ${mult})`;
      baseOut.plots.push(
        { key: "kcU", label: "Upper", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, up) },
        { key: "kcM", label: "EMA", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, mid) },
        { key: "kcL", label: "Lower", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, dn) },
      );
      baseOut.latestReadout = mid[mid.length - 1] ? mid[mid.length - 1]!.toFixed(4) : "—";
      break;
    }
    case "donchian": {
      const period = Math.round(p["period"] ?? 20);
      const up: (number | null)[] = new Array(candles.length).fill(null);
      const dn: (number | null)[] = new Array(candles.length).fill(null);
      const mid: (number | null)[] = new Array(candles.length).fill(null);
      for (let i = period - 1; i < candles.length; i++) {
        let hi = -Infinity;
        let lo = Infinity;
        for (let j = i - period + 1; j <= i; j++) {
          hi = Math.max(hi, candles[j]!.high);
          lo = Math.min(lo, candles[j]!.low);
        }
        up[i] = hi;
        dn[i] = lo;
        mid[i] = (hi + lo) / 2;
      }
      baseOut.name = `DC (${period})`;
      baseOut.plots.push(
        { key: "dcU", label: "Upper", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, up) },
        { key: "dcM", label: "Mid", kind: "line", color: "#FF9800", lineWidth: 1, data: zipTimed(candles, mid) },
        { key: "dcL", label: "Lower", kind: "line", color: ind.color, lineWidth: 1, data: zipTimed(candles, dn) },
      );
      baseOut.latestReadout = mid[mid.length - 1] ? mid[mid.length - 1]!.toFixed(4) : "—";
      break;
    }
    case "pivots": {
      const ref = candles.slice(-2)[0] ?? candles[candles.length - 1]!;
      const pivot = (ref.high + ref.low + ref.close) / 3;
      const r1 = 2 * pivot - ref.low;
      const s1 = 2 * pivot - ref.high;
      const r2 = pivot + (ref.high - ref.low);
      const s2 = pivot - (ref.high - ref.low);
      baseOut.horizontalLevels = [
        { price: r2, color: "#F23645", title: "R2" },
        { price: r1, color: "#F23645", title: "R1" },
        { price: pivot, color: "#FF9800", title: "P" },
        { price: s1, color: "#089981", title: "S1" },
        { price: s2, color: "#089981", title: "S2" },
      ];
      baseOut.latestReadout = `P: ${pivot.toFixed(3)}`;
      break;
    }
    case "autoFib": {
      const lookback = Math.min(candles.length, Math.round(p["lookback"] ?? 120));
      const slice = candles.slice(-lookback);
      let hi = -Infinity;
      let lo = Infinity;
      for (const c of slice) {
        hi = Math.max(hi, c.high);
        lo = Math.min(lo, c.low);
      }
      const span = hi - lo;
      baseOut.horizontalLevels = [
        { price: hi, color: "#787B86", title: "Fib 1.0" },
        { price: lo + span * 0.786, color: "#2962FF", title: "Fib 0.786" },
        { price: lo + span * 0.618, color: "#089981", title: "Fib 0.618" },
        { price: lo + span * 0.5, color: "#FF9800", title: "Fib 0.5" },
        { price: lo + span * 0.382, color: "#2962FF", title: "Fib 0.382" },
        { price: lo, color: "#787B86", title: "Fib 0.0" },
      ];
      baseOut.latestReadout = `${lo.toFixed(2)} – ${hi.toFixed(2)}`;
      break;
    }
    case "supportResistance": {
      const lookback = Math.min(candles.length, Math.round(p["lookback"] ?? 100));
      const slice = candles.slice(-lookback);
      const levels: { price: number; color: string; title: string }[] = [];
      for (let i = 3; i < slice.length - 3; i++) {
        const cur = slice[i]!;
        if (
          cur.high >= slice[i - 1]!.high &&
          cur.high >= slice[i - 2]!.high &&
          cur.high >= slice[i + 1]!.high &&
          cur.high >= slice[i + 2]!.high
        ) {
          levels.push({ price: cur.high, color: "#F23645", title: "Res" });
        }
        if (
          cur.low <= slice[i - 1]!.low &&
          cur.low <= slice[i - 2]!.low &&
          cur.low <= slice[i + 1]!.low &&
          cur.low <= slice[i + 2]!.low
        ) {
          levels.push({ price: cur.low, color: "#089981", title: "Sup" });
        }
      }
      baseOut.horizontalLevels = levels.slice(-6);
      baseOut.latestReadout = `${baseOut.horizontalLevels.length} zones`;
      break;
    }
    default:
      break;
  }

  return baseOut;
}

/**
 * Safe Mathematical Formula Evaluator for Independent DFX Custom Study Expressions.
 * Does NOT evaluate arbitrary JS and does NOT falsely claim TradingView Pine Script syntax.
 * Supports: open, high, low, close, volume, +, -, *, /, (), sma(s,n), ema(s,n), rsi(s,n)
 */
export function evaluateCustomStudyExpression(
  expr: string,
  candles: CandleBar[],
): { ok: boolean; values: TimedValue[]; error?: string } {
  const clean = expr.trim();
  if (!clean) return { ok: false, values: [], error: "Expression cannot be empty." };
  if (candles.length === 0) return { ok: false, values: [], error: "No candle data loaded." };

  const seriesMap: Record<string, number[]> = {
    open: candles.map((c) => c.open),
    high: candles.map((c) => c.high),
    low: candles.map((c) => c.low),
    close: candles.map((c) => c.close),
    volume: candles.map((c) => c.volume ?? 0),
  };

  try {
    const ast = parseExpr(tokenizeExpr(clean));
    const arr = evalAst(ast, seriesMap, candles.length);
    const out: TimedValue[] = [];
    for (let i = 0; i < candles.length; i++) {
      const v = arr[i];
      if (v !== null && v !== undefined && Number.isFinite(v)) {
        out.push({ time: candles[i]!.time, value: v });
      }
    }
    return { ok: true, values: out };
  } catch (err) {
    return {
      ok: false,
      values: [],
      error: err instanceof Error ? err.message : "Invalid mathematical formula.",
    };
  }
}

type Tok = { type: "num" | "id" | "op"; val: string };
function tokenizeExpr(s: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j]!)) j++;
      toks.push({ type: "num", val: s.slice(i, j) });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j]!)) j++;
      toks.push({ type: "id", val: s.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    if ("+-*/(),".includes(ch)) {
      toks.push({ type: "op", val: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported character '${ch}' in formula.`);
  }
  return toks;
}

type AstNode =
  | { kind: "num"; v: number }
  | { kind: "var"; name: string }
  | { kind: "call"; fn: string; args: AstNode[] }
  | { kind: "bin"; op: string; l: AstNode; r: AstNode };

function parseExpr(toks: Tok[]): AstNode {
  let pos = 0;
  const peek = () => toks[pos];
  const consume = () => toks[pos++];

  function parseAdd(): AstNode {
    let left = parseMul();
    while (peek()?.type === "op" && (peek()!.val === "+" || peek()!.val === "-")) {
      const op = consume()!.val;
      left = { kind: "bin", op, l: left, r: parseMul() };
    }
    return left;
  }

  function parseMul(): AstNode {
    let left = parsePrimary();
    while (peek()?.type === "op" && (peek()!.val === "*" || peek()!.val === "/")) {
      const op = consume()!.val;
      left = { kind: "bin", op, l: left, r: parsePrimary() };
    }
    return left;
  }

  function parsePrimary(): AstNode {
    const t = consume();
    if (!t) throw new Error("Unexpected end of expression.");
    if (t.type === "op" && t.val === "(") {
      const inside = parseAdd();
      const close = consume();
      if (close?.val !== ")") throw new Error("Missing closing parenthesis ')'.");
      return inside;
    }
    if (t.type === "num") {
      const n = Number(t.val);
      if (!Number.isFinite(n)) throw new Error(`Invalid number '${t.val}'.`);
      return { kind: "num", v: n };
    }
    if (t.type === "id") {
      if (peek()?.type === "op" && peek()!.val === "(") {
        consume();
        const args: AstNode[] = [];
        if (peek()?.val !== ")") {
          args.push(parseAdd());
          while (peek()?.val === ",") {
            consume();
            args.push(parseAdd());
          }
        }
        const close = consume();
        if (close?.val !== ")") throw new Error(`Expected ')' after ${t.val} arguments.`);
        return { kind: "call", fn: t.val, args };
      }
      return { kind: "var", name: t.val };
    }
    throw new Error(`Unexpected token '${t.val}'.`);
  }

  const root = parseAdd();
  if (pos < toks.length) throw new Error(`Unexpected token '${toks[pos]!.val}'.`);
  return root;
}

function evalAst(node: AstNode, env: Record<string, number[]>, len: number): (number | null)[] {
  if (node.kind === "num") return new Array(len).fill(node.v);
  if (node.kind === "var") {
    const s = env[node.name];
    if (!s) throw new Error(`Unknown series variable '${node.name}'. Use open, high, low, close, or volume.`);
    return s;
  }
  if (node.kind === "bin") {
    const l = evalAst(node.l, env, len);
    const r = evalAst(node.r, env, len);
    return l.map((lv, i) => {
      const rv = r[i];
      if (lv === null || lv === undefined || rv === null || rv === undefined) return null;
      if (node.op === "+") return lv + rv;
      if (node.op === "-") return lv - rv;
      if (node.op === "*") return lv * rv;
      return rv === 0 ? null : lv / rv;
    });
  }

  // Supported indicator functions
  const arg0 = node.args[0] ? evalAst(node.args[0], env, len).map((v) => v ?? 0) : env["close"]!;
  const arg1Val = node.args[1]?.kind === "num" ? Math.max(1, Math.round(node.args[1].v)) : 14;
  if (node.fn === "sma") return arraySMA(arg0, arg1Val);
  if (node.fn === "ema") return arrayEMA(arg0, arg1Val);
  if (node.fn === "wma") return arrayWMA(arg0, arg1Val);
  if (node.fn === "rsi") return arrayRSI(arg0, arg1Val);
  if (node.fn === "highest") {
    return arg0.map((_, i) => (i < arg1Val - 1 ? null : Math.max(...arg0.slice(i - arg1Val + 1, i + 1))));
  }
  if (node.fn === "lowest") {
    return arg0.map((_, i) => (i < arg1Val - 1 ? null : Math.min(...arg0.slice(i - arg1Val + 1, i + 1))));
  }
  throw new Error(`Unsupported function '${node.fn}'. Supported: sma, ema, wma, rsi, highest, lowest.`);
}
