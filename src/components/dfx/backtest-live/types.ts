export type Timeframe =
  | "45s"
  | "1m"
  | "3m"
  | "5m"
  | "15m"
  | "30m"
  | "45m"
  | "1h"
  | "2h"
  | "3h"
  | "4h"
  | "D"
  | "W"
  | "M";

export const ALL_TIMEFRAMES: { id: Timeframe; label: string; seconds: number; shortLabel: string }[] = [
  { id: "45s", label: "45 seconds", seconds: 45, shortLabel: "45s" },
  { id: "1m", label: "1 minute", seconds: 60, shortLabel: "1m" },
  { id: "3m", label: "3 minutes", seconds: 180, shortLabel: "3m" },
  { id: "5m", label: "5 minutes", seconds: 300, shortLabel: "5m" },
  { id: "15m", label: "15 minutes", seconds: 900, shortLabel: "15m" },
  { id: "30m", label: "30 minutes", seconds: 1800, shortLabel: "30m" },
  { id: "45m", label: "45 minutes", seconds: 2700, shortLabel: "45m" },
  { id: "1h", label: "1 hour", seconds: 3600, shortLabel: "1h" },
  { id: "2h", label: "2 hours", seconds: 7200, shortLabel: "2h" },
  { id: "3h", label: "3 hours", seconds: 10800, shortLabel: "3h" },
  { id: "4h", label: "4 hours", seconds: 14400, shortLabel: "4h" },
  { id: "D", label: "Daily", seconds: 86400, shortLabel: "D" },
  { id: "W", label: "Weekly", seconds: 604800, shortLabel: "W" },
  { id: "M", label: "Monthly", seconds: 2592000, shortLabel: "M" },
];

export function getTimeframeSeconds(tf: Timeframe): number {
  return ALL_TIMEFRAMES.find((t) => t.id === tf)?.seconds ?? 900;
}

export type ChartSeriesType = "candlestick" | "hollow" | "bar" | "line" | "area" | "baseline";

export interface CandleBar {
  /** Unix epoch in seconds (UTC) */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export type MarketAssetClass = "FX" | "Metal" | "Index" | "Crypto";

export interface WatchlistSymbolMeta {
  symbol: string;
  displayName: string;
  assetClass: MarketAssetClass;
  decimals: number;
  pipSize: number;
  /** Standard lot notional multiplier for pip value approximation */
  contractSize: number;
  earliestNote: string;
  /** Flag or short ticker code for clean circular badge */
  badgeCode: string;
  badgeColor: string;
  providers?: {
    oanda?: string;
    biquote?: string;
    binance?: string;
    twelveData?: string;
    polygon?: string;
    alphaVantage?: { from: string; to: string };
    eodhd?: string;
  };
}

export const DEFAULT_WATCHLIST_CATALOG: WatchlistSymbolMeta[] = [
  {
    symbol: "DXY",
    displayName: "US Dollar Index (TVC:DXY)",
    assetClass: "Index",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 1000,
    earliestNote: "Free live & historical DXY via BiQuote (1D from 2025-04-28; intraday depth by timeframe)",
    badgeCode: "DXY",
    badgeColor: "#16a34a",
    providers: { biquote: "DXY", twelveData: "DXY", eodhd: "DXY.INDX", polygon: "I:DXY" },
  },
  {
    symbol: "EURUSD",
    displayName: "Euro / US Dollar",
    assetClass: "FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestNote: "2000-01-01 (via configured data provider or CSV)",
    badgeCode: "EU",
    badgeColor: "#2563eb",
    providers: {
      oanda: "EUR_USD",
      twelveData: "EUR/USD",
      polygon: "C:EURUSD",
      alphaVantage: { from: "EUR", to: "USD" },
      eodhd: "EURUSD.FOREX",
    },
  },
  {
    symbol: "GBPUSD",
    displayName: "British Pound / US Dollar",
    assetClass: "FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "GU",
    badgeColor: "#dc2626",
    providers: {
      oanda: "GBP_USD",
      twelveData: "GBP/USD",
      polygon: "C:GBPUSD",
      alphaVantage: { from: "GBP", to: "USD" },
      eodhd: "GBPUSD.FOREX",
    },
  },
  {
    symbol: "XAUUSD",
    displayName: "Gold Spot / US Dollar",
    assetClass: "Metal",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 100,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "AU",
    badgeColor: "#d97706",
    providers: {
      oanda: "XAU_USD",
      twelveData: "XAU/USD",
      polygon: "C:XAUUSD",
      alphaVantage: { from: "XAU", to: "USD" },
      eodhd: "XAUUSD.FOREX",
    },
  },
  {
    symbol: "USDCHF",
    displayName: "US Dollar / Swiss Franc",
    assetClass: "FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "UC",
    badgeColor: "#ef4444",
    providers: {
      oanda: "USD_CHF",
      twelveData: "USD/CHF",
      polygon: "C:USDCHF",
      alphaVantage: { from: "USD", to: "CHF" },
      eodhd: "USDCHF.FOREX",
    },
  },
  {
    symbol: "USDJPY",
    displayName: "US Dollar / Japanese Yen",
    assetClass: "FX",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 100000,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "UJ",
    badgeColor: "#0284c7",
    providers: {
      oanda: "USD_JPY",
      twelveData: "USD/JPY",
      polygon: "C:USDJPY",
      alphaVantage: { from: "USD", to: "JPY" },
      eodhd: "USDJPY.FOREX",
    },
  },
  {
    symbol: "AUDUSD",
    displayName: "Australian Dollar / US Dollar",
    assetClass: "FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "AU",
    badgeColor: "#059669",
    providers: {
      oanda: "AUD_USD",
      twelveData: "AUD/USD",
      polygon: "C:AUDUSD",
      alphaVantage: { from: "AUD", to: "USD" },
      eodhd: "AUDUSD.FOREX",
    },
  },
  {
    symbol: "USDCAD",
    displayName: "US Dollar / Canadian Dollar",
    assetClass: "FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "UC",
    badgeColor: "#e11d48",
    providers: {
      oanda: "USD_CAD",
      twelveData: "USD/CAD",
      polygon: "C:USDCAD",
      alphaVantage: { from: "USD", to: "CAD" },
      eodhd: "USDCAD.FOREX",
    },
  },
  {
    symbol: "NZDUSD",
    displayName: "New Zealand Dollar / US Dollar",
    assetClass: "FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestNote: "OANDA Demo Practice or configured provider / CSV",
    badgeCode: "NU",
    badgeColor: "#0d9488",
    providers: {
      oanda: "NZD_USD",
      twelveData: "NZD/USD",
      polygon: "C:NZDUSD",
      alphaVantage: { from: "NZD", to: "USD" },
      eodhd: "NZDUSD.FOREX",
    },
  },
  {
    symbol: "NAS100",
    displayName: "Nasdaq 100 Index",
    assetClass: "Index",
    decimals: 2,
    pipSize: 1,
    contractSize: 20,
    earliestNote: "2000-01-01 (via configured data provider or CSV)",
    badgeCode: "NQ",
    badgeColor: "#7c3aed",
    providers: { twelveData: "NDX", polygon: "I:NDX", eodhd: "NDX.INDX" },
  },
  {
    symbol: "US30",
    displayName: "Dow Jones 30 Index",
    assetClass: "Index",
    decimals: 2,
    pipSize: 1,
    contractSize: 10,
    earliestNote: "2000-01-01 (via configured data provider or CSV)",
    badgeCode: "US",
    badgeColor: "#0f766e",
    providers: { twelveData: "DJI", polygon: "I:DJI", eodhd: "DJI.INDX" },
  },
  {
    symbol: "BTCUSD",
    displayName: "Bitcoin / US Dollar",
    assetClass: "Crypto",
    decimals: 2,
    pipSize: 1,
    contractSize: 1,
    earliestNote: "2017-08-17 (Binance Public Spot Feed; earliest exchange inception)",
    badgeCode: "BTC",
    badgeColor: "#f59e0b",
    providers: {
      binance: "BTCUSDT",
      twelveData: "BTC/USD",
      polygon: "X:BTCUSD",
      eodhd: "BTC-USD.CC",
    },
  },
];

export function resolveSymbolMeta(symbol: string): WatchlistSymbolMeta {
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const found = DEFAULT_WATCHLIST_CATALOG.find((s) => s.symbol === clean);
  if (found) return found;
  const isJpy = clean.endsWith("JPY");
  const isCrypto = clean.endsWith("USDT") || clean.endsWith("USD") && clean.startsWith("ETH");
  return {
    symbol: clean || "XAUUSD",
    displayName: clean || "Custom Symbol",
    assetClass: isCrypto ? "Crypto" : "FX",
    decimals: isJpy ? 3 : isCrypto ? 2 : 5,
    pipSize: isJpy ? 0.01 : isCrypto ? 1 : 0.0001,
    contractSize: isCrypto ? 1 : 100000,
    earliestNote: "Depends on selected data provider or imported CSV",
    badgeCode: clean.slice(0, 3) || "SYM",
    badgeColor: "#6366f1",
    providers: {
      twelveData: clean.length === 6 ? `${clean.slice(0, 3)}/${clean.slice(3)}` : clean,
      polygon: `C:${clean}`,
      eodhd: `${clean}.FOREX`,
      ...(isCrypto ? { binance: clean.endsWith("USDT") ? clean : `${clean.replace(/USD$/, "")}USDT` } : {}),
    },
  };
}

export type DrawingToolType =
  | "crosshair"
  | "trendline"
  | "horizontal"
  | "vertical"
  | "channel"
  | "fibonacci"
  | "rectangle"
  | "circle"
  | "arrow"
  | "brush"
  | "text"
  | "priceRange"
  | "measure"
  | "longPosition"
  | "shortPosition";

export interface DrawingAnchor {
  /** Unix epoch in seconds */
  time: number;
  price: number;
}

export interface DrawingStyle {
  color: string;
  lineWidth: number;
  fillColor?: string;
  fillOpacity?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  text?: string;
  fontSize?: number;
  /** Position tool parameters */
  riskPct?: number;
  accountBalance?: number;
  /** Fib levels to display */
  fibLevels?: number[];
}

export interface DrawingObject {
  id: string;
  type: Exclude<DrawingToolType, "crosshair">;
  symbol: string;
  timeframe: Timeframe;
  createdAt: string;
  /** Calendar year created — used for automatic yearly drawing retention */
  year: number;
  anchors: DrawingAnchor[];
  style: DrawingStyle;
  locked?: boolean;
}

export type IndicatorId = "sma20" | "sma50" | "sma200" | "ema9" | "ema21" | "bb" | "vwap" | "rsi" | "macd" | "atr";

export interface IndicatorConfig {
  id: IndicatorId;
  name: string;
  shortName: string;
  enabled: boolean;
  color: string;
  pane: "overlay" | "subpane";
}

export const DEFAULT_INDICATORS: IndicatorConfig[] = [
  { id: "ema9", name: "EMA (9)", shortName: "EMA 9", enabled: false, color: "#FF7A18", pane: "overlay" },
  { id: "ema21", name: "EMA (21)", shortName: "EMA 21", enabled: false, color: "#FF006E", pane: "overlay" },
  { id: "sma20", name: "SMA (20)", shortName: "SMA 20", enabled: false, color: "#2563eb", pane: "overlay" },
  { id: "sma50", name: "SMA (50)", shortName: "SMA 50", enabled: false, color: "#7c3aed", pane: "overlay" },
  { id: "sma200", name: "SMA (200)", shortName: "SMA 200", enabled: false, color: "#0f172a", pane: "overlay" },
  { id: "bb", name: "Bollinger Bands (20, 2)", shortName: "BB", enabled: false, color: "#0ea5e9", pane: "overlay" },
  { id: "vwap", name: "Session VWAP", shortName: "VWAP", enabled: false, color: "#f59e0b", pane: "overlay" },
  { id: "rsi", name: "RSI (14)", shortName: "RSI 14", enabled: false, color: "#FF3D00", pane: "subpane" },
  { id: "macd", name: "MACD (12, 26, 9)", shortName: "MACD", enabled: false, color: "#2563eb", pane: "subpane" },
  { id: "atr", name: "ATR (14)", shortName: "ATR 14", enabled: false, color: "#10b981", pane: "subpane" },
];

export type ReplaySpeed = 0.5 | 1 | 2 | 3 | 5 | 10 | 20 | 50;
export const REPLAY_SPEEDS: ReplaySpeed[] = [0.5, 1, 2, 3, 5, 10, 20, 50];

export interface ReplayState {
  active: boolean;
  selectingCandle: boolean;
  playing: boolean;
  speed: ReplaySpeed;
  /** Inclusive index into loaded candles array representing current replay candle */
  replayIndex: number;
  startDate: string | null;
}

export interface VirtualTrade {
  id: string;
  symbol: string;
  timeframe: Timeframe;
  direction: "BUY" | "SELL";
  orderType: "MARKET" | "LIMIT";
  status: "PENDING" | "OPEN" | "CLOSED";
  entryPrice: number;
  exitPrice?: number;
  stopLoss: number;
  takeProfit: number;
  lotSize: number;
  riskPct: number;
  accountBalanceAtEntry: number;
  riskAmount: number;
  pnl: number;
  rrRatio: number;
  openTime: number;
  closeTime?: number;
  exitReason?: "TP" | "SL" | "MANUAL";
}

export interface BacktestStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnl: number;
  avgRR: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  startingBalance: number;
  currentBalance: number;
}

export interface WatchlistQuote {
  symbol: string;
  last: number | null;
  bid?: number | null;
  ask?: number | null;
  spread?: number | null;
  spreadPips?: number | null;
  tradeable?: boolean;
  marketState?: "open" | "closed";
  stale?: boolean;
  quoteAgeSeconds?: number;
  change: number | null;
  changePct: number | null;
  source: string;
  updatedAt?: string;
  error?: string;
}

export interface ChartSettings {
  bullColor: string;
  bearColor: string;
  showGrid: boolean;
  showVolume: boolean;
  showWatermark: boolean;
  priceScaleMode: "normal" | "logarithmic" | "percentage";
  autoScale: boolean;
  timezone: string;
}

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  bullColor: "#089981",
  bearColor: "#F23645",
  showGrid: true,
  showVolume: true,
  showWatermark: true,
  priceScaleMode: "normal",
  autoScale: true,
  timezone: "UTC+3",
};

export type DataProviderId = "auto" | "oanda" | "biquote" | "binance" | "twelvedata" | "polygon" | "alphavantage" | "eodhd" | "csv";

export interface ProviderConfig {
  preferredProvider: DataProviderId;
  twelveDataKey?: string;
  polygonKey?: string;
  alphaVantageKey?: string;
  eodhdKey?: string;
}

export interface SavedChartLayout {
  id: string;
  name: string;
  symbol: string;
  timeframe: Timeframe;
  secondaryTimeframe: Timeframe;
  splitLayout: "single" | "dual";
  seriesType: ChartSeriesType;
  indicators: IndicatorId[];
  settings: ChartSettings;
  watchlist: string[];
  updatedAt: string;
}
