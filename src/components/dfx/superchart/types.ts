import {
  STANDARD_TIMEFRAMES,
  getTimeframeSeconds,
  type TimeframeSpec,
} from "@/lib/superchart/timeframes";

export type StandardSuperchartTimeframe =
  | "1s"
  | "5s"
  | "15s"
  | "30s"
  | "1m"
  | "2m"
  | "3m"
  | "5m"
  | "10m"
  | "15m"
  | "30m"
  | "45m"
  | "1h"
  | "2h"
  | "3h"
  | "4h"
  | "6h"
  | "8h"
  | "12h"
  | "1D"
  | "1W"
  | "1M";

export type SuperchartTimeframe = StandardSuperchartTimeframe | (string & {});

export const SUPERCHART_TIMEFRAMES: TimeframeSpec[] = STANDARD_TIMEFRAMES;

export function tfSeconds(tf: SuperchartTimeframe): number {
  return getTimeframeSeconds(tf);
}

export type SuperchartChartType =
  | "candlestick"
  | "hollow"
  | "bar"
  | "line"
  | "area"
  | "baseline"
  | "heikinAshi"
  | "renko"
  | "kagi"
  | "lineBreak"
  | "pointFigure"
  | "rangeBars";

export const SUPERCHART_CHART_TYPES: {
  id: SuperchartChartType;
  label: string;
  customEngine?: string;
}[] = [
  { id: "candlestick", label: "Candles" },
  { id: "hollow", label: "Hollow Candles" },
  { id: "bar", label: "Bars" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "baseline", label: "Baseline" },
  { id: "heikinAshi", label: "Heikin Ashi", customEngine: "HA Transform" },
  { id: "renko", label: "Renko", customEngine: "ATR Brick" },
  { id: "kagi", label: "Kagi", customEngine: "Reversal Line" },
  { id: "lineBreak", label: "Line Break", customEngine: "3-Line Break" },
  { id: "pointFigure", label: "Point & Figure", customEngine: "X/O Box Grid" },
  { id: "rangeBars", label: "Range Bars", customEngine: "Range Bricks" },
];

export type AssetCategory = "All" | "Forex" | "Metals" | "Indices" | "Crypto" | "Stocks" | "Futures";

export interface SuperchartSymbolInfo {
  symbol: string;
  description: string;
  category: Exclude<AssetCategory, "All">;
  exchange: string;
  decimals: number;
  pipSize: number;
  contractSize: number;
  earliestVerifiedDate: string;
  earliestNote: string;
  sessionHours: string;
  providers: {
    oanda?: string;
    biquote?: string;
    binance?: string;
    twelveData?: string;
    polygon?: string;
    alphaVantageFX?: { from: string; to: string };
    eodhd?: string;
  };
}

export interface DiscoveredOandaInstrument {
  symbol: string;
  instrument: string;
  displayName: string;
  type: "CURRENCY" | "METAL" | "CFD" | string;
  category: Exclude<AssetCategory, "All">;
  pipLocation: number;
  pipSize: number;
  decimals: number;
  tradeUnitsPrecision?: number;
  minimumTradeSize?: string;
}

export const SUPERCHART_CATALOG: SuperchartSymbolInfo[] = [
  {
    symbol: "BTCUSD",
    description: "Bitcoin / US Dollar",
    category: "Crypto",
    exchange: "BINANCE",
    decimals: 2,
    pipSize: 1,
    contractSize: 1,
    earliestVerifiedDate: "2017-08-17",
    earliestNote: "Verified free public OHLCV from 2017-08-17 (Binance inception); 24/7 session.",
    sessionHours: "24/7",
    providers: { binance: "BTCUSDT", twelveData: "BTC/USD", polygon: "X:BTCUSD", eodhd: "BTC-USD.CC" },
  },
  {
    symbol: "ETHUSD",
    description: "Ethereum / US Dollar",
    category: "Crypto",
    exchange: "BINANCE",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 1,
    earliestVerifiedDate: "2017-08-17",
    earliestNote: "Verified free public OHLCV from 2017-08-17 (Binance spot).",
    sessionHours: "24/7",
    providers: { binance: "ETHUSDT", twelveData: "ETH/USD", polygon: "X:ETHUSD", eodhd: "ETH-USD.CC" },
  },
  {
    symbol: "SOLUSD",
    description: "Solana / US Dollar",
    category: "Crypto",
    exchange: "BINANCE",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    earliestVerifiedDate: "2020-08-11",
    earliestNote: "Verified free public OHLCV from 2020-08-11 (Binance listing).",
    sessionHours: "24/7",
    providers: { binance: "SOLUSDT", twelveData: "SOL/USD", polygon: "X:SOLUSD", eodhd: "SOL-USD.CC" },
  },
  {
    symbol: "XAUUSD",
    description: "Gold Spot / US Dollar",
    category: "Metals",
    exchange: "OANDA / FX",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 100,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (XAU_USD) or configured provider/CSV; verified earliest bar date shown on load.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "XAU_USD",
      twelveData: "XAU/USD",
      polygon: "C:XAUUSD",
      alphaVantageFX: { from: "XAU", to: "USD" },
      eodhd: "XAUUSD.FOREX",
    },
  },
  {
    symbol: "XAGUSD",
    description: "Silver Spot / US Dollar",
    category: "Metals",
    exchange: "OANDA / FX",
    decimals: 4,
    pipSize: 0.0001,
    contractSize: 5000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (XAG_USD) or configured provider/CSV; verified earliest bar date shown on load.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "XAG_USD",
      twelveData: "XAG/USD",
      polygon: "C:XAGUSD",
      alphaVantageFX: { from: "XAG", to: "USD" },
      eodhd: "XAGUSD.FOREX",
    },
  },
  {
    symbol: "EURUSD",
    description: "Euro / US Dollar",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (EUR_USD) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "EUR_USD",
      twelveData: "EUR/USD",
      polygon: "C:EURUSD",
      alphaVantageFX: { from: "EUR", to: "USD" },
      eodhd: "EURUSD.FOREX",
    },
  },
  {
    symbol: "GBPUSD",
    description: "British Pound / US Dollar",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (GBP_USD) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "GBP_USD",
      twelveData: "GBP/USD",
      polygon: "C:GBPUSD",
      alphaVantageFX: { from: "GBP", to: "USD" },
      eodhd: "GBPUSD.FOREX",
    },
  },
  {
    symbol: "USDJPY",
    description: "US Dollar / Japanese Yen",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (USD_JPY) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "USD_JPY",
      twelveData: "USD/JPY",
      polygon: "C:USDJPY",
      alphaVantageFX: { from: "USD", to: "JPY" },
      eodhd: "USDJPY.FOREX",
    },
  },
  {
    symbol: "USDCHF",
    description: "US Dollar / Swiss Franc",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (USD_CHF) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "USD_CHF",
      twelveData: "USD/CHF",
      polygon: "C:USDCHF",
      alphaVantageFX: { from: "USD", to: "CHF" },
      eodhd: "USDCHF.FOREX",
    },
  },
  {
    symbol: "AUDUSD",
    description: "Australian Dollar / US Dollar",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (AUD_USD) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "AUD_USD",
      twelveData: "AUD/USD",
      polygon: "C:AUDUSD",
      alphaVantageFX: { from: "AUD", to: "USD" },
      eodhd: "AUDUSD.FOREX",
    },
  },
  {
    symbol: "NZDUSD",
    description: "New Zealand Dollar / US Dollar",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (NZD_USD) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "NZD_USD",
      twelveData: "NZD/USD",
      polygon: "C:NZDUSD",
      alphaVantageFX: { from: "NZD", to: "USD" },
      eodhd: "NZDUSD.FOREX",
    },
  },
  {
    symbol: "USDCAD",
    description: "US Dollar / Canadian Dollar",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (USD_CAD) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "USD_CAD",
      twelveData: "USD/CAD",
      polygon: "C:USDCAD",
      alphaVantageFX: { from: "USD", to: "CAD" },
      eodhd: "USDCAD.FOREX",
    },
  },
  {
    symbol: "EURJPY",
    description: "Euro / Japanese Yen",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (EUR_JPY) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "EUR_JPY",
      twelveData: "EUR/JPY",
      polygon: "C:EURJPY",
      alphaVantageFX: { from: "EUR", to: "JPY" },
      eodhd: "EURJPY.FOREX",
    },
  },
  {
    symbol: "GBPJPY",
    description: "British Pound / Japanese Yen",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (GBP_JPY) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "GBP_JPY",
      twelveData: "GBP/JPY",
      polygon: "C:GBPJPY",
      alphaVantageFX: { from: "GBP", to: "JPY" },
      eodhd: "GBPJPY.FOREX",
    },
  },
  {
    symbol: "EURGBP",
    description: "Euro / British Pound",
    category: "Forex",
    exchange: "OANDA / FX",
    decimals: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "OANDA V20 (EUR_GBP) or configured provider/CSV.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: {
      oanda: "EUR_GBP",
      twelveData: "EUR/GBP",
      polygon: "C:EURGBP",
      alphaVantageFX: { from: "EUR", to: "GBP" },
      eodhd: "EURGBP.FOREX",
    },
  },
  {
    symbol: "DXY",
    description: "US Dollar Index (TVC:DXY)",
    category: "Indices",
    exchange: "TVC / BIQUOTE",
    decimals: 3,
    pipSize: 0.01,
    contractSize: 1000,
    earliestVerifiedDate: "2025-04-28",
    earliestNote: "Free live & historical DXY via BiQuote (SignalR + OHLC: 1D from 2025-04-28, 4h ~39d, 1h ~7d, 15m ~2d, 5m ~24h, 1m ~5h); optional TwelveData/EODHD/CSV also supported.",
    sessionHours: "Sun 22:00 – Fri 22:00 UTC",
    providers: { biquote: "DXY", twelveData: "DXY", eodhd: "DXY.INDX", polygon: "I:DXY" },
  },
  {
    symbol: "NAS100",
    description: "Nasdaq 100 Index",
    category: "Indices",
    exchange: "NASDAQ",
    decimals: 2,
    pipSize: 1,
    contractSize: 20,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "Requires Twelve Data / Polygon / EODHD / OANDA CFD (if enabled on account) or CSV.",
    sessionHours: "09:30–16:00 ET / Futures extended",
    providers: { oanda: "NAS100_USD", twelveData: "NDX", polygon: "I:NDX", eodhd: "NDX.INDX" },
  },
  {
    symbol: "US30",
    description: "Dow Jones Industrial Average",
    category: "Indices",
    exchange: "NYSE",
    decimals: 2,
    pipSize: 1,
    contractSize: 10,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "Requires Twelve Data / Polygon / EODHD / OANDA CFD (if enabled on account) or CSV.",
    sessionHours: "09:30–16:00 ET",
    providers: { oanda: "US30_USD", twelveData: "DJI", polygon: "I:DJI", eodhd: "DJI.INDX" },
  },
  {
    symbol: "SPX500",
    description: "S&P 500 Index",
    category: "Indices",
    exchange: "CME / CBOE",
    decimals: 2,
    pipSize: 0.25,
    contractSize: 50,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "Requires Twelve Data / Polygon / EODHD / OANDA CFD (if enabled on account) or CSV.",
    sessionHours: "09:30–16:00 ET",
    providers: { oanda: "SPX500_USD", twelveData: "SPX", polygon: "I:SPX", eodhd: "GSPC.INDX" },
  },
  {
    symbol: "AAPL",
    description: "Apple Inc.",
    category: "Stocks",
    exchange: "NASDAQ",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "Requires Twelve Data / Polygon / EODHD Stocks API key.",
    sessionHours: "09:30–16:00 ET",
    providers: { twelveData: "AAPL", polygon: "AAPL", eodhd: "AAPL.US" },
  },
  {
    symbol: "NVDA",
    description: "NVIDIA Corporation",
    category: "Stocks",
    exchange: "NASDAQ",
    decimals: 2,
    pipSize: 0.01,
    contractSize: 1,
    earliestVerifiedDate: "Verify on load",
    earliestNote: "Requires Twelve Data / Polygon / EODHD Stocks API key.",
    sessionHours: "09:30–16:00 ET",
    providers: { twelveData: "NVDA", polygon: "NVDA", eodhd: "NVDA.US" },
  },
  {
    symbol: "ES1!",
    description: "E-Mini S&P 500 Futures",
    category: "Futures",
    exchange: "CME",
    decimals: 2,
    pipSize: 0.25,
    contractSize: 50,
    earliestVerifiedDate: "Futures feed required",
    earliestNote: "Continuous futures require Polygon Futures / Databento / Twelve Data Futures or CSV.",
    sessionHours: "Sun 18:00 – Fri 17:00 ET",
    providers: { twelveData: "ES1!", polygon: "ES1!" },
  },
  {
    symbol: "GC1!",
    description: "COMEX Gold Futures",
    category: "Futures",
    exchange: "COMEX",
    decimals: 2,
    pipSize: 0.1,
    contractSize: 100,
    earliestVerifiedDate: "Futures feed required",
    earliestNote: "Continuous futures require Polygon Futures / Databento / CSV.",
    sessionHours: "Sun 18:00 – Fri 17:00 ET",
    providers: { twelveData: "GC1!", polygon: "GC1!" },
  },
];

export function normalizeCanonicalSymbol(sym: string): string {
  const clean = sym.trim().toUpperCase();
  if (clean === "TVC:DXY" || clean === "TVCDXY") return "DXY";
  const strippedExchange = clean.replace(/^(OANDA|BINANCE|TVC|COINBASE|BITSTAMP|FX|INDEX):/, "");
  if (strippedExchange === "BTCUSDT") return "BTCUSD";
  if (strippedExchange === "ETHUSDT") return "ETHUSD";
  if (strippedExchange === "SOLUSDT") return "SOLUSD";
  return strippedExchange.replace(/[/_\s:-]/g, "");
}

export function getSuperchartSymbolInfo(sym: string): SuperchartSymbolInfo {
  const clean = normalizeCanonicalSymbol(sym);
  const found = SUPERCHART_CATALOG.find((x) => x.symbol === clean);
  if (found) return found;
  const isJpy = clean.endsWith("JPY");
  const isCrypto = /BTC|ETH|SOL|BNB|XRP|ADA|DOGE/.test(clean);
  const isSixAlphaFx = /^[A-Z]{6}$/.test(clean) && !isCrypto;
  const oandaGuess = isSixAlphaFx ? `${clean.slice(0, 3)}_${clean.slice(3)}` : clean.includes("_") ? clean : undefined;
  return {
    symbol: clean || "EURUSD",
    description: clean || "Custom Symbol",
    category: isCrypto ? "Crypto" : "Forex",
    exchange: isCrypto ? "BINANCE" : oandaGuess ? "OANDA / CUSTOM" : "CUSTOM",
    decimals: isJpy ? 3 : isCrypto ? 2 : 5,
    pipSize: isJpy ? 0.01 : isCrypto ? 1 : 0.0001,
    contractSize: isCrypto ? 1 : 100000,
    earliestVerifiedDate: isCrypto ? "2017-08-17" : "Verify on load",
    earliestNote: "Verified range depends on connected provider or uploaded CSV.",
    sessionHours: isCrypto ? "24/7" : "Market hours",
    providers: {
      ...(oandaGuess ? { oanda: oandaGuess } : {}),
      ...(isCrypto ? { binance: clean.endsWith("USDT") ? clean : `${clean.replace(/USD$/, "")}USDT` } : {}),
      twelveData: clean,
      polygon: isCrypto ? `X:${clean}` : clean,
      eodhd: `${clean}.FOREX`,
    },
  };
}

export type SuperchartDrawingTool =
  // Cursors
  | "crosshair"
  | "dot"
  | "arrowCursor"
  | "eraser"
  // Trend Lines
  | "trendline"
  | "ray"
  | "extendedLine"
  | "horizontal"
  | "horizontalRay"
  | "vertical"
  | "infoLine"
  | "trendAngle"
  // Channels
  | "parallelChannel"
  | "regressionTrend"
  | "flatTopBottom"
  | "disjointChannel"
  // Fib & Gann
  | "fibRetracement"
  | "fibExtension"
  | "fibChannel"
  | "fibTimeZone"
  | "fibFan"
  | "fibArc"
  | "fibSpiral"
  | "gannBox"
  | "gannFan"
  | "gannSquare"
  // Patterns
  | "abcd"
  | "xabcd"
  | "elliottImpulse"
  | "elliottCorrection"
  | "headAndShoulders"
  | "threeDrives"
  // Prediction & Measurement
  | "longPosition"
  | "shortPosition"
  | "priceRange"
  | "dateRange"
  | "datePriceRange"
  | "forecast"
  | "barsPattern"
  // Shapes
  | "rectangle"
  | "circle"
  | "triangle"
  | "polyline"
  | "curve"
  | "arc"
  | "path"
  | "brush"
  | "highlighter"
  // Annotations
  | "text"
  | "note"
  | "callout"
  | "priceLabel"
  | "flag"
  | "arrowMarker";

export interface SuperchartAnchor {
  time: number;
  price: number;
}

export interface SuperchartDrawingStyle {
  color: string;
  lineWidth: number;
  lineStyle: "solid" | "dashed" | "dotted";
  fillOpacity: number;
  fontSize?: number;
  text?: string;
  riskPct?: number;
  accountBalance?: number;
  fibLevels?: number[];
  patternCandles?: { offsetBars: number; openD: number; highD: number; lowD: number; closeD: number }[];
}

export interface SuperchartDrawing {
  id: string;
  symbol: string;
  timeframe: SuperchartTimeframe;
  toolType: Exclude<SuperchartDrawingTool, "crosshair" | "dot" | "arrowCursor" | "eraser">;
  anchors: SuperchartAnchor[];
  style: SuperchartDrawingStyle;
  locked: boolean;
  visible: boolean;
  name?: string;
  createdAt: string;
}

export interface DrawingTemplate {
  id: string;
  name: string;
  toolType: SuperchartDrawing["toolType"];
  style: SuperchartDrawingStyle;
}

export type SuperchartIndicatorType =
  | "sma"
  | "ema"
  | "wma"
  | "vwma"
  | "supertrend"
  | "ichimoku"
  | "psar"
  | "rsi"
  | "macd"
  | "stoch"
  | "cci"
  | "momentum"
  | "williamsR"
  | "roc"
  | "volume"
  | "obv"
  | "volumeProfile"
  | "vwap"
  | "mfi"
  | "bb"
  | "atr"
  | "keltner"
  | "donchian"
  | "pivots"
  | "autoFib"
  | "supportResistance"
  | "sessions";

export interface SuperchartIndicatorInstance {
  id: string;
  type: SuperchartIndicatorType;
  name: string;
  visible: boolean;
  pane: "overlay" | "subpane";
  color: string;
  secondaryColor?: string;
  params: Record<string, number>;
}

export interface IndicatorTemplate {
  id: string;
  name: string;
  indicators: SuperchartIndicatorInstance[];
  createdAt: string;
}

export type SuperchartRightTab =
  | "watchlist"
  | "details"
  | "alerts"
  | "news"
  | "objectTree"
  | "dataWindow"
  | "calendar"
  | "screener"
  | "trading";

export type SuperchartBottomTab =
  | "strategyTester"
  | "tradingPanel"
  | "scriptEditor"
  | "replayConsole"
  | "objectInfo"
  | "dataExport";

export type SuperchartThemeMode = "dark" | "light";

export type SuperchartPrecisionSetting =
  | "default"
  | "1"
  | "10"
  | "100"
  | "1000"
  | "10000"
  | "100000"
  | "1000000"
  | "10000000";

export type StatusLineTitleMode = "Name" | "Ticker" | "Ticker and description";

export interface SuperchartSettingsTemplate {
  id: string;
  name: string;
  prefs: SuperchartPreferences;
  createdAt: string;
}

export interface SuperchartPreferences {
  theme: SuperchartThemeMode;
  bgColorDark: string;
  bgColorLight: string;
  colorBarsBasedOnPrevClose: boolean;
  showCandleBody: boolean;
  showCandleBorders: boolean;
  showCandleWick: boolean;
  bullColor: string;
  bearColor: string;
  borderBullColor: string;
  borderBearColor: string;
  wickBullColor: string;
  wickBearColor: string;
  precision: SuperchartPrecisionSetting;
  showGrid: boolean;
  showVolume: boolean;
  showSessionSeparators: boolean;
  showCountdown: boolean;
  showBidAsk: boolean;
  showWatermark: boolean;
  showPositionsOnChart: boolean;
  showAlertLinesOnChart: boolean;
  showEconomicEvents: boolean;
  lockVerticalCursorByTime: boolean;
  lockedCursorTimeSec: number | null;
  statusLineLogo: boolean;
  statusLineTitle: boolean;
  statusLineTitleMode: StatusLineTitleMode;
  statusLineOpenMarketStatus: boolean;
  statusLineChartValues: boolean;
  statusLineBarChange: boolean;
  statusLineVolume: boolean;
  statusLineLastDayChange: boolean;
  statusLineBuySell: boolean;
  statusLineBackground: boolean;
  statusLineBgOpacity: number;
  priceScaleMode: "normal" | "logarithmic" | "percentage";
  autoScale: boolean;
  barSpacing: number;
  timezone: string;
}

export const DEFAULT_SUPERCHART_PREFS: SuperchartPreferences = {
  theme: "dark",
  bgColorDark: "#131722",
  bgColorLight: "#FFFFFF",
  colorBarsBasedOnPrevClose: true,
  showCandleBody: true,
  showCandleBorders: true,
  showCandleWick: true,
  bullColor: "#089981",
  bearColor: "#F23645",
  borderBullColor: "#089981",
  borderBearColor: "#F23645",
  wickBullColor: "#089981",
  wickBearColor: "#F23645",
  precision: "default",
  showGrid: true,
  showVolume: true,
  showSessionSeparators: false,
  showCountdown: true,
  showBidAsk: true,
  showWatermark: true,
  showPositionsOnChart: true,
  showAlertLinesOnChart: true,
  showEconomicEvents: false,
  lockVerticalCursorByTime: false,
  lockedCursorTimeSec: null,
  statusLineLogo: true,
  statusLineTitle: true,
  statusLineTitleMode: "Name",
  statusLineOpenMarketStatus: true,
  statusLineChartValues: true,
  statusLineBarChange: true,
  statusLineVolume: true,
  statusLineLastDayChange: true,
  statusLineBuySell: false,
  statusLineBackground: true,
  statusLineBgOpacity: 60,
  priceScaleMode: "normal",
  autoScale: true,
  barSpacing: 8,
  timezone: "Africa/Nairobi",
};

export function resolveEffectiveDecimals(
  symbolDecimals: number,
  precision?: SuperchartPrecisionSetting,
): number {
  switch (precision) {
    case "1":
      return 0;
    case "10":
      return 1;
    case "100":
      return 2;
    case "1000":
      return 3;
    case "10000":
      return 4;
    case "100000":
      return 5;
    case "1000000":
      return 6;
    case "10000000":
      return 7;
    default:
      return symbolDecimals;
  }
}

export interface SuperchartAlert {
  id: string;
  symbol: string;
  condition: "cross_above" | "cross_below" | "above" | "below" | "rsi_overbought" | "rsi_oversold";
  targetValue: number;
  indicatorId?: string;
  expiresAt?: string;
  status: "active" | "triggered" | "expired";
  triggeredAt?: string;
  triggerPrice?: number;
  note?: string;
  createdAt: string;
}

export interface SuperchartWatchlistGroup {
  id: string;
  name: string;
  symbols: string[];
}

export interface SuperchartWorkspaceLayout {
  id: string;
  name: string;
  symbol: string;
  timeframe: SuperchartTimeframe;
  chartType: SuperchartChartType;
  indicators: SuperchartIndicatorInstance[];
  prefs: SuperchartPreferences;
  compareSymbols: string[];
  replayIndex?: number;
  replayDate?: string | null;
  updatedAt: string;
}
