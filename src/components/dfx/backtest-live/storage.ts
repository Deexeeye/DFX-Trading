import type {
  BacktestStats,
  CandleBar,
  ChartSettings,
  DrawingObject,
  ProviderConfig,
  SavedChartLayout,
  Timeframe,
  VirtualTrade,
} from "./types";
import {
  DEFAULT_CHART_SETTINGS,
  DEFAULT_WATCHLIST_CATALOG,
  resolveSymbolMeta,
} from "./types";
import { filterDrawingsByYearlyRetention } from "@/lib/market-data/rolling-retention";

const KEY_PREFIX = "dfx_backtest_live_v1";

function k(userId: string | undefined, suffix: string) {
  return `${KEY_PREFIX}_${userId || "guest"}_${suffix}`;
}

export function loadWatchlistSymbols(userId?: string): string[] {
  try {
    const raw = localStorage.getItem(k(userId, "watchlist"));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_WATCHLIST_CATALOG.map((s) => s.symbol);
}

export function saveWatchlistSymbols(symbols: string[], userId?: string) {
  try {
    localStorage.setItem(k(userId, "watchlist"), JSON.stringify(symbols));
  } catch {
    // ignore
  }
}

export function loadDrawings(userId?: string): { drawings: DrawingObject[]; prunedCount: number } {
  try {
    const raw = localStorage.getItem(k(userId, "drawings"));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const { kept, prunedCount } = filterDrawingsByYearlyRetention(parsed);
        if (prunedCount > 0) {
          localStorage.setItem(k(userId, "drawings"), JSON.stringify(kept));
        }
        return { drawings: kept, prunedCount };
      }
    }
  } catch {
    // ignore
  }
  return { drawings: [], prunedCount: 0 };
}

export function saveDrawings(drawings: DrawingObject[], userId?: string) {
  try {
    const { kept } = filterDrawingsByYearlyRetention(drawings);
    localStorage.setItem(k(userId, "drawings"), JSON.stringify(kept));
  } catch {
    // ignore
  }
}

export function loadVirtualAccountBalance(userId?: string): number {
  try {
    const raw = localStorage.getItem(k(userId, "starting_balance"));
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) return n;
    }
  } catch {
    // ignore
  }
  return 10000;
}

export function saveVirtualAccountBalance(balance: number, userId?: string) {
  try {
    localStorage.setItem(k(userId, "starting_balance"), String(balance));
  } catch {
    // ignore
  }
}

export function loadVirtualTrades(userId?: string): VirtualTrade[] {
  try {
    const raw = localStorage.getItem(k(userId, "virtual_trades"));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveVirtualTrades(trades: VirtualTrade[], userId?: string) {
  try {
    localStorage.setItem(k(userId, "virtual_trades"), JSON.stringify(trades));
  } catch {
    // ignore
  }
}

export function loadProviderConfig(userId?: string): ProviderConfig {
  try {
    const raw = localStorage.getItem(k(userId, "provider_config"));
    if (raw) {
      return { preferredProvider: "auto", ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return { preferredProvider: "auto" };
}

export function saveProviderConfig(cfg: ProviderConfig, userId?: string) {
  try {
    localStorage.setItem(k(userId, "provider_config"), JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadChartLayout(userId?: string): SavedChartLayout {
  try {
    const raw = localStorage.getItem(k(userId, "layout"));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedChartLayout>;
      return {
        id: parsed.id || "default",
        name: parsed.name || "DFX Superchart",
        symbol: parsed.symbol || "BTCUSD",
        timeframe: parsed.timeframe || "15m",
        secondaryTimeframe: parsed.secondaryTimeframe || "1h",
        splitLayout: parsed.splitLayout || "single",
        seriesType: parsed.seriesType || "candlestick",
        indicators: Array.isArray(parsed.indicators) ? parsed.indicators : [],
        settings: { ...DEFAULT_CHART_SETTINGS, ...(parsed.settings || {}) },
        watchlist: parsed.watchlist || DEFAULT_WATCHLIST_CATALOG.map((s) => s.symbol),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // ignore
  }
  return {
    id: "default",
    name: "DFX Superchart",
    symbol: "BTCUSD",
    timeframe: "15m",
    secondaryTimeframe: "1h",
    splitLayout: "single",
    seriesType: "candlestick",
    indicators: [],
    settings: DEFAULT_CHART_SETTINGS,
    watchlist: DEFAULT_WATCHLIST_CATALOG.map((s) => s.symbol),
    updatedAt: new Date().toISOString(),
  };
}

export function saveChartLayout(layout: SavedChartLayout, userId?: string) {
  try {
    localStorage.setItem(
      k(userId, "layout"),
      JSON.stringify({ ...layout, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // ignore
  }
}

/**
 * Compute position sizing & risk metrics using exact symbol pip definitions.
 */
export function calculatePositionSizing(params: {
  symbol: string;
  accountBalance: number;
  riskPct: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
}) {
  const meta = resolveSymbolMeta(params.symbol);
  const slDistance = Math.abs(params.entryPrice - params.stopLoss);
  const tpDistance = Math.abs(params.takeProfit - params.entryPrice);
  const slPips = meta.pipSize > 0 ? slDistance / meta.pipSize : 0;
  const tpPips = meta.pipSize > 0 ? tpDistance / meta.pipSize : 0;
  const rrRatio = slDistance > 0 ? tpDistance / slDistance : 0;
  const riskAmount = (params.accountBalance * params.riskPct) / 100;

  // Approximate dollar value per 1.0 price unit per 1 standard lot:
  // If quote currency is USD (EURUSD, GBPUSD, XAUUSD, BTCUSD, US30, NAS100): $contractSize per 1.0 move
  // If pair has JPY or CHF quote (USDJPY, USDCHF): divide by price rate
  const quoteFactor =
    meta.symbol.endsWith("JPY") || meta.symbol.endsWith("CHF")
      ? params.entryPrice > 0
        ? 1 / params.entryPrice
        : 0.01
      : 1;
  const usdPerPriceUnitPerLot = meta.contractSize * quoteFactor;
  const rawLots = slDistance > 0 && usdPerPriceUnitPerLot > 0 ? riskAmount / (slDistance * usdPerPriceUnitPerLot) : 0;
  const lotSize = Math.max(0.01, Math.round(rawLots * 100) / 100);
  const rewardAmount = riskAmount * rrRatio;

  return {
    slPips: Math.round(slPips * 10) / 10,
    tpPips: Math.round(tpPips * 10) / 10,
    rrRatio: Math.round(rrRatio * 100) / 100,
    riskAmount: Math.round(riskAmount * 100) / 100,
    rewardAmount: Math.round(rewardAmount * 100) / 100,
    lotSize,
    usdPerPriceUnitPerLot,
  };
}

/**
 * Step virtual trades against actual OHLC high/low/close values during Bar Replay
 * without lookahead bias. Conservative assumption: SL checked first if both hit in same candle.
 */
export function evaluateVirtualTradesAtCandle(
  trades: VirtualTrade[],
  candle: CandleBar,
  symbol: string,
): { updated: VirtualTrade[]; triggeredEvents: string[] } {
  const triggeredEvents: string[] = [];
  const updated = trades.map((t): VirtualTrade => {
    if (t.symbol !== symbol) return t;

    // 1. Trigger PENDING limit orders if candle touched entry
    let current = t;
    if (current.status === "PENDING") {
      const filled =
        current.direction === "BUY"
          ? candle.low <= current.entryPrice
          : candle.high >= current.entryPrice;
      if (!filled) return current;
      current = { ...current, status: "OPEN", openTime: candle.time };
      triggeredEvents.push(`${current.direction} Limit filled @ ${current.entryPrice}`);
    }

    if (current.status !== "OPEN") return current;

    // 2. Evaluate SL & TP against actual candle High / Low
    const hitSL =
      current.stopLoss > 0 &&
      (current.direction === "BUY" ? candle.low <= current.stopLoss : candle.high >= current.stopLoss);
    const hitTP =
      current.takeProfit > 0 &&
      (current.direction === "BUY" ? candle.high >= current.takeProfit : candle.low <= current.takeProfit);

    if (hitSL) {
      const loss = -Math.abs(current.riskAmount);
      triggeredEvents.push(`SL Hit (${current.symbol}) ${loss.toFixed(2)}$`);
      return {
        ...current,
        status: "CLOSED",
        exitPrice: current.stopLoss,
        closeTime: candle.time,
        exitReason: "SL",
        pnl: Math.round(loss * 100) / 100,
      };
    }

    if (hitTP) {
      const profit = Math.abs(current.riskAmount * current.rrRatio);
      triggeredEvents.push(`TP Hit (${current.symbol}) +${profit.toFixed(2)}$`);
      return {
        ...current,
        status: "CLOSED",
        exitPrice: current.takeProfit,
        closeTime: candle.time,
        exitReason: "TP",
        pnl: Math.round(profit * 100) / 100,
      };
    }

    // Update unrealized floating P&L using current candle close
    const slDist = Math.abs(current.entryPrice - current.stopLoss);
    const move =
      current.direction === "BUY"
        ? candle.close - current.entryPrice
        : current.entryPrice - candle.close;
    const floatingR = slDist > 0 ? move / slDist : 0;
    const floatingPnl = Math.round(current.riskAmount * floatingR * 100) / 100;
    return { ...current, pnl: floatingPnl };
  });

  return { updated, triggeredEvents };
}

export function computeBacktestStats(trades: VirtualTrade[], startingBalance: number): BacktestStats {
  const closed = trades
    .filter((t) => t.status === "CLOSED")
    .slice()
    .sort((a, b) => (a.closeTime ?? a.openTime) - (b.closeTime ?? b.openTime));

  const winningTrades = closed.filter((t) => t.pnl > 0).length;
  const losingTrades = closed.filter((t) => t.pnl < 0).length;
  const totalTrades = closed.length;
  const winRate = totalTrades > 0 ? Math.round((winningTrades / totalTrades) * 1000) / 10 : 0;
  const totalPnl = Math.round(closed.reduce((acc, t) => acc + t.pnl, 0) * 100) / 100;
  const avgRR =
    totalTrades > 0
      ? Math.round((closed.reduce((acc, t) => acc + (t.rrRatio || 0), 0) / totalTrades) * 100) / 100
      : 0;

  // Max drawdown across sequential closed equity curve
  let equity = startingBalance;
  let peak = startingBalance;
  let maxDrawdown = 0;
  let maxDrawdownPct = 0;

  for (const t of closed) {
    equity += t.pnl;
    if (equity > peak) peak = equity;
    const dd = peak - equity;
    if (dd > maxDrawdown) {
      maxDrawdown = dd;
      maxDrawdownPct = peak > 0 ? (dd / peak) * 100 : 0;
    }
  }

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    winRate,
    totalPnl,
    avgRR,
    maxDrawdown: Math.round(maxDrawdown * 100) / 100,
    maxDrawdownPct: Math.round(maxDrawdownPct * 100) / 100,
    startingBalance,
    currentBalance: Math.round((startingBalance + totalPnl) * 100) / 100,
  };
}
