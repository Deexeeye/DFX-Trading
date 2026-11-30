import type { CandleBar } from "@/components/dfx/backtest-live/types";
import { arrayATR, arrayEMA, arrayRSI, arraySMA } from "./indicators-engine";

export type StrategyPresetId = "ema_cross" | "rsi_mean_reversion" | "supertrend_trend" | "bb_breakout";

export interface BacktestStrategyTrade {
  id: string;
  side: "LONG" | "SHORT";
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  pnlUsd: number;
  pnlPct: number;
}

export interface StrategyTestReport {
  strategyName: string;
  initialCapital: number;
  netProfit: number;
  netProfitPct: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  profitFactor: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  trades: BacktestStrategyTrade[];
}

export function runHistoricalStrategyTest(params: {
  candles: CandleBar[];
  strategyId: StrategyPresetId;
  initialCapital?: number;
  positionPct?: number;
}): StrategyTestReport {
  const { candles, strategyId, initialCapital = 10000, positionPct = 10 } = params;
  const names: Record<StrategyPresetId, string> = {
    ema_cross: "EMA (9 / 21) Trend Crossover",
    rsi_mean_reversion: "RSI (14) 30/70 Mean Reversion",
    supertrend_trend: "ATR Supertrend Breakout",
    bb_breakout: "Bollinger (20, 2) Mean Cross",
  };

  if (candles.length < 30) {
    return {
      strategyName: names[strategyId],
      initialCapital,
      netProfit: 0,
      netProfitPct: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      profitFactor: 0,
      maxDrawdown: 0,
      maxDrawdownPct: 0,
      trades: [],
    };
  }

  const closes = candles.map((c) => c.close);
  const emaFast = arrayEMA(closes, 9);
  const emaSlow = arrayEMA(closes, 21);
  const rsi14 = arrayRSI(closes, 14);
  const sma20 = arraySMA(closes, 20);
  const atr14 = arrayATR(candles, 14);

  const trades: BacktestStrategyTrade[] = [];
  let equity = initialCapital;
  let peak = initialCapital;
  let maxDd = 0;
  let maxDdPct = 0;

  let openPos: { side: "LONG" | "SHORT"; price: number; time: number; qtyUsd: number } | null = null;

  const closeOpen = (exitBar: CandleBar) => {
    if (!openPos) return;
    const rawPct =
      openPos.side === "LONG"
        ? (exitBar.close - openPos.price) / openPos.price
        : (openPos.price - exitBar.close) / openPos.price;
    const pnlUsd = openPos.qtyUsd * rawPct;
    equity += pnlUsd;
    if (equity > peak) peak = equity;
    const dd = peak - equity;
    if (dd > maxDd) {
      maxDd = dd;
      maxDdPct = peak > 0 ? (dd / peak) * 100 : 0;
    }
    trades.push({
      id: `${openPos.time}-${exitBar.time}`,
      side: openPos.side,
      entryTime: openPos.time,
      exitTime: exitBar.time,
      entryPrice: openPos.price,
      exitPrice: exitBar.close,
      pnlUsd: Math.round(pnlUsd * 100) / 100,
      pnlPct: Math.round(rawPct * 10000) / 100,
    });
    openPos = null;
  };

  for (let i = 22; i < candles.length; i++) {
    const bar = candles[i]!;
    let signal: "LONG" | "SHORT" | null = null;

    if (strategyId === "ema_cross") {
      if (emaFast[i] !== null && emaSlow[i] !== null && emaFast[i - 1] !== null && emaSlow[i - 1] !== null) {
        if (emaFast[i - 1]! <= emaSlow[i - 1]! && emaFast[i]! > emaSlow[i]!) signal = "LONG";
        else if (emaFast[i - 1]! >= emaSlow[i - 1]! && emaFast[i]! < emaSlow[i]!) signal = "SHORT";
      }
    } else if (strategyId === "rsi_mean_reversion") {
      if (rsi14[i] !== null && rsi14[i - 1] !== null) {
        if (rsi14[i - 1]! <= 30 && rsi14[i]! > 30) signal = "LONG";
        else if (rsi14[i - 1]! >= 70 && rsi14[i]! < 70) signal = "SHORT";
      }
    } else if (strategyId === "supertrend_trend") {
      const m = sma20[i];
      const a = atr14[i];
      if (m !== null && a !== null && m !== undefined && a !== undefined) {
        if (bar.close > m + a * 0.8) signal = "LONG";
        else if (bar.close < m - a * 0.8) signal = "SHORT";
      }
    } else if (strategyId === "bb_breakout") {
      const m = sma20[i];
      const prevM = sma20[i - 1];
      if (m !== null && prevM !== null && m !== undefined && prevM !== undefined) {
        if (candles[i - 1]!.close <= prevM && bar.close > m) signal = "LONG";
        else if (candles[i - 1]!.close >= prevM && bar.close < m) signal = "SHORT";
      }
    }

    const currentPos = openPos as { side: "LONG" | "SHORT"; price: number; time: number; qtyUsd: number } | null;
    if (signal && currentPos?.side !== signal) {
      closeOpen(bar);
      openPos = {
        side: signal,
        price: bar.close,
        time: bar.time,
        qtyUsd: Math.max(100, (equity * positionPct) / 100),
      };
    }
  }

  const wins = trades.filter((t) => t.pnlUsd > 0);
  const losses = trades.filter((t) => t.pnlUsd < 0);
  const grossWin = wins.reduce((s, t) => s + t.pnlUsd, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnlUsd, 0));
  const netProfit = Math.round((equity - initialCapital) * 100) / 100;

  return {
    strategyName: names[strategyId],
    initialCapital,
    netProfit,
    netProfitPct: Math.round((netProfit / initialCapital) * 10000) / 100,
    totalTrades: trades.length,
    winningTrades: wins.length,
    losingTrades: losses.length,
    winRate: trades.length > 0 ? Math.round((wins.length / trades.length) * 1000) / 10 : 0,
    profitFactor: grossLoss > 0 ? Math.round((grossWin / grossLoss) * 100) / 100 : grossWin > 0 ? 99 : 0,
    maxDrawdown: Math.round(maxDd * 100) / 100,
    maxDrawdownPct: Math.round(maxDdPct * 100) / 100,
    trades: trades.reverse(),
  };
}
