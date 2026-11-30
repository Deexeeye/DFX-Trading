import type { CandleBar } from "@/components/dfx/backtest-live/types";
import type { SuperchartChartType } from "@/components/dfx/superchart/types";

/**
 * Computes ATR(14) mean for adaptive Renko / Kagi / Point & Figure brick thresholds.
 */
function calcDefaultBrickSize(candles: CandleBar[]): number {
  if (candles.length < 2) return 1;
  let sumTr = 0;
  const count = Math.min(candles.length - 1, 50);
  const start = candles.length - count;
  for (let i = start; i < candles.length; i++) {
    const c = candles[i]!;
    const p = candles[i - 1]!;
    sumTr += Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close));
  }
  const avg = sumTr / count;
  return avg > 0 ? avg : Math.max(1e-5, candles[0]!.close * 0.002);
}

/** Ensures strictly ascending unique timestamps (required by lightweight-charts) */
function normalizeTimes(bars: CandleBar[]): CandleBar[] {
  const out: CandleBar[] = [];
  let prevTime = -Infinity;
  for (const b of bars) {
    const nextTime = b.time <= prevTime ? prevTime + 1 : b.time;
    prevTime = nextTime;
    out.push({ ...b, time: nextTime });
  }
  return out;
}

export function toHeikinAshi(candles: CandleBar[]): CandleBar[] {
  if (candles.length === 0) return [];
  const out: CandleBar[] = [];
  for (let i = 0; i < candles.length; i++) {
    const cur = candles[i]!;
    const haClose = (cur.open + cur.high + cur.low + cur.close) / 4;
    const prev = out[i - 1];
    const haOpen = prev ? (prev.open + prev.close) / 2 : (cur.open + cur.close) / 2;
    const haHigh = Math.max(cur.high, haOpen, haClose);
    const haLow = Math.min(cur.low, haOpen, haClose);
    out.push({
      time: cur.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      ...(cur.volume !== undefined ? { volume: cur.volume } : {}),
    });
  }
  return out;
}

export function toRenko(candles: CandleBar[], brickSize?: number): CandleBar[] {
  if (candles.length === 0) return [];
  const brick = brickSize && brickSize > 0 ? brickSize : calcDefaultBrickSize(candles);
  const out: CandleBar[] = [];
  let basePrice = Math.floor(candles[0]!.close / brick) * brick;

  for (const c of candles) {
    let diff = c.close - basePrice;
    while (Math.abs(diff) >= brick) {
      const dir = diff > 0 ? 1 : -1;
      const open = basePrice;
      const close = basePrice + dir * brick;
      out.push({
        time: c.time,
        open,
        high: Math.max(open, close),
        low: Math.min(open, close),
        close,
        volume: c.volume ?? 0,
      });
      basePrice = close;
      diff = c.close - basePrice;
    }
  }
  return normalizeTimes(out.length > 0 ? out : candles);
}

export function toKagi(candles: CandleBar[], reversalAmount?: number): CandleBar[] {
  if (candles.length === 0) return [];
  const rev = reversalAmount && reversalAmount > 0 ? reversalAmount : calcDefaultBrickSize(candles) * 1.5;
  const out: CandleBar[] = [];

  let dir = 1;
  let lineStart = candles[0]!.close;
  let extreme = candles[0]!.close;

  for (let i = 1; i < candles.length; i++) {
    const price = candles[i]!.close;
    if (dir === 1) {
      if (price > extreme) {
        extreme = price;
      } else if (extreme - price >= rev) {
        out.push({
          time: candles[i]!.time,
          open: lineStart,
          high: Math.max(lineStart, extreme),
          low: Math.min(lineStart, extreme),
          close: extreme,
          volume: candles[i]!.volume ?? 0,
        });
        lineStart = extreme;
        extreme = price;
        dir = -1;
      }
    } else {
      if (price < extreme) {
        extreme = price;
      } else if (price - extreme >= rev) {
        out.push({
          time: candles[i]!.time,
          open: lineStart,
          high: Math.max(lineStart, extreme),
          low: Math.min(lineStart, extreme),
          close: extreme,
          volume: candles[i]!.volume ?? 0,
        });
        lineStart = extreme;
        extreme = price;
        dir = 1;
      }
    }
  }
  out.push({
    time: candles[candles.length - 1]!.time,
    open: lineStart,
    high: Math.max(lineStart, extreme),
    low: Math.min(lineStart, extreme),
    close: extreme,
  });
  return normalizeTimes(out);
}

export function toLineBreak(candles: CandleBar[], lines = 3): CandleBar[] {
  if (candles.length === 0) return [];
  const blocks: CandleBar[] = [];
  const first = candles[0]!;
  blocks.push({
    time: first.time,
    open: first.open,
    high: Math.max(first.open, first.close),
    low: Math.min(first.open, first.close),
    close: first.close,
  });

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i]!;
    const last = blocks[blocks.length - 1]!;
    const recent = blocks.slice(-lines);
    const maxH = Math.max(...recent.map((b) => Math.max(b.open, b.close)));
    const minL = Math.min(...recent.map((b) => Math.min(b.open, b.close)));

    if (c.close > maxH) {
      blocks.push({
        time: c.time,
        open: Math.max(last.open, last.close),
        high: c.close,
        low: Math.max(last.open, last.close),
        close: c.close,
      });
    } else if (c.close < minL) {
      blocks.push({
        time: c.time,
        open: Math.min(last.open, last.close),
        high: Math.min(last.open, last.close),
        low: c.close,
        close: c.close,
      });
    }
  }
  return normalizeTimes(blocks);
}

export function toPointAndFigure(candles: CandleBar[], boxSize?: number, reversalBoxes = 3): CandleBar[] {
  if (candles.length === 0) return [];
  const box = boxSize && boxSize > 0 ? boxSize : calcDefaultBrickSize(candles);
  const cols: CandleBar[] = [];

  let dir: 1 | -1 = candles[0]!.close >= candles[0]!.open ? 1 : -1;
  let colOpen = Math.round(candles[0]!.close / box) * box;
  let colExtreme = colOpen;

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i]!;
    if (dir === 1) {
      const topBox = Math.floor(c.high / box) * box;
      const revTarget = colExtreme - reversalBoxes * box;
      if (topBox >= colExtreme + box) {
        colExtreme = topBox;
      } else if (c.low <= revTarget) {
        cols.push({
          time: c.time,
          open: colOpen,
          high: colExtreme,
          low: colOpen,
          close: colExtreme,
        });
        dir = -1;
        colOpen = colExtreme - box;
        colExtreme = Math.ceil(c.low / box) * box;
      }
    } else {
      const botBox = Math.ceil(c.low / box) * box;
      const revTarget = colExtreme + reversalBoxes * box;
      if (botBox <= colExtreme - box) {
        colExtreme = botBox;
      } else if (c.high >= revTarget) {
        cols.push({
          time: c.time,
          open: colOpen,
          high: colOpen,
          low: colExtreme,
          close: colExtreme,
        });
        dir = 1;
        colOpen = colExtreme + box;
        colExtreme = Math.floor(c.high / box) * box;
      }
    }
  }
  cols.push({
    time: candles[candles.length - 1]!.time,
    open: colOpen,
    high: Math.max(colOpen, colExtreme),
    low: Math.min(colOpen, colExtreme),
    close: colExtreme,
  });
  return normalizeTimes(cols);
}

export function toRangeBars(candles: CandleBar[], rangeSize?: number): CandleBar[] {
  if (candles.length === 0) return [];
  const range = rangeSize && rangeSize > 0 ? rangeSize : calcDefaultBrickSize(candles) * 1.2;
  const out: CandleBar[] = [];

  let curOpen = candles[0]!.open;
  let curHigh = curOpen;
  let curLow = curOpen;
  let curVol = 0;

  for (const c of candles) {
    curVol += c.volume ?? 0;
    const pts = [c.open, c.close >= c.open ? c.low : c.high, c.close >= c.open ? c.high : c.low, c.close];
    for (const p of pts) {
      curHigh = Math.max(curHigh, p);
      curLow = Math.min(curLow, p);
      while (curHigh - curLow >= range) {
        const up = p >= curOpen;
        const barClose = up ? curLow + range : curHigh - range;
        out.push({
          time: c.time,
          open: curOpen,
          high: up ? barClose : curHigh,
          low: up ? curLow : barClose,
          close: barClose,
          volume: curVol,
        });
        curOpen = barClose;
        curHigh = Math.max(barClose, p);
        curLow = Math.min(barClose, p);
        curVol = 0;
      }
    }
  }
  if (out.length === 0) return candles;
  return normalizeTimes(out);
}

export function transformCandlesByType(candles: CandleBar[], chartType: SuperchartChartType): CandleBar[] {
  switch (chartType) {
    case "heikinAshi":
      return toHeikinAshi(candles);
    case "renko":
      return toRenko(candles);
    case "kagi":
      return toKagi(candles);
    case "lineBreak":
      return toLineBreak(candles);
    case "pointFigure":
      return toPointAndFigure(candles);
    case "rangeBars":
      return toRangeBars(candles);
    default:
      return candles;
  }
}
