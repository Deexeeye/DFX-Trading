import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  createChart,
  CandlestickSeries,
  BarSeries,
  LineSeries,
  AreaSeries,
  BaselineSeries,
  HistogramSeries,
  createSeriesMarkers,
  PriceScaleMode,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
  type UTCTimestamp,
  type Time,
} from "lightweight-charts";
import { Check, ChevronRight, Copy, Lock, Trash2, RotateCcw, Calendar, Settings } from "lucide-react";
import { TvIconBell, TvIconUnlock } from "./SuperchartIcons";
import type { CandleBar, VirtualTrade } from "@/components/dfx/backtest-live/types";
import type {
  DrawingTemplate,
  SuperchartAnchor,
  SuperchartChartType,
  SuperchartDrawing,
  SuperchartDrawingTool,
  SuperchartIndicatorInstance,
  SuperchartPreferences,
  SuperchartSettingsTemplate,
  SuperchartTimeframe,
} from "./types";
import { getSuperchartSymbolInfo, resolveEffectiveDecimals, tfSeconds } from "./types";
import { transformCandlesByType } from "@/lib/superchart/chart-transforms";
import { getNextCandleCloseSec, getSessionAlignmentForSymbol } from "@/lib/superchart/timeframes";
import {
  computeIndicator,
  evaluateCustomStudyExpression,
} from "@/lib/superchart/indicators-engine";

export interface SuperchartCrosshairReadout {
  time: number | null;
  candle: CandleBar | null;
  indicatorValues: { id: string; name: string; color: string; value: string }[];
}

interface SuperchartCoreCanvasProps {
  symbol: string;
  timeframe: SuperchartTimeframe;
  chartType: SuperchartChartType;
  candles: CandleBar[];
  compareData: { symbol: string; color: string; candles: CandleBar[] }[];
  indicators: SuperchartIndicatorInstance[];
  customStudyExpr?: string | null;
  prefs: SuperchartPreferences;
  activeTool: SuperchartDrawingTool;
  magnetMode: boolean;
  stayInDrawingMode: boolean;
  lockAllDrawings: boolean;
  hideAllDrawings: boolean;
  onToolComplete: () => void;
  drawings: SuperchartDrawing[];
  selectedDrawingId: string | null;
  onSelectDrawing: (id: string | null) => void;
  onAddDrawing: (d: SuperchartDrawing) => void;
  onUpdateDrawing: (d: SuperchartDrawing) => void;
  onDeleteDrawing: (id: string) => void;
  onDuplicateDrawing: (d: SuperchartDrawing) => void;
  drawingTemplates: DrawingTemplate[];
  onSaveDrawingTemplate: (d: SuperchartDrawing) => void;
  replaySelectingCandle: boolean;
  onReplayCandleSelect: (idx: number, bar: CandleBar) => void;
  virtualTrades: VirtualTrade[];
  scrollToTimeSec: number | null;
  fitTrigger: number;
  resetViewTrigger: number;
  onCrosshairReadout: (info: SuperchartCrosshairReadout) => void;
  onAddAlertAtPrice: (price: number) => void;
  onQuickOrder?: (direction: "BUY" | "SELL", orderType: "MARKET" | "LIMIT", price: number, labelNote?: string) => void;
  onOpenOrderModal?: (price: number) => void;
  onToggleLockVerticalCursor?: (timeSec: number | null) => void;
  onOpenTableView?: () => void;
  onOpenObjectTree?: () => void;
  chartTemplates?: SuperchartSettingsTemplate[];
  onSaveChartTemplate?: (name: string) => void;
  onApplyChartTemplate?: (prefsPatch: Partial<SuperchartPreferences>) => void;
  onOpenSettings: () => void;
  onOpenGoToDate: () => void;
  onNeedEarlierHistory?: () => void;
  activeQuoteChangePct?: number | null;
  lastBidAsk?: {
    bid?: number | null;
    ask?: number | null;
    mid?: number | null;
    spread?: number | null;
    spreadPips?: number | null;
    tradeable?: boolean;
    marketState?: "open" | "closed";
    stale?: boolean;
    lastUpdateMs?: number | null;
  } | null;
  isLiveStreaming: boolean;
  loadingCandles?: boolean;
  chartRefOut?: React.MutableRefObject<IChartApi | null>;
}

const MULTI_CLICK_TOOLS: Partial<Record<SuperchartDrawingTool, number>> = {
  abcd: 4,
  xabcd: 5,
  threeDrives: 6,
  headAndShoulders: 7,
  elliottImpulse: 6,
  elliottCorrection: 4,
  parallelChannel: 3,
  flatTopBottom: 3,
  disjointChannel: 4,
  fibExtension: 3,
  fibChannel: 3,
  triangle: 3,
  polyline: 4,
  path: 5,
};

const PALETTE = ["#2962FF", "#089981", "#F23645", "#FF9800", "#9C27B0", "#00BCD4", "#D1D4DC", "#131722"];

export function SuperchartCoreCanvas(props: SuperchartCoreCanvasProps) {
  const {
    symbol,
    timeframe,
    chartType,
    candles,
    compareData,
    indicators,
    customStudyExpr,
    prefs,
    activeTool,
    magnetMode,
    stayInDrawingMode,
    lockAllDrawings,
    hideAllDrawings,
    onToolComplete,
    drawings,
    selectedDrawingId,
    onSelectDrawing,
    onAddDrawing,
    onUpdateDrawing,
    onDeleteDrawing,
    onDuplicateDrawing,
    drawingTemplates,
    onSaveDrawingTemplate,
    replaySelectingCandle,
    onReplayCandleSelect,
    virtualTrades,
    scrollToTimeSec,
    fitTrigger,
    resetViewTrigger,
    onCrosshairReadout,
    onAddAlertAtPrice,
    onQuickOrder,
    onOpenOrderModal,
    onToggleLockVerticalCursor,
    onOpenTableView,
    onOpenObjectTree,
    chartTemplates,
    onSaveChartTemplate,
    onApplyChartTemplate,
    onOpenSettings,
    onOpenGoToDate,
    onNeedEarlierHistory,
    activeQuoteChangePct,
    lastBidAsk,
    isLiveStreaming,
    loadingCandles,
    chartRefOut,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const volSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const extraSeriesRef = useRef<ISeriesApi<any>[]>([]);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const bidAskLinesRef = useRef<IPriceLine[]>([]);
  const seriesMetaRef = useRef<{
    structuralKey: string;
    firstTime: number | null;
    lastTime: number | null;
    len: number;
    hasVol: boolean;
  }>({ structuralKey: "", firstTime: null, lastTime: null, len: 0, hasVol: false });
  const needEarlierRef = useRef(onNeedEarlierHistory);
  needEarlierRef.current = onNeedEarlierHistory;
  const lastHistoryFetchMsRef = useRef(0);
  const initialViewportKeyRef = useRef<string>("");

  const [hoveredCandle, setHoveredCandle] = useState<CandleBar | null>(null);
  const [countdownText, setCountdownText] = useState<string>("");
  const [draft, setDraft] = useState<SuperchartDrawing | null>(null);
  const [replayHoverX, setReplayHoverX] = useState<number | null>(null);
  const [textInputState, setTextInputState] = useState<{
    toolType: SuperchartDrawing["toolType"];
    anchor: SuperchartAnchor;
    x: number;
    y: number;
    val: string;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    price: number | null;
    time: number | null;
  } | null>(null);
  const [tplSubOpen, setTplSubOpen] = useState(false);
  const [tplSaveName, setTplSaveName] = useState("");
  const [showTplSaveInput, setShowTplSaveInput] = useState(false);
  const copiedPriceRef = useRef<number | null>(null);
  const copiedDrawingRef = useRef<SuperchartDrawing | null>(null);

  const dragRef = useRef<{
    id: string;
    mode: "move" | "anchor";
    anchorIdx?: number;
    startPointer: SuperchartAnchor;
    initialAnchors: SuperchartAnchor[];
  } | null>(null);

  const symInfo = useMemo(() => getSuperchartSymbolInfo(symbol), [symbol]);
  const effectiveDecimals = useMemo(
    () => resolveEffectiveDecimals(symInfo.decimals, prefs.precision),
    [symInfo.decimals, prefs.precision],
  );
  const secPerBar = useMemo(() => tfSeconds(timeframe), [timeframe]);
  const displayCandles = useMemo(() => transformCandlesByType(candles, chartType), [candles, chartType]);

  // Compute all indicators cleanly over displayed candles (never leaking future replay bars!)
  const indicatorOutputs = useMemo(
    () => indicators.map((ind) => computeIndicator(candles, ind)),
    [candles, indicators],
  );

  const customStudyResult = useMemo(
    () => (customStudyExpr ? evaluateCustomStudyExpression(customStudyExpr, candles) : null),
    [customStudyExpr, candles],
  );

  const displayRef = useRef(displayCandles);
  displayRef.current = displayCandles;
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const selectedRef = useRef(selectedDrawingId);
  selectedRef.current = selectedDrawingId;
  const indicatorOutputsRef = useRef(indicatorOutputs);
  indicatorOutputsRef.current = indicatorOutputs;
  const replayHoverRef = useRef(replayHoverX);
  replayHoverRef.current = replayHoverX;

  const isDark = prefs.theme === "dark";

  // Candle Countdown Timer when streaming live
  useEffect(() => {
    if (!prefs.showCountdown || !isLiveStreaming || candles.length === 0) {
      setCountdownText("");
      return;
    }
    const alignment = getSessionAlignmentForSymbol(symbol);
    const tick = () => {
      const last = candles[candles.length - 1]!;
      const nextClose = getNextCandleCloseSec(last.time, timeframe, alignment);
      const rem = Math.max(0, nextClose - Math.floor(Date.now() / 1000));
      const h = Math.floor(rem / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      setCountdownText(
        h > 0
          ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
          : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
      );
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [prefs.showCountdown, isLiveStreaming, candles, timeframe, symbol]);

  // Coordinate converters supporting negative/future bar extrapolation
  const timeToX = useCallback(
    (tSec: number): number | null => {
      const chart = chartRef.current;
      const list = displayRef.current;
      if (!chart || list.length === 0) return null;
      const ts = chart.timeScale();
      const exact = ts.timeToCoordinate(tSec as UTCTimestamp);
      if (exact !== null) return exact;

      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (tSec >= last.time) {
        return ts.logicalToCoordinate((list.length - 1 + (tSec - last.time) / Math.max(1, secPerBar)) as any);
      }
      if (tSec <= first.time) {
        return ts.logicalToCoordinate(((tSec - first.time) / Math.max(1, secPerBar)) as any);
      }
      let lo = 0;
      let hi = list.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (list[mid]!.time < tSec) lo = mid + 1;
        else hi = mid;
      }
      const p = list[Math.max(0, lo - 1)]!;
      const c = list[lo]!;
      const frac = (tSec - p.time) / Math.max(1, c.time - p.time);
      return ts.logicalToCoordinate((Math.max(0, lo - 1) + frac) as any);
    },
    [secPerBar],
  );

  const xToTime = useCallback(
    (x: number): number | null => {
      const chart = chartRef.current;
      const list = displayRef.current;
      if (!chart || list.length === 0) return null;
      const ts = chart.timeScale();
      const exact = ts.coordinateToTime(x);
      if (typeof exact === "number") return exact;
      const logical = ts.coordinateToLogical(x);
      if (logical === null) return null;
      if (logical >= list.length - 1) {
        return Math.round(list[list.length - 1]!.time + (logical - (list.length - 1)) * secPerBar);
      }
      if (logical <= 0) {
        return Math.round(list[0]!.time + logical * secPerBar);
      }
      return list[Math.max(0, Math.min(list.length - 1, Math.round(logical)))]!.time;
    },
    [secPerBar],
  );

  const priceToY = useCallback((p: number): number | null => mainSeriesRef.current?.priceToCoordinate(p) ?? null, []);
  const yToPrice = useCallback((y: number): number | null => mainSeriesRef.current?.coordinateToPrice(y) ?? null, []);

  const toAnchor = useCallback(
    (x: number, y: number): SuperchartAnchor | null => {
      const time = xToTime(x);
      let price = yToPrice(y);
      if (time === null || price === null) return null;
      if (magnetMode && displayRef.current.length > 0) {
        const list = displayRef.current;
        let nearest = list[0]!;
        let minDt = Math.abs(nearest.time - time);
        for (const c of list) {
          const dt = Math.abs(c.time - time);
          if (dt < minDt) {
            minDt = dt;
            nearest = c;
          }
        }
        const ohlc = [nearest.open, nearest.high, nearest.low, nearest.close];
        let best = ohlc[0]!;
        let minDp = Math.abs(best - price);
        for (const pv of ohlc) {
          const dp = Math.abs(pv - price);
          if (dp < minDp) {
            minDp = dp;
            best = pv;
          }
        }
        price = best;
      }
      return { time, price };
    },
    [magnetMode, xToTime, yToPrice],
  );

  // ---------------- FULL CANVAS OVERLAY RENDERER ----------------
  const renderOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    const el = containerRef.current;
    if (!canvas || !el) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = el.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Session Separators (vertical daily 00:00 UTC lines)
    if (prefs.showSessionSeparators && displayRef.current.length > 1) {
      ctx.save();
      ctx.strokeStyle = isDark ? "rgba(120,123,134,0.22)" : "rgba(19,23,34,0.12)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      let lastDay = "";
      for (const b of displayRef.current) {
        const day = new Date(b.time * 1000).toISOString().slice(0, 10);
        if (day !== lastDay) {
          lastDay = day;
          const x = timeToX(b.time);
          if (x !== null && x >= 0 && x <= w - 70) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h - 28);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 2. Volume Profile Horizontal Bars Overlay
    for (const indOut of indicatorOutputsRef.current) {
      if (indOut.volumeProfile && indOut.volumeProfile.length > 0) {
        const maxVol = Math.max(...indOut.volumeProfile.map((b) => b.buyVol + b.sellVol), 1);
        const maxBarW = Math.min(120, w * 0.16);
        const rightEdge = w - 75;
        ctx.save();
        for (const bin of indOut.volumeProfile) {
          const y = priceToY(bin.priceMid);
          if (y === null) continue;
          const totalW = ((bin.buyVol + bin.sellVol) / maxVol) * maxBarW;
          const buyW = (bin.buyVol / Math.max(1, bin.buyVol + bin.sellVol)) * totalW;
          ctx.fillStyle = "rgba(8, 153, 129, 0.34)";
          ctx.fillRect(rightEdge - totalW, y - 4, buyW, 8);
          ctx.fillStyle = "rgba(242, 54, 69, 0.34)";
          ctx.fillRect(rightEdge - totalW + buyW, y - 4, totalW - buyW, 8);
        }
        ctx.restore();
      }
    }

    // 3. Replay vertical mask preview
    if (replaySelectingCandle && replayHoverRef.current !== null) {
      const rx = replayHoverRef.current;
      ctx.save();
      ctx.fillStyle = "rgba(41, 98, 255, 0.14)";
      ctx.fillRect(rx, 0, Math.max(0, w - rx), h);
      ctx.strokeStyle = "#2962FF";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, h);
      ctx.stroke();
      ctx.restore();
    }

    if (hideAllDrawings) return;

    // 3b. Locked Vertical Cursor Line by Time
    if (prefs.lockVerticalCursorByTime && prefs.lockedCursorTimeSec != null) {
      const lx = timeToX(prefs.lockedCursorTimeSec);
      if (lx !== null && lx >= 0 && lx <= w - 70) {
        ctx.save();
        ctx.strokeStyle = "#2962FF";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h - 28);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. All Drawings + Draft
    const list = draftRef.current
      ? [...drawingsRef.current, draftRef.current]
      : drawingsRef.current;

    for (const d of list) {
      if (!d.visible) continue;
      const pts = d.anchors
        .map((a) => ({ x: timeToX(a.time), y: priceToY(a.price), raw: a }))
        .filter((p): p is { x: number; y: number; raw: SuperchartAnchor } => p.x !== null && p.y !== null);
      if (pts.length === 0) continue;

      const isSel = d.id === selectedRef.current;
      const color = d.style.color || "#2962FF";
      const lw = d.style.lineWidth || 2;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = d.toolType === "highlighter" ? Math.max(8, lw * 4) : lw;
      if (d.toolType === "highlighter") ctx.globalAlpha = 0.35;
      if (d.style.lineStyle === "dashed") ctx.setLineDash([6, 4]);
      else if (d.style.lineStyle === "dotted") ctx.setLineDash([2, 3]);

      const p0 = pts[0]!;
      const p1 = pts[1] ?? p0;

      if (d.toolType === "trendline" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      } else if (d.toolType === "ray" && pts.length >= 2) {
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p0.x + (dx / len) * w * 2, p0.y + (dy / len) * w * 2);
        ctx.stroke();
      } else if (d.toolType === "extendedLine" && pts.length >= 2) {
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        ctx.beginPath();
        ctx.moveTo(p0.x - (dx / len) * w * 2, p0.y - (dy / len) * w * 2);
        ctx.lineTo(p0.x + (dx / len) * w * 2, p0.y + (dy / len) * w * 2);
        ctx.stroke();
      } else if (d.toolType === "horizontal") {
        ctx.beginPath();
        ctx.moveTo(0, p0.y);
        ctx.lineTo(w, p0.y);
        ctx.stroke();
      } else if (d.toolType === "horizontalRay") {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(w, p0.y);
        ctx.stroke();
      } else if (d.toolType === "vertical") {
        ctx.beginPath();
        ctx.moveTo(p0.x, 0);
        ctx.lineTo(p0.x, h);
        ctx.stroke();
      } else if ((d.toolType === "infoLine" || d.toolType === "trendAngle") && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        const angle = (-Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
        const diff = d.anchors[1]!.price - d.anchors[0]!.price;
        const txt =
          d.toolType === "trendAngle"
            ? `${angle.toFixed(1)}°`
            : `${diff >= 0 ? "+" : ""}${diff.toFixed(symInfo.decimals)} (${(diff / symInfo.pipSize).toFixed(1)}p)`;
        ctx.font = "600 11px monospace";
        ctx.fillText(txt, p1.x + 6, p1.y - 6);
      } else if (
        (d.toolType === "parallelChannel" || d.toolType === "flatTopBottom" || d.toolType === "disjointChannel") &&
        pts.length >= 2
      ) {
        const p2 = pts[2] ?? { x: p1.x, y: p1.y - 45 };
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const p0b = { x: d.toolType === "flatTopBottom" ? p0.x : p0.x + dx, y: p0.y + dy };
        const p1b = { x: d.toolType === "flatTopBottom" ? p1.x : p1.x + dx, y: p1.y + dy };
        ctx.fillStyle = hexAlpha(color, d.style.fillOpacity || 0.12);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p1b.x, p1b.y);
        ctx.lineTo(p0b.x, p0b.y);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.moveTo(p0b.x, p0b.y);
        ctx.lineTo(p1b.x, p1b.y);
        ctx.stroke();
      } else if (d.toolType === "regressionTrend" && pts.length >= 2) {
        // Compute genuine least-squares regression channel over candles in time span
        const tMin = Math.min(d.anchors[0]!.time, d.anchors[1]!.time);
        const tMax = Math.max(d.anchors[0]!.time, d.anchors[1]!.time);
        const subset = displayRef.current.filter((c) => c.time >= tMin && c.time <= tMax);
        if (subset.length >= 2) {
          const n = subset.length;
          let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
          for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += subset[i]!.close;
            sumXY += i * subset[i]!.close;
            sumXX += i * i;
          }
          const slope = (n * sumXY - sumX * sumY) / Math.max(1e-9, n * sumXX - sumX * sumX);
          const intercept = (sumY - slope * sumX) / n;
          let sq = 0;
          for (let i = 0; i < n; i++) sq += (subset[i]!.close - (intercept + slope * i)) ** 2;
          const std = Math.sqrt(sq / n) * 2;
          const yStart = priceToY(intercept);
          const yEnd = priceToY(intercept + slope * (n - 1));
          const yStartUp = priceToY(intercept + std);
          const yEndUp = priceToY(intercept + slope * (n - 1) + std);
          const yStartDn = priceToY(intercept - std);
          const yEndDn = priceToY(intercept + slope * (n - 1) - std);
          const xL = Math.min(p0.x, p1.x);
          const xR = Math.max(p0.x, p1.x);
          if (yStart !== null && yEnd !== null && yStartUp !== null && yEndUp !== null && yStartDn !== null && yEndDn !== null) {
            ctx.fillStyle = "rgba(41, 98, 255, 0.14)";
            ctx.beginPath();
            ctx.moveTo(xL, yStartUp);
            ctx.lineTo(xR, yEndUp);
            ctx.lineTo(xR, yEndDn);
            ctx.lineTo(xL, yStartDn);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(xL, yStartUp);
            ctx.lineTo(xR, yEndUp);
            ctx.moveTo(xL, yStartDn);
            ctx.lineTo(xR, yEndDn);
            ctx.stroke();
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(xL, yStart);
            ctx.lineTo(xR, yEnd);
            ctx.stroke();
          }
        }
      } else if ((d.toolType === "fibRetracement" || d.toolType === "fibExtension") && pts.length >= 2) {
        const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, ...(d.toolType === "fibExtension" ? [1.272, 1.618, 2.618] : [])];
        const xL = Math.min(p0.x, p1.x);
        const xR = Math.max(p0.x, p1.x, xL + 90);
        const a = d.anchors[0]!.price;
        const b = d.anchors[1]!.price;
        const c = d.anchors[2]?.price ?? b;
        ctx.setLineDash([]);
        for (const lvl of levels) {
          const priceLvl = d.toolType === "fibExtension" ? c + (b - a) * lvl : a + (b - a) * lvl;
          const ly = priceToY(priceLvl);
          if (ly === null) continue;
          ctx.strokeStyle = lvl === 0.618 || lvl === 0.5 ? "#FF9800" : color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(xL, ly);
          ctx.lineTo(xR, ly);
          ctx.stroke();
          ctx.font = "600 10.5px monospace";
          ctx.fillText(`${lvl} (${priceLvl.toFixed(symInfo.decimals)})`, xL + 4, ly - 3);
        }
      } else if ((d.toolType === "fibChannel" || d.toolType === "fibFan" || d.toolType === "gannFan" || d.toolType === "gannBox" || d.toolType === "gannSquare") && pts.length >= 2) {
        if (d.toolType === "fibFan" || d.toolType === "gannFan") {
          for (const mult of [0.25, 0.382, 0.5, 0.618, 0.786, 1, 1.5, 2]) {
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p0.x + (p1.x - p0.x) * 2.5, p0.y + (p1.y - p0.y) * mult * 2.5);
            ctx.stroke();
          }
        } else {
          const x = Math.min(p0.x, p1.x);
          const y = Math.min(p0.y, p1.y);
          const bw = Math.abs(p1.x - p0.x);
          const bh = Math.abs(p1.y - p0.y);
          ctx.strokeRect(x, y, bw, bh);
          for (const f of [0.25, 0.5, 0.75]) {
            ctx.beginPath();
            ctx.moveTo(x + bw * f, y);
            ctx.lineTo(x + bw * f, y + bh);
            ctx.moveTo(x, y + bh * f);
            ctx.lineTo(x + bw, y + bh * f);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + bw, y + bh);
          ctx.moveTo(x, y + bh);
          ctx.lineTo(x + bw, y);
          ctx.stroke();
        }
      } else if (d.toolType === "fibTimeZone" && pts.length >= 2) {
        const dx = p1.x - p0.x;
        for (const fib of [1, 2, 3, 5, 8, 13, 21]) {
          const x = p0.x + dx * fib;
          if (x >= 0 && x <= w) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
            ctx.fillText(String(fib), x + 3, 24);
          }
        }
      } else if ((d.toolType === "fibArc" || d.toolType === "fibSpiral") && pts.length >= 2) {
        const r = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        for (const lvl of [0.382, 0.5, 0.618, 1]) {
          ctx.beginPath();
          ctx.arc(p0.x, p0.y, Math.max(4, r * lvl), 0, Math.PI * (d.toolType === "fibSpiral" ? 2 : 1));
          ctx.stroke();
        }
      } else if (
        (d.toolType === "abcd" ||
          d.toolType === "xabcd" ||
          d.toolType === "threeDrives" ||
          d.toolType === "headAndShoulders" ||
          d.toolType === "elliottImpulse" ||
          d.toolType === "elliottCorrection" ||
          d.toolType === "polyline" ||
          d.toolType === "path") &&
        pts.length >= 2
      ) {
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
        ctx.stroke();
        const labels =
          d.toolType === "xabcd"
            ? ["X", "A", "B", "C", "D"]
            : d.toolType === "abcd"
              ? ["A", "B", "C", "D"]
              : d.toolType === "elliottImpulse"
                ? ["0", "1", "2", "3", "4", "5"]
                : d.toolType === "elliottCorrection"
                  ? ["0", "A", "B", "C"]
                  : d.toolType === "headAndShoulders"
                    ? ["L", "NL", "H", "NR", "R"]
                    : [];
        ctx.font = "700 11px sans-serif";
        pts.forEach((pt, idx) => {
          if (labels[idx]) ctx.fillText(labels[idx]!, pt.x + 4, pt.y - 6);
        });
      } else if ((d.toolType === "rectangle") && pts.length >= 2) {
        const x = Math.min(p0.x, p1.x);
        const y = Math.min(p0.y, p1.y);
        ctx.fillStyle = hexAlpha(color, d.style.fillOpacity || 0.16);
        ctx.fillRect(x, y, Math.abs(p1.x - p0.x), Math.abs(p1.y - p0.y));
        ctx.strokeRect(x, y, Math.abs(p1.x - p0.x), Math.abs(p1.y - p0.y));
      } else if ((d.toolType === "circle" || d.toolType === "arc") && pts.length >= 2) {
        const r = Math.max(4, Math.hypot(p1.x - p0.x, p1.y - p0.y));
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, r, 0, d.toolType === "arc" ? Math.PI : Math.PI * 2);
        if (d.toolType === "circle") {
          ctx.fillStyle = hexAlpha(color, d.style.fillOpacity || 0.14);
          ctx.fill();
        }
        ctx.stroke();
      } else if (d.toolType === "triangle" && pts.length >= 2) {
        const p2 = pts[2] ?? { x: (p0.x + p1.x) / 2, y: p0.y - 60 };
        ctx.fillStyle = hexAlpha(color, d.style.fillOpacity || 0.14);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if ((d.toolType === "brush" || d.toolType === "highlighter" || d.toolType === "curve") && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
        ctx.stroke();
      } else if ((d.toolType === "longPosition" || d.toolType === "shortPosition") && pts.length >= 2) {
        const isLong = d.toolType === "longPosition";
        const entry = d.anchors[0]!;
        const tp = d.anchors[1]!;
        const sl = d.anchors[2] ?? {
          time: tp.time,
          price: isLong ? entry.price - Math.abs(tp.price - entry.price) / 2 : entry.price + Math.abs(tp.price - entry.price) / 2,
        };
        const xL = Math.min(p0.x, p1.x);
        const xR = Math.max(p0.x, p1.x, xL + 54);
        const yE = priceToY(entry.price);
        const yTP = priceToY(tp.price);
        const ySL = priceToY(sl.price);
        if (yE !== null && yTP !== null && ySL !== null) {
          ctx.fillStyle = "rgba(8, 153, 129, 0.24)";
          ctx.fillRect(xL, Math.min(yE, yTP), xR - xL, Math.abs(yTP - yE));
          ctx.fillStyle = "rgba(242, 54, 69, 0.24)";
          ctx.fillRect(xL, Math.min(yE, ySL), xR - xL, Math.abs(ySL - yE));
          ctx.strokeStyle = isDark ? "#D1D4DC" : "#131722";
          ctx.beginPath();
          ctx.moveTo(xL, yE);
          ctx.lineTo(xR, yE);
          ctx.stroke();
          const rr = Math.abs(entry.price - sl.price) > 0 ? Math.abs(tp.price - entry.price) / Math.abs(entry.price - sl.price) : 0;
          ctx.font = "600 11px monospace";
          ctx.fillStyle = "#fff";
          ctx.fillRect(xL + 4, yE - 18, 122, 16);
          ctx.fillStyle = "#131722";
          ctx.fillText(`R:R 1:${rr.toFixed(2)}`, xL + 8, yE - 6);
        }
      } else if ((d.toolType === "priceRange" || d.toolType === "dateRange" || d.toolType === "datePriceRange" || d.toolType === "forecast") && pts.length >= 2) {
        const x = Math.min(p0.x, p1.x);
        const y = Math.min(p0.y, p1.y);
        const bw = Math.max(4, Math.abs(p1.x - p0.x));
        const bh = Math.max(4, Math.abs(p1.y - p0.y));
        ctx.fillStyle = hexAlpha(color, 0.14);
        ctx.fillRect(x, y, bw, bh);
        ctx.strokeRect(x, y, bw, bh);
        const diff = d.anchors[1]!.price - d.anchors[0]!.price;
        const pct = d.anchors[0]!.price ? (diff / d.anchors[0]!.price) * 100 : 0;
        const bars = Math.max(1, Math.round(Math.abs(d.anchors[1]!.time - d.anchors[0]!.time) / Math.max(1, secPerBar)));
        const txt = `${diff >= 0 ? "+" : ""}${diff.toFixed(symInfo.decimals)} (${pct.toFixed(2)}%) • ${bars} bars`;
        ctx.font = "600 10.5px monospace";
        ctx.fillStyle = color;
        ctx.fillRect(x, y - 20, ctx.measureText(txt).width + 10, 18);
        ctx.fillStyle = "#fff";
        ctx.fillText(txt, x + 5, y - 7);
      } else if (d.toolType === "barsPattern" && d.style.patternCandles && d.style.patternCandles.length > 0) {
        // Render cloned ghost candles anchored at P0
        const anchorT = d.anchors[0]!.time;
        const anchorP = d.anchors[0]!.price;
        for (const pc of d.style.patternCandles) {
          const cx = timeToX(anchorT + pc.offsetBars * secPerBar);
          const yo = priceToY(anchorP + pc.openD);
          const yc = priceToY(anchorP + pc.closeD);
          const yh = priceToY(anchorP + pc.highD);
          const yl = priceToY(anchorP + pc.lowD);
          if (cx !== null && yo !== null && yc !== null && yh !== null && yl !== null) {
            ctx.strokeStyle = "#2962FF";
            ctx.beginPath();
            ctx.moveTo(cx, yh);
            ctx.lineTo(cx, yl);
            ctx.stroke();
            ctx.fillStyle = pc.closeD >= pc.openD ? "rgba(8,153,129,0.5)" : "rgba(242,54,69,0.5)";
            ctx.fillRect(cx - 2.5, Math.min(yo, yc), 5, Math.max(2, Math.abs(yc - yo)));
          }
        }
      } else if (["text", "note", "callout", "priceLabel", "flag", "arrowMarker"].includes(d.toolType)) {
        const txt =
          d.toolType === "priceLabel"
            ? `${d.anchors[0]!.price.toFixed(symInfo.decimals)}`
            : d.style.text || d.toolType.toUpperCase();
        ctx.font = `600 ${d.style.fontSize || 12}px sans-serif`;
        const tw = ctx.measureText(txt).width + 14;
        ctx.fillStyle = color;
        roundRect(ctx, p0.x, p0.y - 12, tw, 22, 4);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(txt, p0.x + 7, p0.y + 3);
      }

      if (isSel) {
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        for (const pt of pts) {
          ctx.fillStyle = "#fff";
          ctx.strokeStyle = "#2962FF";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }, [
    hideAllDrawings,
    isDark,
    prefs.lockVerticalCursorByTime,
    prefs.lockedCursorTimeSec,
    prefs.showSessionSeparators,
    priceToY,
    replaySelectingCandle,
    secPerBar,
    effectiveDecimals,
    symInfo.pipSize,
    timeToX,
  ]);

  // Initialize Chart API instance cleanly (re-created only on mount)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { color: isDark ? prefs.bgColorDark : prefs.bgColorLight },
        textColor: isDark ? "#D1D4DC" : "#131722",
        fontFamily: "-apple-system, BlinkMacSystemFont, Trebuchet MS, Roboto, sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: { visible: prefs.showGrid, color: isDark ? "rgba(42,46,57,0.55)" : "rgba(42,46,57,0.08)" },
        horzLines: { visible: prefs.showGrid, color: isDark ? "rgba(42,46,57,0.55)" : "rgba(42,46,57,0.08)" },
      },
      crosshair: {
        mode: prefs.lockVerticalCursorByTime ? 1 : 0,
        vertLine: { labelBackgroundColor: "#2962FF", style: 2, color: isDark ? "#787B86" : "#9598A1" },
        horzLine: { labelBackgroundColor: "#2962FF", style: 2, color: isDark ? "#787B86" : "#9598A1" },
      },
      rightPriceScale: {
        borderColor: isDark ? "#2A2E39" : "#E0E3EB",
        autoScale: prefs.autoScale,
        alignLabels: true,
        scaleMargins: { top: 0.08, bottom: 0.08 },
        mode:
          prefs.priceScaleMode === "logarithmic"
            ? PriceScaleMode.Logarithmic
            : prefs.priceScaleMode === "percentage"
              ? PriceScaleMode.Percentage
              : PriceScaleMode.Normal,
      },
      timeScale: {
        borderColor: isDark ? "#2A2E39" : "#E0E3EB",
        timeVisible: true,
        secondsVisible: ["1s", "5s", "15s", "30s"].includes(timeframe),
        rightOffset: 10,
        barSpacing: prefs.barSpacing,
        minBarSpacing: 1.5,
        lockVisibleTimeRangeOnResize: true,
        rightBarStaysOnScroll: true,
        shiftVisibleRangeOnNewBar: true,
      },
    });

    chartRef.current = chart;
    if (chartRefOut) chartRefOut.current = chart;

    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      renderOverlay();
      if (range && range.from < 3 && displayRef.current.length >= 25) {
        const nowMs = Date.now();
        if (nowMs - lastHistoryFetchMsRef.current > 2500) {
          lastHistoryFetchMsRef.current = nowMs;
          needEarlierRef.current?.();
        }
      }
    });
    chart.subscribeCrosshairMove((param) => {
      if (param.time && mainSeriesRef.current) {
        const sData = param.seriesData.get(mainSeriesRef.current) as any;
        const bar = displayRef.current.find((c) => c.time === Number(param.time)) ??
          (sData
            ? {
                time: Number(param.time),
                open: Number(sData.open ?? sData.value ?? 0),
                high: Number(sData.high ?? sData.value ?? 0),
                low: Number(sData.low ?? sData.value ?? 0),
                close: Number(sData.close ?? sData.value ?? 0),
              }
            : null);

        setHoveredCandle(bar);
        onCrosshairReadout({
          time: Number(param.time),
          candle: bar,
          indicatorValues: indicatorOutputsRef.current.map((io) => ({
            id: io.id,
            name: io.name,
            color: io.plots[0]?.color || "#2962FF",
            value: io.latestReadout,
          })),
        });
      } else {
        setHoveredCandle(null);
      }
      renderOverlay();
    });

    const ro = new ResizeObserver(() => renderOverlay());
    ro.observe(el);

    return () => {
      ro.disconnect();
      extraSeriesRef.current = [];
      volSeriesRef.current = null;
      priceLinesRef.current = [];
      bidAskLinesRef.current = [];
      mainSeriesRef.current = null;
      seriesMetaRef.current = { structuralKey: "", firstTime: null, lastTime: null, len: 0, hasVol: false };
      chart.remove();
      chartRef.current = null;
      if (chartRefOut) chartRefOut.current = null;
    };
  }, [chartRefOut, renderOverlay, onCrosshairReadout]);

  // Apply dynamic visual/scale/timezone options instantaneously without recreating chart instance
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const resolvedTz = prefs.timezone === "UTC+3" ? "Africa/Nairobi" : prefs.timezone || "UTC";

    const formatUnixTime = (unixSec: number, withDate: boolean): string => {
      try {
        const opts: Intl.DateTimeFormatOptions = withDate
          ? { timeZone: resolvedTz, month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
          : { timeZone: resolvedTz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
        return new Intl.DateTimeFormat("en-GB", opts).format(new Date(unixSec * 1000));
      } catch {
        return new Date(unixSec * 1000).toISOString().slice(11, 16);
      }
    };

    chart.applyOptions({
      layout: {
        background: { color: isDark ? prefs.bgColorDark : prefs.bgColorLight },
        textColor: isDark ? "#D1D4DC" : "#131722",
      },
      grid: {
        vertLines: { visible: prefs.showGrid, color: isDark ? "rgba(42,46,57,0.55)" : "rgba(42,46,57,0.08)" },
        horzLines: { visible: prefs.showGrid, color: isDark ? "rgba(42,46,57,0.55)" : "rgba(42,46,57,0.08)" },
      },
      crosshair: {
        mode: prefs.lockVerticalCursorByTime ? 1 : 0,
        vertLine: { labelBackgroundColor: "#2962FF", style: 2, color: isDark ? "#787B86" : "#9598A1" },
        horzLine: { labelBackgroundColor: "#2962FF", style: 2, color: isDark ? "#787B86" : "#9598A1" },
      },
      rightPriceScale: {
        borderColor: isDark ? "#2A2E39" : "#E0E3EB",
        autoScale: prefs.autoScale,
        mode:
          prefs.priceScaleMode === "logarithmic"
            ? PriceScaleMode.Logarithmic
            : prefs.priceScaleMode === "percentage"
              ? PriceScaleMode.Percentage
              : PriceScaleMode.Normal,
      },
      localization: {
        timeFormatter: (time: Time) => (typeof time === "number" ? formatUnixTime(time, true) : String(time)),
      },
      timeScale: {
        borderColor: isDark ? "#2A2E39" : "#E0E3EB",
        secondsVisible: ["1s", "5s", "15s", "30s"].includes(timeframe),
        barSpacing: prefs.barSpacing,
        tickMarkFormatter: (time: Time, tickType: number) => {
          if (typeof time !== "number") return "";
          const d = new Date(time * 1000);
          try {
            if (tickType <= 1) {
              return new Intl.DateTimeFormat("en-GB", {
                timeZone: resolvedTz,
                day: "2-digit",
                month: "short",
                ...(tickType === 0 ? { year: "2-digit" } : {}),
              }).format(d);
            }
            return new Intl.DateTimeFormat("en-GB", {
              timeZone: resolvedTz,
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }).format(d);
          } catch {
            return d.toISOString().slice(11, 16);
          }
        },
      },
    });
  }, [
    isDark,
    prefs.autoScale,
    prefs.barSpacing,
    prefs.bgColorDark,
    prefs.bgColorLight,
    prefs.lockVerticalCursorByTime,
    prefs.priceScaleMode,
    prefs.showGrid,
    prefs.timezone,
    timeframe,
  ]);

  // Populate Main Series (incremental O(1) update on live ticks; full rebuild only when structure changes)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const hasVol = prefs.showVolume && candles.some((c) => c.volume && c.volume > 0) && chartType !== "renko";
    const structuralKey = [
      symbol,
      timeframe,
      chartType,
      prefs.theme,
      prefs.colorBarsBasedOnPrevClose ? "pc1" : "pc0",
      prefs.showCandleBody ? "b1" : "b0",
      prefs.showCandleBorders ? "br1" : "br0",
      prefs.showCandleWick ? "w1" : "w0",
      prefs.bullColor,
      prefs.bearColor,
      prefs.borderBullColor,
      prefs.borderBearColor,
      prefs.wickBullColor,
      prefs.wickBearColor,
      prefs.showPositionsOnChart ? "p1" : "p0",
      prefs.showVolume ? "v1" : "v0",
      hasVol ? "hv1" : "hv0",
      effectiveDecimals,
      indicators.map((i) => `${i.id}:${i.visible}:${i.color}:${JSON.stringify(i.params)}`).join(","),
      compareData.map((c) => `${c.symbol}:${c.candles.length}`).join(","),
      customStudyExpr || "",
      virtualTrades.filter((t) => t.symbol === symbol).map((t) => `${t.id}:${t.status}`).join(","),
    ].join("|");

    const barColorsAt = (bar: CandleBar, prevBar: CandleBar | null) => {
      const isBull = prefs.colorBarsBasedOnPrevClose && prevBar
        ? bar.close >= prevBar.close
        : bar.close >= bar.open;
      const bodyHex = isBull ? prefs.bullColor : prefs.bearColor;
      const borderHex = isBull ? prefs.borderBullColor : prefs.borderBearColor;
      const wickHex = isBull ? prefs.wickBullColor : prefs.wickBearColor;
      return {
        color: prefs.showCandleBody ? bodyHex : "transparent",
        borderColor: prefs.showCandleBorders ? borderHex : "transparent",
        wickColor: prefs.showCandleWick ? wickHex : "transparent",
      };
    };

    const prevMeta = seriesMetaRef.current;
    const firstTime = displayCandles[0]?.time ?? null;
    const lastBar = displayCandles[displayCandles.length - 1] ?? null;
    const prevLastBar = displayCandles.length > 1 ? displayCandles[displayCandles.length - 2]! : null;
    const lastTime = lastBar?.time ?? null;
    const isLineLike = chartType === "line" || chartType === "area" || chartType === "baseline" || chartType === "kagi";

    const canIncrementalUpdate =
      Boolean(mainSeriesRef.current) &&
      prevMeta.structuralKey === structuralKey &&
      prevMeta.len > 0 &&
      displayCandles.length >= prevMeta.len &&
      displayCandles.length <= prevMeta.len + 1 &&
      prevMeta.firstTime === firstTime &&
      lastBar !== null &&
      prevMeta.lastTime !== null &&
      lastBar.time >= prevMeta.lastTime &&
      indicators.length === 0 &&
      !customStudyExpr;

    if (canIncrementalUpdate && mainSeriesRef.current && lastBar) {
      if (isLineLike) {
        mainSeriesRef.current.update({ time: lastBar.time as UTCTimestamp, value: lastBar.close });
      } else if (chartType === "bar") {
        const bc = barColorsAt(lastBar, prevLastBar);
        mainSeriesRef.current.update({
          time: lastBar.time as UTCTimestamp,
          open: lastBar.open,
          high: lastBar.high,
          low: lastBar.low,
          close: lastBar.close,
          color: bc.color,
        });
      } else {
        const bc = barColorsAt(lastBar, prevLastBar);
        mainSeriesRef.current.update({
          time: lastBar.time as UTCTimestamp,
          open: lastBar.open,
          high: lastBar.high,
          low: lastBar.low,
          close: lastBar.close,
          color: chartType === "hollow" && (prefs.colorBarsBasedOnPrevClose && prevLastBar ? lastBar.close >= prevLastBar.close : lastBar.close >= lastBar.open) ? "transparent" : bc.color,
          borderColor: bc.borderColor,
          wickColor: bc.wickColor,
        });
      }
      const rawLast = candles[candles.length - 1];
      if (volSeriesRef.current && rawLast) {
        volSeriesRef.current.update({
          time: rawLast.time as UTCTimestamp,
          value: rawLast.volume ?? 0,
          color: rawLast.close >= rawLast.open ? "rgba(8,153,129,0.32)" : "rgba(242,54,69,0.32)",
        });
      }
      seriesMetaRef.current = {
        structuralKey,
        firstTime,
        lastTime,
        len: displayCandles.length,
        hasVol,
      };
      renderOverlay();
      return;
    }

    if (mainSeriesRef.current) {
      try { chart.removeSeries(mainSeriesRef.current); } catch {}
      mainSeriesRef.current = null;
    }
    if (volSeriesRef.current) {
      try { chart.removeSeries(volSeriesRef.current); } catch {}
      volSeriesRef.current = null;
    }
    for (const es of extraSeriesRef.current) {
      try { chart.removeSeries(es); } catch {}
    }
    extraSeriesRef.current = [];
    priceLinesRef.current = [];

    const priceFormat = {
      type: "price" as const,
      precision: effectiveDecimals,
      minMove: Math.pow(10, -effectiveDecimals),
    };

    let mainSeries: ISeriesApi<any>;
    if (chartType === "bar") {
      mainSeries = chart.addSeries(BarSeries, { upColor: prefs.bullColor, downColor: prefs.bearColor, priceFormat });
    } else if (chartType === "line" || chartType === "kagi") {
      mainSeries = chart.addSeries(LineSeries, { color: "#2962FF", lineWidth: 2, priceFormat });
    } else if (chartType === "area") {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor: "#2962FF",
        topColor: "rgba(41,98,255,0.28)",
        bottomColor: "rgba(41,98,255,0.02)",
        lineWidth: 2,
        priceFormat,
      });
    } else if (chartType === "baseline") {
      const baseP = displayCandles[0]?.close ?? 0;
      mainSeries = chart.addSeries(BaselineSeries, {
        baseValue: { type: "price", price: baseP },
        topLineColor: prefs.bullColor,
        bottomLineColor: prefs.bearColor,
        priceFormat,
      });
    } else if (chartType === "hollow") {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: "transparent",
        downColor: prefs.showCandleBody ? prefs.bearColor : "transparent",
        borderVisible: prefs.showCandleBorders,
        borderUpColor: prefs.borderBullColor,
        borderDownColor: prefs.borderBearColor,
        wickVisible: prefs.showCandleWick,
        wickUpColor: prefs.wickBullColor,
        wickDownColor: prefs.wickBearColor,
        priceFormat,
      });
    } else {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: prefs.showCandleBody ? prefs.bullColor : "transparent",
        downColor: prefs.showCandleBody ? prefs.bearColor : "transparent",
        borderVisible: prefs.showCandleBorders,
        borderUpColor: prefs.borderBullColor,
        borderDownColor: prefs.borderBearColor,
        wickVisible: prefs.showCandleWick,
        wickUpColor: prefs.wickBullColor,
        wickDownColor: prefs.wickBearColor,
        priceFormat,
      });
    }
    mainSeriesRef.current = mainSeries;

    if (displayCandles.length > 0) {
      if (isLineLike) {
        mainSeries.setData(displayCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
      } else {
        mainSeries.setData(
          displayCandles.map((c, idx) => {
            const prevBar = idx > 0 ? displayCandles[idx - 1]! : null;
            const bc = barColorsAt(c, prevBar);
            const isBull = prefs.colorBarsBasedOnPrevClose && prevBar ? c.close >= prevBar.close : c.close >= c.open;
            if (chartType === "bar") {
              return {
                time: c.time as UTCTimestamp,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,
                color: bc.color,
              };
            }
            return {
              time: c.time as UTCTimestamp,
              open: c.open,
              high: c.high,
              low: c.low,
              close: c.close,
              color: chartType === "hollow" && isBull ? "transparent" : bc.color,
              borderColor: bc.borderColor,
              wickColor: bc.wickColor,
            };
          }),
        );
      }
    }

    // Volume Overlay (only when genuine volume data exists)
    if (hasVol) {
      const volS = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "vol" });
      chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      volS.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume ?? 0,
          color: c.close >= c.open ? "rgba(8,153,129,0.32)" : "rgba(242,54,69,0.32)",
        })),
      );
      volSeriesRef.current = volS;
    }

    // Compare Symbols (% normalized series)
    for (const cmp of compareData) {
      if (cmp.candles.length === 0) continue;
      const baseP = cmp.candles[0]!.close || 1;
      const s = chart.addSeries(LineSeries, { color: cmp.color, lineWidth: 1, priceScaleId: "cmp" });
      s.setData(cmp.candles.map((c) => ({ time: c.time as UTCTimestamp, value: ((c.close - baseP) / baseP) * 100 })));
      extraSeriesRef.current.push(s);
    }

    // Indicators
    let subPane = 1;
    for (const out of indicatorOutputs) {
      const targetPane = out.pane === "subpane" ? subPane : 0;
      let addedSub = false;
      for (const pl of out.plots) {
        if (pl.data.length === 0) continue;
        if (pl.kind === "histogram") {
          const hs = chart.addSeries(HistogramSeries, {}, targetPane);
          hs.setData(pl.data.map((d) => ({ time: d.time as UTCTimestamp, value: d.value, ...(d.color ? { color: d.color } : {}) })));
          extraSeriesRef.current.push(hs);
        } else {
          const ls = chart.addSeries(LineSeries, {
            color: pl.color,
            lineWidth: pl.lineWidth,
            priceLineVisible: false,
            lastValueVisible: targetPane > 0,
            ...(pl.kind === "dots" ? { lineVisible: false, pointMarkersVisible: true } : {}),
          }, targetPane);
          ls.setData(pl.data.map((d) => ({ time: d.time as UTCTimestamp, value: d.value })));
          extraSeriesRef.current.push(ls);
        }
        addedSub = true;
      }
      if (out.horizontalLevels) {
        for (const hl of out.horizontalLevels) {
          priceLinesRef.current.push(
            mainSeries.createPriceLine({
              price: hl.price,
              color: hl.color,
              lineWidth: 1,
              lineStyle: 2,
              axisLabelVisible: true,
              title: hl.title,
            }),
          );
        }
      }
      if (out.pane === "subpane" && addedSub) subPane++;
    }

    // Custom Mathematical Formula Study
    if (customStudyResult?.ok && customStudyResult.values.length > 0) {
      const cs = chart.addSeries(LineSeries, { color: "#AB47BC", lineWidth: 2 });
      cs.setData(customStudyResult.values.map((v) => ({ time: v.time as UTCTimestamp, value: v.value })));
      extraSeriesRef.current.push(cs);
    }

    // Virtual Paper Trades markers & SL/TP lines
    const symTrades = prefs.showPositionsOnChart ? virtualTrades.filter((t) => t.symbol === symbol) : [];
    if (symTrades.length > 0) {
      createSeriesMarkers(
        mainSeries,
        symTrades
          .map((t) => ({
            time: t.openTime as UTCTimestamp,
            position: (t.direction === "BUY" ? "belowBar" : "aboveBar") as "belowBar" | "aboveBar",
            color: t.direction === "BUY" ? "#089981" : "#F23645",
            shape: (t.direction === "BUY" ? "arrowUp" : "arrowDown") as "arrowUp" | "arrowDown",
            text: `${t.direction} @ ${t.entryPrice.toFixed(effectiveDecimals)}`,
          }))
          .sort((a, b) => Number(a.time) - Number(b.time)),
      );
      for (const tr of symTrades.filter((x) => x.status === "OPEN")) {
        priceLinesRef.current.push(
          mainSeries.createPriceLine({ price: tr.entryPrice, color: "#2962FF", lineWidth: 1, title: `${tr.direction}` }),
        );
        if (tr.stopLoss > 0) {
          priceLinesRef.current.push(mainSeries.createPriceLine({ price: tr.stopLoss, color: "#F23645", lineWidth: 1, lineStyle: 2, title: "SL" }));
        }
        if (tr.takeProfit > 0) {
          priceLinesRef.current.push(mainSeries.createPriceLine({ price: tr.takeProfit, color: "#089981", lineWidth: 1, lineStyle: 2, title: "TP" }));
        }
      }
    }

    seriesMetaRef.current = {
      structuralKey,
      firstTime,
      lastTime,
      len: displayCandles.length,
      hasVol,
    };

    // Match TradingView initial zoom & auto-scroll: show the latest ~140 bars cleanly on symbol/timeframe switch
    const vpKey = `${symbol}|${timeframe}`;
    if (displayCandles.length > 0 && initialViewportKeyRef.current !== vpKey) {
      initialViewportKeyRef.current = vpKey;
      const len = displayCandles.length;
      const visibleBars = Math.min(len, 140);
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, len - visibleBars),
        to: len + 8,
      });
    }
    renderOverlay();
  }, [
    candles,
    chartType,
    compareData,
    customStudyExpr,
    customStudyResult,
    displayCandles,
    effectiveDecimals,
    indicatorOutputs,
    indicators,
    prefs.bearColor,
    prefs.borderBearColor,
    prefs.borderBullColor,
    prefs.bullColor,
    prefs.colorBarsBasedOnPrevClose,
    prefs.showCandleBody,
    prefs.showCandleBorders,
    prefs.showCandleWick,
    prefs.showPositionsOnChart,
    prefs.showVolume,
    prefs.theme,
    prefs.wickBearColor,
    prefs.wickBullColor,
    renderOverlay,
    symbol,
    timeframe,
    virtualTrades,
  ]);

  // O(1) Bid / Ask horizontal lines without rebuilding series on ticks
  useEffect(() => {
    const ms = mainSeriesRef.current;
    if (!ms) return;
    for (const pl of bidAskLinesRef.current) {
      try { ms.removePriceLine(pl); } catch {}
    }
    bidAskLinesRef.current = [];

    if (prefs.showBidAsk && lastBidAsk?.bid) {
      bidAskLinesRef.current.push(
        ms.createPriceLine({ price: lastBidAsk.bid, color: "#089981", lineWidth: 1, lineStyle: 1, title: "BID" }),
      );
    }
    if (prefs.showBidAsk && lastBidAsk?.ask) {
      bidAskLinesRef.current.push(
        ms.createPriceLine({ price: lastBidAsk.ask, color: "#F23645", lineWidth: 1, lineStyle: 1, title: "ASK" }),
      );
    }
  }, [lastBidAsk, prefs.showBidAsk, candles, chartType]);

  useEffect(() => {
    renderOverlay();
  }, [drawings, draft, selectedDrawingId, renderOverlay]);

  useEffect(() => {
    if (fitTrigger > 0) chartRef.current?.timeScale().fitContent();
  }, [fitTrigger]);

  useEffect(() => {
    if (resetViewTrigger > 0 && chartRef.current) {
      chartRef.current.timeScale().resetTimeScale();
      chartRef.current.priceScale("right").applyOptions({ autoScale: true });
      const len = displayCandles.length;
      if (len > 0) {
        const visibleBars = Math.min(len, 140);
        chartRef.current.timeScale().setVisibleLogicalRange({
          from: Math.max(0, len - visibleBars),
          to: len + 8,
        });
      }
    }
  }, [resetViewTrigger, displayCandles.length]);

  useEffect(() => {
    if (!scrollToTimeSec || !chartRef.current || displayCandles.length === 0) return;
    let idx = displayCandles.findIndex((c) => c.time >= scrollToTimeSec);
    if (idx < 0) idx = displayCandles.length - 1;
    chartRef.current.timeScale().setVisibleLogicalRange({
      from: Math.max(0, idx - 25),
      to: Math.min(displayCandles.length + 8, idx + 85),
    });
  }, [scrollToTimeSec, displayCandles]);

  // Pointer & Drawing Handlers
  const hitTest = useCallback(
    (px: number, py: number): { id: string; mode: "move" | "anchor"; anchorIdx?: number } | null => {
      if (hideAllDrawings) return null;
      for (let i = drawings.length - 1; i >= 0; i--) {
        const d = drawings[i]!;
        if (!d.visible) continue;
        const pts = d.anchors
          .map((a) => ({ x: timeToX(a.time), y: priceToY(a.price) }))
          .filter((p): p is { x: number; y: number } => p.x !== null && p.y !== null);
        for (let aIdx = 0; aIdx < pts.length; aIdx++) {
          if (Math.hypot(px - pts[aIdx]!.x, py - pts[aIdx]!.y) <= 9) {
            return { id: d.id, mode: "anchor", anchorIdx: aIdx };
          }
        }
        if (d.toolType === "horizontal" && pts[0] && Math.abs(py - pts[0].y) <= 6) return { id: d.id, mode: "move" };
        if (d.toolType === "vertical" && pts[0] && Math.abs(px - pts[0].x) <= 6) return { id: d.id, mode: "move" };
        if (pts.length >= 2) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          if (px >= Math.min(...xs) - 6 && px <= Math.max(...xs) + 6 && py >= Math.min(...ys) - 6 && py <= Math.max(...ys) + 6) {
            return { id: d.id, mode: "move" };
          }
        }
      }
      return null;
    },
    [drawings, hideAllDrawings, priceToY, timeToX],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    setTplSubOpen(false);
    setShowTplSaveInput(false);
    if (e.button === 2) return;
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x > rect.width - 70 || y > rect.height - 28) return;

    if (replaySelectingCandle && displayCandles.length > 0) {
      const t = xToTime(x);
      if (t !== null) {
        let best = 0;
        let minD = Infinity;
        for (let i = 0; i < displayCandles.length; i++) {
          const diff = Math.abs(displayCandles[i]!.time - t);
          if (diff < minD) {
            minD = diff;
            best = i;
          }
        }
        onReplayCandleSelect(best, displayCandles[best]!);
      }
      return;
    }

    const anchor = toAnchor(x, y);
    if (!anchor) return;

    if (activeTool === "eraser") {
      e.stopPropagation();
      const hit = hitTest(x, y);
      if (hit) onDeleteDrawing(hit.id);
      return;
    }

    const isSelectCursor = activeTool === "crosshair" || activeTool === "dot" || activeTool === "arrowCursor";
    if (!isSelectCursor) {
      e.stopPropagation();
      const toolType = activeTool as SuperchartDrawing["toolType"];

      if (["text", "note", "callout", "priceLabel", "flag", "arrowMarker"].includes(toolType)) {
        if (toolType === "priceLabel") {
          onAddDrawing({
            id: crypto.randomUUID(),
            symbol,
            timeframe,
            toolType,
            anchors: [anchor],
            style: { color: "#2962FF", lineWidth: 2, lineStyle: "solid", fillOpacity: 0.15 },
            locked: false,
            visible: true,
            createdAt: new Date().toISOString(),
          });
          if (!stayInDrawingMode) onToolComplete();
        } else {
          setTextInputState({ toolType, anchor, x, y, val: "" });
        }
        return;
      }

      if (toolType === "horizontal" || toolType === "horizontalRay" || toolType === "vertical") {
        onAddDrawing({
          id: crypto.randomUUID(),
          symbol,
          timeframe,
          toolType,
          anchors: [anchor],
          style: { color: "#2962FF", lineWidth: 2, lineStyle: "solid", fillOpacity: 0.15 },
          locked: false,
          visible: true,
          createdAt: new Date().toISOString(),
        });
        if (!stayInDrawingMode) onToolComplete();
        return;
      }

      if (toolType === "longPosition" || toolType === "shortPosition") {
        const isL = toolType === "longPosition";
        const off = Math.max(symInfo.pipSize * 15, anchor.price * 0.004);
        const created: SuperchartDrawing = {
          id: crypto.randomUUID(),
          symbol,
          timeframe,
          toolType,
          anchors: [
            anchor,
            { time: anchor.time + secPerBar * 14, price: isL ? anchor.price + off * 2 : anchor.price - off * 2 },
            { time: anchor.time + secPerBar * 14, price: isL ? anchor.price - off : anchor.price + off },
          ],
          style: { color: isL ? "#089981" : "#F23645", lineWidth: 2, lineStyle: "solid", fillOpacity: 0.2 },
          locked: false,
          visible: true,
          createdAt: new Date().toISOString(),
        };
        onAddDrawing(created);
        onSelectDrawing(created.id);
        if (!stayInDrawingMode) onToolComplete();
        return;
      }

      // Multi-click & 2-click tools + barsPattern
      const neededClicks = MULTI_CLICK_TOOLS[toolType] ?? 2;
      if (!draft) {
        setDraft({
          id: crypto.randomUUID(),
          symbol,
          timeframe,
          toolType,
          anchors: toolType === "brush" || toolType === "highlighter" ? [anchor] : [anchor, anchor],
          style: { color: "#2962FF", lineWidth: 2, lineStyle: "solid", fillOpacity: 0.14 },
          locked: false,
          visible: true,
          createdAt: new Date().toISOString(),
        });
      } else if (draft.anchors.length < neededClicks) {
        setDraft({ ...draft, anchors: [...draft.anchors.slice(0, -1), anchor, anchor] });
      } else {
        let finalized = { ...draft };
        if (toolType === "barsPattern" && displayCandles.length > 0) {
          const tMin = Math.min(finalized.anchors[0]!.time, finalized.anchors[1]!.time);
          const tMax = Math.max(finalized.anchors[0]!.time, finalized.anchors[1]!.time);
          const sub = displayCandles.filter((c) => c.time >= tMin && c.time <= tMax);
          if (sub.length > 0) {
            const pBase = sub[0]!.open;
            finalized = {
              ...finalized,
              style: {
                ...finalized.style,
                patternCandles: sub.map((c, idx) => ({
                  offsetBars: idx,
                  openD: c.open - pBase,
                  highD: c.high - pBase,
                  lowD: c.low - pBase,
                  closeD: c.close - pBase,
                })),
              },
            };
          }
        }
        onAddDrawing(finalized);
        onSelectDrawing(finalized.id);
        setDraft(null);
        if (!stayInDrawingMode) onToolComplete();
      }
      return;
    }

    const hit = hitTest(x, y);
    if (hit) {
      e.stopPropagation();
      const target = drawings.find((d) => d.id === hit.id);
      if (target) {
        onSelectDrawing(target.id);
        if (!target.locked && !lockAllDrawings) {
          dragRef.current = {
            id: target.id,
            mode: hit.mode,
            ...(hit.anchorIdx !== undefined ? { anchorIdx: hit.anchorIdx } : {}),
            startPointer: anchor,
            initialAnchors: target.anchors.map((a) => ({ ...a })),
          };
        }
      }
    } else if (selectedDrawingId) {
      onSelectDrawing(null);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (replaySelectingCandle) {
      setReplayHoverX(x);
      renderOverlay();
      return;
    }
    const anchor = toAnchor(x, y);
    if (!anchor) return;

    if (draft) {
      if (draft.toolType === "brush" || draft.toolType === "highlighter") {
        setDraft((p) => (p ? { ...p, anchors: [...p.anchors, anchor] } : null));
      } else {
        setDraft((p) => (p ? { ...p, anchors: [...p.anchors.slice(0, -1), anchor] } : null));
      }
      return;
    }

    if (dragRef.current) {
      const dr = dragRef.current;
      const target = drawings.find((d) => d.id === dr.id);
      if (!target) return;
      const dt = anchor.time - dr.startPointer.time;
      const dp = anchor.price - dr.startPointer.price;
      const nextAnchors =
        dr.mode === "anchor" && dr.anchorIdx !== undefined
          ? dr.initialAnchors.map((a, idx) => (idx === dr.anchorIdx ? anchor : a))
          : dr.initialAnchors.map((a) => ({ time: a.time + dt, price: a.price + dp }));
      onUpdateDrawing({ ...target, anchors: nextAnchors });
    }
  };

  const onPointerUp = () => {
    if (draft && (draft.toolType === "brush" || draft.toolType === "highlighter")) {
      onAddDrawing(draft);
      setDraft(null);
      if (!stayInDrawingMode) onToolComplete();
    }
    dragRef.current = null;
  };

  const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId) ?? null;
  const activeCandle = hoveredCandle ?? (candles.length > 0 ? candles[candles.length - 1]! : null);
  const activeCandleIdx = useMemo(() => {
    if (!activeCandle) return -1;
    return candles.findIndex((c) => c.time === activeCandle.time);
  }, [candles, activeCandle]);
  const prevRefCandle = activeCandleIdx > 0 ? candles[activeCandleIdx - 1]! : null;
  const upCandle = activeCandle
    ? prefs.colorBarsBasedOnPrevClose && prevRefCandle
      ? activeCandle.close >= prevRefCandle.close
      : activeCandle.close >= activeCandle.open
    : true;
  const barRefPrice = prevRefCandle?.close ?? activeCandle?.open ?? 0;
  const barDiff = activeCandle ? activeCandle.close - barRefPrice : 0;
  const barDiffPct = activeCandle && barRefPrice > 0 ? (barDiff / barRefPrice) * 100 : 0;

  const statusTitleText = useMemo(() => {
    if (prefs.statusLineTitleMode === "Ticker") return symbol === "DXY" ? "TVC:DXY" : symbol;
    if (prefs.statusLineTitleMode === "Ticker and description") {
      return `${symbol === "DXY" ? "TVC:DXY" : symbol} · ${symInfo.description}`;
    }
    return symInfo.description;
  }, [prefs.statusLineTitleMode, symbol, symInfo.description]);

  const handleResetViewAction = () => {
    if (!chartRef.current) return;
    chartRef.current.timeScale().resetTimeScale();
    chartRef.current.priceScale("right").applyOptions({ autoScale: true });
    const len = displayCandles.length;
    if (len > 0) {
      const visibleBars = Math.min(len, 140);
      chartRef.current.timeScale().setVisibleLogicalRange({
        from: Math.max(0, len - visibleBars),
        to: len + 8,
      });
    }
  };

  const handlePasteAction = async (fallbackPrice: number | null) => {
    if (copiedDrawingRef.current) {
      onDuplicateDrawing(copiedDrawingRef.current);
      toast.success("Pasted chart drawing.");
      return;
    }
    let priceToPaste: number | null = copiedPriceRef.current;
    if (priceToPaste === null && typeof navigator !== "undefined" && navigator.clipboard?.readText) {
      try {
        const clip = (await navigator.clipboard.readText()).trim();
        const num = Number(clip);
        if (Number.isFinite(num) && num > 0) priceToPaste = num;
      } catch {
        // clipboard read blocked by browser permissions; fall back cleanly
      }
    }
    const targetPrice = priceToPaste ?? fallbackPrice;
    if (targetPrice !== null && Number.isFinite(targetPrice)) {
      const anchorTime = activeCandle?.time ?? Math.floor(Date.now() / 1000);
      onAddDrawing({
        id: crypto.randomUUID ? crypto.randomUUID() : `dr-${Date.now()}`,
        symbol,
        timeframe,
        toolType: "horizontal",
        anchors: [{ time: anchorTime, price: targetPrice }],
        style: { color: "#2962FF", lineWidth: 1.5, lineStyle: "dashed", fillOpacity: 0.1 },
        locked: false,
        visible: true,
        createdAt: new Date().toISOString(),
      });
      toast.success(`Pasted horizontal price line @ ${targetPrice.toFixed(effectiveDecimals)}`);
    } else {
      toast.info("Nothing on chart clipboard to paste.");
    }
  };

  const hudBgStyle = prefs.statusLineBackground
    ? {
        background: isDark
          ? `rgba(19, 23, 34, ${(prefs.statusLineBgOpacity / 100) * 0.85})`
          : `rgba(255, 255, 255, ${(prefs.statusLineBgOpacity / 100) * 0.92})`,
        padding: "4px 8px",
        borderRadius: 6,
      }
    : undefined;

  return (
    <div
      className="tvsc-chart-wrap"
      onPointerDownCapture={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onContextMenu={(e) => {
        e.preventDefault();
        const rect = overlayRef.current?.getBoundingClientRect();
        const px = rect ? e.clientX - rect.left : 0;
        const py = rect ? e.clientY - rect.top : 0;
        const p = yToPrice(py) ?? activeCandle?.close ?? null;
        const t = xToTime(px);
        setTplSubOpen(false);
        setShowTplSaveInput(false);
        setContextMenu({ x: e.clientX, y: e.clientY, price: p, time: t });
      }}
      style={{
        cursor: replaySelectingCandle
          ? "col-resize"
          : activeTool === "dot" || activeTool !== "crosshair"
            ? "crosshair"
            : undefined,
      }}
    >
      {/* Top-Left TradingView Status Line & OHLC HUD */}
      <div className="tvsc-hud" style={hudBgStyle}>
        <div className="tvsc-hud-row">
          {prefs.statusLineLogo && (
            <span
              style={{
                width: 18,
                height: 18,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #FF3D00 0%, #FF006E 100%)",
                color: "#ffffff",
                fontSize: 9.5,
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {symbol.slice(0, 2)}
            </span>
          )}
          {prefs.statusLineTitle && (
            <strong style={{ fontSize: 13.5 }}>{statusTitleText}</strong>
          )}
          <span style={{ opacity: 0.7 }}>· {timeframe} · {chartType}</span>
          {prefs.statusLineOpenMarketStatus && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 11,
                fontWeight: 600,
                color:
                  lastBidAsk?.tradeable === false || lastBidAsk?.marketState === "closed"
                    ? "#F59E0B"
                    : lastBidAsk?.stale
                      ? "#F59E0B"
                      : "#089981",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "currentColor",
                  display: "inline-block",
                }}
              />
              {lastBidAsk?.tradeable === false || lastBidAsk?.marketState === "closed"
                ? "Market Closed"
                : lastBidAsk?.stale
                  ? "Stale"
                  : isLiveStreaming
                    ? "Market Open"
                    : "Loaded"}
            </span>
          )}
          {countdownText && (
            <span
              style={{
                fontFamily: "monospace",
                fontSize: 11,
                padding: "1px 6px",
                borderRadius: 4,
                background: "var(--tv-accent-soft)",
                color: "var(--tv-accent)",
              }}
            >
              ⏱ {countdownText}
            </span>
          )}
          {loadingCandles && (
            <span
              style={{
                fontSize: 11,
                padding: "1px 6px",
                borderRadius: 4,
                background: "rgba(41, 98, 255, 0.16)",
                color: "var(--tv-accent)",
                fontWeight: 600,
              }}
            >
              Loading...
            </span>
          )}
          {prefs.statusLineChartValues && activeCandle && (
            <div style={{ fontFamily: "monospace", display: "flex", gap: 7, fontSize: 11.5 }}>
              <span>O <strong style={{ color: upCandle ? prefs.bullColor : prefs.bearColor }}>{activeCandle.open.toFixed(effectiveDecimals)}</strong></span>
              <span>H <strong style={{ color: upCandle ? prefs.bullColor : prefs.bearColor }}>{activeCandle.high.toFixed(effectiveDecimals)}</strong></span>
              <span>L <strong style={{ color: upCandle ? prefs.bullColor : prefs.bearColor }}>{activeCandle.low.toFixed(effectiveDecimals)}</strong></span>
              <span>C <strong style={{ color: upCandle ? prefs.bullColor : prefs.bearColor }}>{activeCandle.close.toFixed(effectiveDecimals)}</strong></span>
            </div>
          )}
          {prefs.statusLineBarChange && activeCandle && (
            <span
              style={{
                fontFamily: "monospace",
                fontSize: 11.5,
                fontWeight: 600,
                color: barDiff >= 0 ? prefs.bullColor : prefs.bearColor,
              }}
            >
              {barDiff >= 0 ? "+" : ""}
              {barDiff.toFixed(effectiveDecimals)} ({barDiff >= 0 ? "+" : ""}
              {barDiffPct.toFixed(2)}%)
            </span>
          )}
          {prefs.statusLineVolume && activeCandle?.volume !== undefined && activeCandle.volume > 0 && (
            <span style={{ fontFamily: "monospace", fontSize: 11.5, color: "var(--tv-text-muted)" }}>
              Vol <strong>{activeCandle.volume.toLocaleString()}</strong>
            </span>
          )}
          {prefs.statusLineLastDayChange && activeQuoteChangePct != null && (
            <span
              style={{
                fontFamily: "monospace",
                fontSize: 11,
                padding: "1px 5px",
                borderRadius: 4,
                background: activeQuoteChangePct >= 0 ? "rgba(8,153,129,0.14)" : "rgba(242,54,69,0.14)",
                color: activeQuoteChangePct >= 0 ? "#089981" : "#F23645",
              }}
            >
              24h {activeQuoteChangePct >= 0 ? "+" : ""}
              {activeQuoteChangePct.toFixed(2)}%
            </span>
          )}
          {lastBidAsk?.bid != null && lastBidAsk?.ask != null && (
            <div style={{ fontFamily: "monospace", display: "flex", alignItems: "center", gap: 6, fontSize: 11, opacity: 0.95 }}>
              <span style={{ color: "#089981" }}>Bid {lastBidAsk.bid.toFixed(effectiveDecimals)}</span>
              <span style={{ color: "#F23645" }}>Ask {lastBidAsk.ask.toFixed(effectiveDecimals)}</span>
              {lastBidAsk.mid != null && (
                <span style={{ color: "var(--tv-text)" }}>Mid {lastBidAsk.mid.toFixed(effectiveDecimals)}</span>
              )}
              {lastBidAsk.spreadPips != null ? (
                <span style={{ color: "var(--tv-text-muted)" }}>
                  Spread {lastBidAsk.spreadPips.toFixed(1)}p
                </span>
              ) : lastBidAsk.spread != null ? (
                <span style={{ color: "var(--tv-text-muted)" }}>
                  Spread {lastBidAsk.spread.toFixed(effectiveDecimals)}
                </span>
              ) : null}
              {lastBidAsk.lastUpdateMs != null && (
                <span style={{ color: "var(--tv-text-muted)" }}>
                  {new Date(lastBidAsk.lastUpdateMs).toISOString().slice(11, 19)} UTC
                </span>
              )}
            </div>
          )}
        </div>
        {indicatorOutputs.length > 0 && (
          <div className="tvsc-hud-row" style={{ fontSize: 11 }}>
            {indicatorOutputs.map((io) => (
              <span key={io.id} style={{ color: io.plots[0]?.color || "var(--tv-accent)" }}>
                {io.name}: <strong>{io.latestReadout}</strong>
              </span>
            ))}
          </div>
        )}
        {/* Interactive On-Chart Buy / Sell Buttons (Status Line -> Buy/sell buttons) */}
        {prefs.statusLineBuySell && (
          <div>
            {(() => {
              const sellPrice = lastBidAsk?.bid ?? activeCandle?.close ?? 0;
              const buyPrice = lastBidAsk?.ask ?? activeCandle?.close ?? 0;
              const spreadDisplay =
                lastBidAsk?.spreadPips != null
                  ? lastBidAsk.spreadPips.toFixed(1)
                  : lastBidAsk?.spread != null
                    ? lastBidAsk.spread.toFixed(effectiveDecimals)
                    : "0.0";
              return (
                <div className="tvsc-chart-buysell">
                  <button
                    type="button"
                    className="tvsc-bs-btn tvsc-bs-sell"
                    onClick={() => onQuickOrder?.("SELL", "MARKET", sellPrice, "On-chart SELL")}
                    title={`Sell ${symbol} @ ${sellPrice.toFixed(effectiveDecimals)}`}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700, fontFamily: "monospace" }}>
                      {sellPrice.toFixed(effectiveDecimals)}
                    </span>
                    <span style={{ fontSize: 9.5, opacity: 0.9 }}>SELL</span>
                  </button>
                  <div className="tvsc-bs-spread" title="Current Spread">
                    {spreadDisplay}
                  </div>
                  <button
                    type="button"
                    className="tvsc-bs-btn tvsc-bs-buy"
                    onClick={() => onQuickOrder?.("BUY", "MARKET", buyPrice, "On-chart BUY")}
                    title={`Buy ${symbol} @ ${buyPrice.toFixed(effectiveDecimals)}`}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700, fontFamily: "monospace" }}>
                      {buyPrice.toFixed(effectiveDecimals)}
                    </span>
                    <span style={{ fontSize: 9.5, opacity: 0.9 }}>BUY</span>
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Main Chart Engine Container */}
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {/* Drawings & Overlay Canvas */}
      <canvas
        ref={overlayRef}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents:
            !["crosshair", "dot", "arrowCursor"].includes(activeTool) || replaySelectingCandle ? "auto" : "none",
          zIndex: 8,
        }}
      />

      {/* Transparent Bottom-Left DFX Supercharts Watermark (never TradingView logo) */}
      {prefs.showWatermark && <div className="tvsc-watermark">DFX SUPERCHARTS</div>}

      {/* Annotation Popover */}
      {textInputState && (
        <div
          style={{
            position: "fixed",
            left: Math.min(window.innerWidth - 260, textInputState.x + 60),
            top: Math.max(60, textInputState.y),
            zIndex: 10002,
            background: "var(--tv-surface)",
            border: "1px solid var(--tv-border)",
            borderRadius: 6,
            padding: 8,
            display: "flex",
            gap: 6,
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <input
            autoFocus
            className="tvsc-input"
            placeholder="Annotation text..."
            value={textInputState.val}
            onChange={(e) => setTextInputState({ ...textInputState, val: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && textInputState.val.trim()) {
                onAddDrawing({
                  id: crypto.randomUUID(),
                  symbol,
                  timeframe,
                  toolType: textInputState.toolType,
                  anchors: [textInputState.anchor],
                  style: { color: "#2962FF", lineWidth: 2, lineStyle: "solid", fillOpacity: 0.16, text: textInputState.val.trim() },
                  locked: false,
                  visible: true,
                  createdAt: new Date().toISOString(),
                });
                setTextInputState(null);
                if (!stayInDrawingMode) onToolComplete();
              }
            }}
            style={{ width: 170 }}
          />
          <button
            type="button"
            className="tvsc-btn-primary"
            onClick={() => {
              if (!textInputState.val.trim()) return;
              onAddDrawing({
                id: crypto.randomUUID(),
                symbol,
                timeframe,
                toolType: textInputState.toolType,
                anchors: [textInputState.anchor],
                style: { color: "#2962FF", lineWidth: 2, lineStyle: "solid", fillOpacity: 0.16, text: textInputState.val.trim() },
                locked: false,
                visible: true,
                createdAt: new Date().toISOString(),
              });
              setTextInputState(null);
              if (!stayInDrawingMode) onToolComplete();
            }}
          >
            Add
          </button>
        </div>
      )}

      {/* Selected Drawing Properties Toolbar */}
      {selectedDrawing && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            bottom: 36,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 25,
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "5px 10px",
            borderRadius: 6,
            background: "var(--tv-surface)",
            border: "1px solid var(--tv-border)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
          }}
        >
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onUpdateDrawing({ ...selectedDrawing, style: { ...selectedDrawing.style, color: c } })}
              style={{
                width: 14,
                height: 14,
                borderRadius: "50%",
                background: c,
                border: selectedDrawing.style.color === c ? "2px solid #fff" : "1px solid var(--tv-border)",
                cursor: "pointer",
              }}
            />
          ))}
          <select
            className="tvsc-input"
            style={{ width: 52, height: 24, fontSize: 11 }}
            value={selectedDrawing.style.lineWidth}
            onChange={(e) =>
              onUpdateDrawing({ ...selectedDrawing, style: { ...selectedDrawing.style, lineWidth: Number(e.target.value) } })
            }
          >
            <option value={1}>1px</option>
            <option value={2}>2px</option>
            <option value={3}>3px</option>
            <option value={4}>4px</option>
          </select>
          <select
            className="tvsc-input"
            style={{ width: 68, height: 24, fontSize: 11 }}
            value={selectedDrawing.style.lineStyle}
            onChange={(e) =>
              onUpdateDrawing({ ...selectedDrawing, style: { ...selectedDrawing.style, lineStyle: e.target.value as any } })
            }
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dash</option>
            <option value="dotted">Dot</option>
          </select>
          <button
            type="button"
            className="tvsc-btn"
            onClick={() => onDuplicateDrawing(selectedDrawing)}
            title="Duplicate Drawing"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            className="tvsc-btn"
            onClick={() => onUpdateDrawing({ ...selectedDrawing, locked: !selectedDrawing.locked })}
            title={selectedDrawing.locked ? "Unlock" : "Lock"}
          >
            {selectedDrawing.locked ? <Lock size={13} /> : <TvIconUnlock size={13} />}
          </button>
          <button
            type="button"
            className="tvsc-btn"
            onClick={() => onSaveDrawingTemplate(selectedDrawing)}
            title="Save Drawing Style Template"
          >
            Save Tpl
          </button>
          {drawingTemplates.length > 0 && (
            <select
              className="tvsc-input"
              style={{ width: 72, height: 24, fontSize: 11 }}
              value=""
              onChange={(e) => {
                const tpl = drawingTemplates.find((t) => t.id === e.target.value);
                if (tpl) onUpdateDrawing({ ...selectedDrawing, style: { ...selectedDrawing.style, ...tpl.style } });
              }}
            >
              <option value="">Templates</option>
              {drawingTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="tvsc-btn"
            style={{ color: "#f23645" }}
            onClick={() => onDeleteDrawing(selectedDrawing.id)}
            title="Delete Drawing"
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}

      {/* TradingView-Style Floating Chart Context Menu */}
      {contextMenu && (() => {
        const menuLeft = Math.min(Math.max(8, window.innerWidth - 324), contextMenu.x);
        const menuTop = Math.min(Math.max(8, window.innerHeight - 445), contextMenu.y);
        const subLeft = menuLeft + 314 + 210 < window.innerWidth ? menuLeft + 314 : Math.max(8, menuLeft - 214);
        const dynPrice = contextMenu.price ?? activeCandle?.close ?? 0;
        const priceStr = dynPrice.toFixed(effectiveDecimals);
        const roundedPrice = Number(priceStr);
        const symDisplay = symbol === "DXY" ? "DXY" : symbol;

        const closeCtx = () => {
          setContextMenu(null);
          setTplSubOpen(false);
          setShowTplSaveInput(false);
        };

        return (
          <>
            <div onClick={closeCtx} style={{ position: "fixed", inset: 0, zIndex: 10019 }} />
            <div
              className="tvsc-tv-ctx"
              style={{ left: menuLeft, top: menuTop }}
              role="menu"
              aria-label="Chart context menu"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 1. Reset chart view — Alt + R */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  handleResetViewAction();
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </span>
                <span>Reset chart view</span>
                <span className="tvsc-tv-ctx-shortcut">Alt + R</span>
              </button>

              <div className="tvsc-tv-ctx-sep" />

              {/* 2. Copy price */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  copiedPriceRef.current = roundedPrice;
                  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(priceStr).catch(() => {});
                  }
                  toast.success(`Copied price ${priceStr}`);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon" />
                <span>Copy price {priceStr}</span>
                <span className="tvsc-tv-ctx-shortcut" />
              </button>

              {/* 3. Paste — Ctrl + V */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  void handlePasteAction(roundedPrice);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon" />
                <span>Paste</span>
                <span className="tvsc-tv-ctx-shortcut">Ctrl + V</span>
              </button>

              <div className="tvsc-tv-ctx-sep" />

              {/* 4. Add alert on [SYMBOL] at [PRICE]... — Alt + A */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onAddAlertAtPrice(roundedPrice);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="13" r="6.5" />
                    <path d="M5 4L3 6M17 4l2 2" />
                    <path d="M11 10v3l2 1.2" />
                    <path d="M18.5 16v5M16 18.5h5" />
                  </svg>
                </span>
                <span>Add alert on {symDisplay} at {priceStr}...</span>
                <span className="tvsc-tv-ctx-shortcut">Alt + A</span>
              </button>

              {/* 5. Sell 1 [SYMBOL] @ [PRICE] limit — Alt + Shift + S */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onQuickOrder?.("SELL", "LIMIT", roundedPrice, `Limit SELL @ ${priceStr}`);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 7l6 5 6-5" />
                    <path d="M6 13l6 5 6-5" />
                  </svg>
                </span>
                <span>Sell 1 {symDisplay} @ {priceStr} limit</span>
                <span className="tvsc-tv-ctx-shortcut">Alt + Shift + S</span>
              </button>

              {/* 6. Buy 1 [SYMBOL] @ [PRICE] stop */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onQuickOrder?.("BUY", "LIMIT", roundedPrice, `Stop BUY @ ${priceStr}`);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 17l6-5 6 5" />
                    <path d="M6 11l6-5 6 5" />
                  </svg>
                </span>
                <span>Buy 1 {symDisplay} @ {priceStr} stop</span>
                <span className="tvsc-tv-ctx-shortcut" />
              </button>

              {/* 7. Add order on [SYMBOL] at [PRICE]... — Shift + T */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onOpenOrderModal?.(roundedPrice);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="15" height="12" rx="1.5" />
                    <path d="M6 13l3-3 2.5 2.5 3.5-4" />
                    <path d="M19 16v5M16.5 18.5h5" />
                  </svg>
                </span>
                <span>Add order on {symDisplay} at {priceStr}...</span>
                <span className="tvsc-tv-ctx-shortcut">Shift + T</span>
              </button>

              <div className="tvsc-tv-ctx-sep" />

              {/* 8. Lock vertical cursor line by time */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  const nextTime = contextMenu.time ?? activeCandle?.time ?? null;
                  onToggleLockVerticalCursor?.(prefs.lockVerticalCursorByTime ? null : nextTime);
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  {prefs.lockVerticalCursorByTime && <Check size={14} />}
                </span>
                <span>Lock vertical cursor line by time</span>
                <span className="tvsc-tv-ctx-shortcut" />
              </button>

              <div className="tvsc-tv-ctx-sep" />

              {/* 9. Table view */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onOpenTableView?.();
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon" />
                <span>Table view</span>
                <span className="tvsc-tv-ctx-shortcut" />
              </button>

              {/* 10. Object tree */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onOpenObjectTree?.();
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon" />
                <span>Object tree</span>
                <span className="tvsc-tv-ctx-shortcut" />
              </button>

              {/* 11. Chart template (with right-facing submenu arrow) */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onMouseEnter={() => setTplSubOpen(true)}
                onClick={() => setTplSubOpen((v) => !v)}
              >
                <span className="tvsc-tv-ctx-icon" />
                <span>Chart template</span>
                <span className="tvsc-tv-ctx-shortcut" style={{ display: "inline-flex", alignItems: "center", color: "#131722" }}>
                  <ChevronRight size={14} />
                </span>
              </button>

              <div className="tvsc-tv-ctx-sep" />

              {/* 12. Settings... */}
              <button
                type="button"
                className="tvsc-tv-ctx-item"
                onClick={() => {
                  onOpenSettings();
                  closeCtx();
                }}
              >
                <span className="tvsc-tv-ctx-icon">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </span>
                <span>Settings...</span>
                <span className="tvsc-tv-ctx-shortcut" />
              </button>
            </div>

            {tplSubOpen && (
              <div
                className="tvsc-tv-ctx-sub"
                style={{ left: subLeft, top: Math.min(window.innerHeight - 210, menuTop + 295) }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="tvsc-tv-ctx-item"
                  onClick={() => setShowTplSaveInput(true)}
                >
                  <span className="tvsc-tv-ctx-icon" />
                  <span>Save chart template...</span>
                  <span />
                </button>
                {showTplSaveInput && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = tplSaveName.trim();
                      if (!clean) return;
                      onSaveChartTemplate?.(clean);
                      setTplSaveName("");
                      closeCtx();
                    }}
                    style={{ padding: "4px 10px 6px", display: "flex", gap: 4 }}
                  >
                    <input
                      autoFocus
                      value={tplSaveName}
                      onChange={(e) => setTplSaveName(e.target.value)}
                      placeholder="Template name"
                      style={{
                        flex: 1,
                        height: 26,
                        padding: "0 6px",
                        border: "1px solid #d1d4dc",
                        borderRadius: 4,
                        fontSize: 12,
                        background: "#ffffff",
                        color: "#131722",
                      }}
                    />
                    <button type="submit" className="tvsc-settings-btn-ok" style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}>
                      Save
                    </button>
                  </form>
                )}
                <button
                  type="button"
                  className="tvsc-tv-ctx-item"
                  onClick={() => {
                    onApplyChartTemplate?.({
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
                    });
                    closeCtx();
                  }}
                >
                  <span className="tvsc-tv-ctx-icon" />
                  <span>Apply default</span>
                  <span />
                </button>
                {(chartTemplates ?? []).length > 0 && <div className="tvsc-tv-ctx-sep" />}
                {(chartTemplates ?? []).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="tvsc-tv-ctx-item"
                    onClick={() => {
                      onApplyChartTemplate?.(tpl.prefs);
                      closeCtx();
                    }}
                  >
                    <span className="tvsc-tv-ctx-icon" />
                    <span>{tpl.name}</span>
                    <span />
                  </button>
                ))}
              </div>
            )}
          </>
        );
      })()}
    </div>
  );
}

function hexAlpha(hex: string, alpha: number): string {
  const c = hex.replace("#", "");
  if (c.length !== 6) return `rgba(41, 98, 255, ${alpha})`;
  return `rgba(${parseInt(c.slice(0, 2), 16)}, ${parseInt(c.slice(2, 4), 16)}, ${parseInt(c.slice(4, 6), 16)}, ${alpha})`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
