import type { CandleBar } from "@/components/dfx/backtest-live/types";

export interface TimeValuePoint {
  time: number;
  value: number;
}

export function calcSMA(candles: CandleBar[], period: number): TimeValuePoint[] {
  if (candles.length < period) return [];
  const out: TimeValuePoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i]!.close;
    if (i >= period) sum -= candles[i - period]!.close;
    if (i >= period - 1) {
      out.push({ time: candles[i]!.time, value: sum / period });
    }
  }
  return out;
}

export function calcEMA(candles: CandleBar[], period: number): TimeValuePoint[] {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < period; i++) {
    ema += candles[i]!.close;
  }
  ema /= period;
  const out: TimeValuePoint[] = [{ time: candles[period - 1]!.time, value: ema }];
  for (let i = period; i < candles.length; i++) {
    ema = candles[i]!.close * k + ema * (1 - k);
    out.push({ time: candles[i]!.time, value: ema });
  }
  return out;
}

export function calcBollingerBands(
  candles: CandleBar[],
  period = 20,
  mult = 2,
): { upper: TimeValuePoint[]; middle: TimeValuePoint[]; lower: TimeValuePoint[] } {
  const upper: TimeValuePoint[] = [];
  const middle: TimeValuePoint[] = [];
  const lower: TimeValuePoint[] = [];
  if (candles.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j]!.close;
    const mean = sum / period;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j]!.close - mean;
      sq += diff * diff;
    }
    const std = Math.sqrt(sq / period);
    const t = candles[i]!.time;
    middle.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + mult * std });
    lower.push({ time: t, value: mean - mult * std });
  }
  return { upper, middle, lower };
}

export function calcVWAP(candles: CandleBar[]): TimeValuePoint[] {
  if (candles.length === 0) return [];
  const out: TimeValuePoint[] = [];
  let cumPV = 0;
  let cumV = 0;
  let lastDay = "";
  for (const c of candles) {
    const day = new Date(c.time * 1000).toISOString().slice(0, 10);
    if (day !== lastDay) {
      cumPV = 0;
      cumV = 0;
      lastDay = day;
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = c.volume && c.volume > 0 ? c.volume : 1;
    cumPV += typical * vol;
    cumV += vol;
    out.push({ time: c.time, value: cumPV / cumV });
  }
  return out;
}

export function calcRSI(candles: CandleBar[], period = 14): TimeValuePoint[] {
  if (candles.length <= period) return [];
  const out: TimeValuePoint[] = [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i]!.close - candles[i - 1]!.close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  const rs0 = avgLoss === 0 ? 100 : avgGain / avgLoss;
  out.push({ time: candles[period]!.time, value: avgLoss === 0 ? 100 : 100 - 100 / (1 + rs0) });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i]!.close - candles[i - 1]!.close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: candles[i]!.time, value: rsi });
  }
  return out;
}

export function calcMACD(
  candles: CandleBar[],
  fast = 12,
  slow = 26,
  signal = 9,
): { macd: TimeValuePoint[]; signal: TimeValuePoint[]; histogram: { time: number; value: number; color: string }[] } {
  const emaFast = calcEMA(candles, fast);
  const emaSlow = calcEMA(candles, slow);
  if (emaSlow.length === 0) return { macd: [], signal: [], histogram: [] };

  const fastMap = new Map<number, number>(emaFast.map((p) => [p.time, p.value]));
  const macdLine: TimeValuePoint[] = [];
  for (const s of emaSlow) {
    const fv = fastMap.get(s.time);
    if (fv !== undefined) {
      macdLine.push({ time: s.time, value: fv - s.value });
    }
  }
  if (macdLine.length < signal) return { macd: macdLine, signal: [], histogram: [] };

  const k = 2 / (signal + 1);
  let sig = 0;
  for (let i = 0; i < signal; i++) sig += macdLine[i]!.value;
  sig /= signal;

  const signalLine: TimeValuePoint[] = [{ time: macdLine[signal - 1]!.time, value: sig }];
  const histogram: { time: number; value: number; color: string }[] = [
    {
      time: macdLine[signal - 1]!.time,
      value: macdLine[signal - 1]!.value - sig,
      color: macdLine[signal - 1]!.value - sig >= 0 ? "rgba(8,153,129,0.6)" : "rgba(242,54,69,0.6)",
    },
  ];
  for (let i = signal; i < macdLine.length; i++) {
    sig = macdLine[i]!.value * k + sig * (1 - k);
    const t = macdLine[i]!.time;
    const h = macdLine[i]!.value - sig;
    signalLine.push({ time: t, value: sig });
    histogram.push({
      time: t,
      value: h,
      color: h >= 0 ? "rgba(8,153,129,0.6)" : "rgba(242,54,69,0.6)",
    });
  }
  return { macd: macdLine, signal: signalLine, histogram };
}

export function calcATR(candles: CandleBar[], period = 14): TimeValuePoint[] {
  if (candles.length <= period) return [];
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const cur = candles[i]!;
    const prev = candles[i - 1]!;
    const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
    trs.push(tr);
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const out: TimeValuePoint[] = [{ time: candles[period]!.time, value: atr }];
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]!) / period;
    out.push({ time: candles[i + 1]!.time, value: atr });
  }
  return out;
}
