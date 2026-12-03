import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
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
  type ISeriesMarkersPluginApi,
  type UTCTimestamp,
  type IPriceLine,
  type Time,
} from "lightweight-charts";
import {
  TrendingUp,
  Trash2,
  X,
  Check,
  Palette,
} from "lucide-react";
import { LogoMark } from "../Logo";
import type {
  CandleBar,
  ChartSeriesType,
  ChartSettings,
  DrawingAnchor,
  DrawingObject,
  DrawingToolType,
  IndicatorId,
  Timeframe,
  VirtualTrade,
} from "./types";
import { getTimeframeSeconds, resolveSymbolMeta } from "./types";
import {
  calcATR,
  calcBollingerBands,
  calcEMA,
  calcMACD,
  calcRSI,
  calcSMA,
  calcVWAP,
} from "@/lib/market-data/indicators";

interface SuperchartCanvasProps {
  paneId?: string;
  symbol: string;
  timeframe: Timeframe;
  candles: CandleBar[];
  seriesType: ChartSeriesType;
  indicators: IndicatorId[];
  settings: ChartSettings;
  activeTool: DrawingToolType;
  magnetMode: boolean;
  stayInDrawingMode: boolean;
  onToolComplete: () => void;
  drawings: DrawingObject[];
  selectedDrawingId: string | null;
  onSelectDrawing: (id: string | null) => void;
  onAddDrawing: (d: DrawingObject) => void;
  onUpdateDrawing: (d: DrawingObject) => void;
  onDeleteDrawing: (id: string) => void;
  replaySelectingCandle: boolean;
  onReplayCandleClick?: (candleIndex: number, candle: CandleBar) => void;
  virtualTrades: VirtualTrade[];
  accountBalance: number;
  riskPct: number;
  onExecuteFromPositionTool?: (params: {
    direction: "BUY" | "SELL";
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
  }) => void;
  /** Date jump timestamp trigger */
  scrollToTimeSec?: number | null;
  /** Current theme ("dark" | "light") */
  theme: string;
  loadingCandles?: boolean;
  lastBidAsk?: {
    bid?: number | null;
    ask?: number | null;
    spread?: number | null;
    spreadPips?: number | null;
    tradeable?: boolean;
  } | null;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const DRAW_COLORS = ["#FF3D00", "#FF006E", "#2563eb", "#089981", "#F59E0B", "#7c3aed", "#0f172a"];

export function SuperchartCanvas({
  symbol,
  timeframe,
  candles,
  seriesType,
  indicators,
  settings,
  activeTool,
  magnetMode,
  stayInDrawingMode,
  onToolComplete,
  drawings,
  selectedDrawingId,
  onSelectDrawing,
  onAddDrawing,
  onUpdateDrawing,
  onDeleteDrawing,
  replaySelectingCandle,
  onReplayCandleClick,
  virtualTrades,
  accountBalance,
  riskPct,
  onExecuteFromPositionTool,
  scrollToTimeSec,
  theme,
  loadingCandles,
  lastBidAsk,
}: SuperchartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const indicatorSeriesRef = useRef<ISeriesApi<any>[]>([]);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const tradePriceLinesRef = useRef<IPriceLine[]>([]);
  const bidAskPriceLinesRef = useRef<IPriceLine[]>([]);
  const seriesMetaRef = useRef<{ structuralKey: string; firstTime: number | null; lastTime: number | null; len: number }>({
    structuralKey: "",
    firstTime: null,
    lastTime: null,
    len: 0,
  });

  const [hoveredCandle, setHoveredCandle] = useState<CandleBar | null>(null);
  const [replayHoverX, setReplayHoverX] = useState<number | null>(null);
  const [draftDrawing, setDraftDrawing] = useState<DrawingObject | null>(null);
  const [textModalAnchor, setTextModalAnchor] = useState<{
    anchor: DrawingAnchor;
    x: number;
    y: number;
    value: string;
  } | null>(null);

  // Dragging state for editing existing drawings (move whole shape OR move single anchor)
  const dragStateRef = useRef<{
    drawingId: string;
    mode: "move" | "anchor";
    anchorIdx?: number;
    startPointer: DrawingAnchor;
    initialAnchors: DrawingAnchor[];
  } | null>(null);

  const symMeta = useMemo(() => resolveSymbolMeta(symbol), [symbol]);
  const tfSec = useMemo(() => getTimeframeSeconds(timeframe), [timeframe]);

  // Ref mirrors so resize/timeScale listeners always see current candles & drawings
  const candlesRef = useRef(candles);
  candlesRef.current = candles;
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const draftRef = useRef(draftDrawing);
  draftRef.current = draftDrawing;
  const selectedIdRef = useRef(selectedDrawingId);
  selectedIdRef.current = selectedDrawingId;
  const replayHoverRef = useRef(replayHoverX);
  replayHoverRef.current = replayHoverX;

  const isDark = theme === "dark";

  // Helper: map bar index & extrapolated timestamps accurately to X pixels and back
  const timeToX = useCallback(
    (timeSec: number): number | null => {
      const chart = chartRef.current;
      const list = candlesRef.current;
      if (!chart || list.length === 0) return null;
      const ts = chart.timeScale();

      // Exact coordinate lookup if within series bars
      const direct = ts.timeToCoordinate(timeSec as UTCTimestamp);
      if (direct !== null) return direct;

      // Interpolate or extrapolate linearly using logical bar index
      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (timeSec >= last.time) {
        const diffBars = (timeSec - last.time) / Math.max(1, tfSec);
        return ts.logicalToCoordinate(((list.length - 1) + diffBars) as any);
      }
      if (timeSec <= first.time) {
        const diffBars = (timeSec - first.time) / Math.max(1, tfSec);
        return ts.logicalToCoordinate(diffBars as any);
      }

      // Binary search nearest surrounding bar
      let lo = 0;
      let hi = list.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (list[mid]!.time < timeSec) lo = mid + 1;
        else hi = mid;
      }
      const prev = list[Math.max(0, lo - 1)]!;
      const curr = list[lo]!;
      const span = Math.max(1, curr.time - prev.time);
      const frac = (timeSec - prev.time) / span;
      return ts.logicalToCoordinate((Math.max(0, lo - 1) + frac) as any);
    },
    [tfSec],
  );

  const xToTime = useCallback(
    (x: number): number | null => {
      const chart = chartRef.current;
      const list = candlesRef.current;
      if (!chart || list.length === 0) return null;
      const ts = chart.timeScale();

      const direct = ts.coordinateToTime(x);
      if (typeof direct === "number") return direct;

      const logical = ts.coordinateToLogical(x);
      if (logical === null) return null;
      if (logical >= list.length - 1) {
        const last = list[list.length - 1]!;
        return Math.round(last.time + (logical - (list.length - 1)) * tfSec);
      }
      if (logical <= 0) {
        return Math.round(list[0]!.time + logical * tfSec);
      }
      const idx = Math.max(0, Math.min(list.length - 1, Math.round(logical)));
      return list[idx]!.time;
    },
    [tfSec],
  );

  const priceToY = useCallback((price: number): number | null => {
    const s = mainSeriesRef.current;
    if (!s) return null;
    return s.priceToCoordinate(price);
  }, []);

  const yToPrice = useCallback((y: number): number | null => {
    const s = mainSeriesRef.current;
    if (!s) return null;
    return s.coordinateToPrice(y);
  }, []);

  // Snap to nearest candle OHLC when Magnet Mode is enabled
  const pointerToAnchor = useCallback(
    (x: number, y: number): DrawingAnchor | null => {
      const time = xToTime(x);
      let price = yToPrice(y);
      if (time === null || price === null) return null;

      if (magnetMode && candlesRef.current.length > 0) {
        const list = candlesRef.current;
        let nearest = list[0]!;
        let minDt = Math.abs(nearest.time - time);
        for (const c of list) {
          const dt = Math.abs(c.time - time);
          if (dt < minDt) {
            minDt = dt;
            nearest = c;
          }
        }
        const candidates = [nearest.open, nearest.high, nearest.low, nearest.close];
        let bestPrice = candidates[0]!;
        let minDp = Math.abs(bestPrice - price);
        for (const cp of candidates) {
          const dp = Math.abs(cp - price);
          if (dp < minDp) {
            minDp = dp;
            bestPrice = cp;
          }
        }
        price = bestPrice;
      }

      return { time, price };
    },
    [magnetMode, xToTime, yToPrice],
  );

  // ---------------- DRAW OVERLAY RENDERER ----------------
  const renderOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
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

    // 1. Replay vertical selection curtain preview
    if (replaySelectingCandle && replayHoverRef.current !== null) {
      const rx = replayHoverRef.current;
      ctx.fillStyle = "rgba(255, 61, 0, 0.10)";
      ctx.fillRect(rx, 0, Math.max(0, w - rx), h);
      ctx.strokeStyle = "#FF3D00";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Render saved & active draft drawings
    const allDrawings = draftRef.current
      ? [...drawingsRef.current, draftRef.current]
      : drawingsRef.current;

    for (const d of allDrawings) {
      const isSelected = d.id === selectedIdRef.current;
      const pts = d.anchors
        .map((a) => ({ x: timeToX(a.time), y: priceToY(a.price), raw: a }))
        .filter((p): p is { x: number; y: number; raw: DrawingAnchor } => p.x !== null && p.y !== null);

      if (pts.length === 0) continue;

      const color = d.style.color || "#FF3D00";
      const lw = d.style.lineWidth || 2;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lw;
      if (d.style.lineStyle === "dashed") ctx.setLineDash([6, 4]);
      else if (d.style.lineStyle === "dotted") ctx.setLineDash([2, 3]);
      else ctx.setLineDash([]);

      if (d.type === "trendline" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        ctx.lineTo(pts[1]!.x, pts[1]!.y);
        ctx.stroke();
      } else if (d.type === "horizontal") {
        const y = pts[0]!.y;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        // Right price pill
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.fillRect(w - 135, y - 9, 64, 18);
        ctx.fillStyle = "#fff";
        ctx.font = "600 10px JetBrains Mono, monospace";
        ctx.fillText(d.anchors[0]!.price.toFixed(symMeta.decimals), w - 130, y + 3.5);
      } else if (d.type === "vertical") {
        const x = pts[0]!.x;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      } else if (d.type === "arrow" && pts.length >= 2) {
        const p0 = pts[0]!;
        const p1 = pts[1]!;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const headLen = 11;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p1.x - headLen * Math.cos(angle - Math.PI / 6), p1.y - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(p1.x - headLen * Math.cos(angle + Math.PI / 6), p1.y - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      } else if (d.type === "rectangle" && pts.length >= 2) {
        const x = Math.min(pts[0]!.x, pts[1]!.x);
        const y = Math.min(pts[0]!.y, pts[1]!.y);
        const rw = Math.abs(pts[1]!.x - pts[0]!.x);
        const rh = Math.abs(pts[1]!.y - pts[0]!.y);
        ctx.fillStyle = hexAlpha(color, d.style.fillOpacity ?? 0.14);
        ctx.fillRect(x, y, rw, rh);
        ctx.strokeRect(x, y, rw, rh);
      } else if (d.type === "circle" && pts.length >= 2) {
        const r = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
        ctx.beginPath();
        ctx.arc(pts[0]!.x, pts[0]!.y, Math.max(3, r), 0, Math.PI * 2);
        ctx.fillStyle = hexAlpha(color, d.style.fillOpacity ?? 0.12);
        ctx.fill();
        ctx.stroke();
      } else if (d.type === "channel" && pts.length >= 2) {
        const p0 = pts[0]!;
        const p1 = pts[1]!;
        const p2 = pts[2] ?? { x: p1.x, y: p1.y - 45 };
        // Parallel line vector from baseline
        const dy = p2.y - p1.y;
        const dx = p2.x - p1.x;
        // Project vertical offset cleanly
        const p0b = { x: p0.x + dx, y: p0.y + dy };
        const p1b = { x: p1.x + dx, y: p1.y + dy };
        ctx.fillStyle = hexAlpha(color, 0.11);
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

        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo((p0.x + p0b.x) / 2, (p0.y + p0b.y) / 2);
        ctx.lineTo((p1.x + p1b.x) / 2, (p1.y + p1b.y) / 2);
        ctx.stroke();
      } else if (d.type === "fibonacci" && pts.length >= 2) {
        const xLeft = Math.min(pts[0]!.x, pts[1]!.x);
        const xRight = Math.max(pts[0]!.x, pts[1]!.x);
        const pStart = d.anchors[0]!.price;
        const pEnd = d.anchors[1]!.price;
        const levels = d.style.fibLevels ?? FIB_LEVELS;

        // Baseline diagonal dashed
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = hexAlpha(color, 0.55);
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        ctx.lineTo(pts[1]!.x, pts[1]!.y);
        ctx.stroke();

        ctx.setLineDash([]);
        for (let i = 0; i < levels.length; i++) {
          const lvl = levels[i]!;
          const priceAtLvl = pStart + (pEnd - pStart) * lvl;
          const ly = priceToY(priceAtLvl);
          if (ly === null) continue;
          ctx.strokeStyle = lvl === 0.618 || lvl === 0.5 ? "#FF3D00" : color;
          ctx.lineWidth = lvl === 0.618 || lvl === 0.5 ? 1.8 : 1.1;
          ctx.beginPath();
          ctx.moveTo(xLeft, ly);
          ctx.lineTo(xRight, ly);
          ctx.stroke();

          ctx.fillStyle = lvl === 0.618 || lvl === 0.5 ? "#FF3D00" : color;
          ctx.font = "600 10.5px JetBrains Mono, monospace";
          ctx.fillText(`${lvl} (${priceAtLvl.toFixed(symMeta.decimals)})`, xLeft + 4, ly - 3);
        }
      } else if (d.type === "brush" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i]!.x, pts[i]!.y);
        }
        ctx.stroke();
      } else if (d.type === "text") {
        const txt = d.style.text || "Note";
        ctx.font = `600 ${d.style.fontSize || 13}px Inter, sans-serif`;
        const metrics = ctx.measureText(txt);
        const padX = 8;
        const bw = metrics.width + padX * 2;
        const bh = 24;
        ctx.fillStyle = isDark ? "rgba(15,23,42,0.9)" : "rgba(255,255,255,0.92)";
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        roundRect(ctx, pts[0]!.x - 4, pts[0]!.y - 16, bw, bh, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
        ctx.fillText(txt, pts[0]!.x + 4, pts[0]!.y);
      } else if ((d.type === "priceRange" || d.type === "measure") && pts.length >= 2) {
        const p0 = pts[0]!;
        const p1 = pts[1]!;
        const a0 = d.anchors[0]!;
        const a1 = d.anchors[1]!;
        const isUp = a1.price >= a0.price;
        const boxColor = d.type === "measure" ? "#2563eb" : isUp ? "#089981" : "#F23645";

        const x = Math.min(p0.x, p1.x);
        const y = Math.min(p0.y, p1.y);
        const bw = Math.max(4, Math.abs(p1.x - p0.x));
        const bh = Math.max(4, Math.abs(p1.y - p0.y));
        ctx.fillStyle = hexAlpha(boxColor, 0.14);
        ctx.strokeStyle = boxColor;
        ctx.lineWidth = 1.4;
        ctx.fillRect(x, y, bw, bh);
        ctx.strokeRect(x, y, bw, bh);

        const diff = a1.price - a0.price;
        const pips = diff / symMeta.pipSize;
        const pct = a0.price !== 0 ? (diff / a0.price) * 100 : 0;
        const bars = Math.max(1, Math.round(Math.abs(a1.time - a0.time) / Math.max(1, tfSec)));
        const line1 = `${diff >= 0 ? "+" : ""}${diff.toFixed(symMeta.decimals)} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`;
        const line2 =
          d.type === "measure"
            ? `${pips >= 0 ? "+" : ""}${pips.toFixed(1)} pips • ${bars} bars`
            : `${pips >= 0 ? "+" : ""}${pips.toFixed(1)} pips`;

        ctx.font = "600 10.5px JetBrains Mono, monospace";
        const tw = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 16;
        const labelX = x + bw / 2 - tw / 2;
        const labelY = isUp ? y - 38 : y + bh + 6;
        ctx.fillStyle = boxColor;
        roundRect(ctx, labelX, labelY, tw, 34, 6);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(line1, labelX + 8, labelY + 13);
        ctx.fillText(line2, labelX + 8, labelY + 27);
      } else if ((d.type === "longPosition" || d.type === "shortPosition") && pts.length >= 2) {
        // Anchors: [0] = Entry left point, [1] = Right boundary + TP price, [2] = SL point (optional)
        const entry = d.anchors[0]!;
        const tpAnchor = d.anchors[1]!;
        const isLong = d.type === "longPosition";
        const slAnchor = d.anchors[2] ?? {
          time: tpAnchor.time,
          price: isLong
            ? entry.price - Math.abs(tpAnchor.price - entry.price) / 2
            : entry.price + Math.abs(tpAnchor.price - entry.price) / 2,
        };

        const xLeft = Math.min(pts[0]!.x, pts[1]!.x);
        const xRight = Math.max(pts[0]!.x, pts[1]!.x, xLeft + 48);
        const bw = xRight - xLeft;
        const yEntry = priceToY(entry.price);
        const yTP = priceToY(tpAnchor.price);
        const ySL = priceToY(slAnchor.price);
        if (yEntry !== null && yTP !== null && ySL !== null) {
          // Profit zone (Green)
          ctx.fillStyle = "rgba(8, 153, 129, 0.22)";
          ctx.fillRect(xLeft, Math.min(yEntry, yTP), bw, Math.abs(yTP - yEntry));
          ctx.strokeStyle = "#089981";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(xLeft, Math.min(yEntry, yTP), bw, Math.abs(yTP - yEntry));

          // Stop zone (Red)
          ctx.fillStyle = "rgba(242, 54, 69, 0.22)";
          ctx.fillRect(xLeft, Math.min(yEntry, ySL), bw, Math.abs(ySL - yEntry));
          ctx.strokeStyle = "#F23645";
          ctx.strokeRect(xLeft, Math.min(yEntry, ySL), bw, Math.abs(ySL - yEntry));

          // Entry line
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(xLeft, yEntry);
          ctx.lineTo(xRight, yEntry);
          ctx.stroke();

          // Live R:R and dollar stats banner on center-right
          const slDist = Math.abs(entry.price - slAnchor.price);
          const tpDist = Math.abs(tpAnchor.price - entry.price);
          const rr = slDist > 0 ? tpDist / slDist : 0;
          const slPips = slDist / symMeta.pipSize;
          const tpPips = tpDist / symMeta.pipSize;
          const rPct = d.style.riskPct ?? riskPct;
          const bal = d.style.accountBalance ?? accountBalance;
          const rUsd = (bal * rPct) / 100;
          const tpUsd = rUsd * rr;

          ctx.font = "600 10.5px JetBrains Mono, monospace";
          const rrLabel = `${isLong ? "LONG" : "SHORT"}  R:R 1:${rr.toFixed(2)}  |  +${tpPips.toFixed(1)}p (+$${tpUsd.toFixed(0)}) / -${slPips.toFixed(1)}p (-$${rUsd.toFixed(0)})`;
          const badgeW = ctx.measureText(rrLabel).width + 14;
          const badgeX = xLeft + 6;
          const badgeY = yEntry - 22;
          ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
          roundRect(ctx, badgeX, badgeY, badgeW, 19, 5);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.fillText(rrLabel, badgeX + 7, badgeY + 13);
        }
      }

      // Draw selection handles if selected
      if (isSelected) {
        ctx.setLineDash([]);
        for (const pt of pts) {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#FF3D00";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }, [
    accountBalance,
    isDark,
    priceToY,
    replaySelectingCandle,
    riskPct,
    symMeta.decimals,
    symMeta.pipSize,
    tfSec,
    timeToX,
  ]);

  // ---------------- CHART INITIALIZATION & DATA BINDING ----------------
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { color: isDark ? "#0A0E17" : "#ffffff" },
        textColor: isDark ? "#cbd5e1" : "#334155",
        fontFamily: "Inter, sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: { visible: settings.showGrid, color: isDark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.06)" },
        horzLines: { visible: settings.showGrid, color: isDark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.06)" },
      },
      crosshair: {
        mode: 0, // Normal crosshair (free cursor movement like TradingView)
        vertLine: {
          color: isDark ? "rgba(203,213,225,0.45)" : "rgba(71,85,105,0.5)",
          width: 1,
          style: 2,
          labelBackgroundColor: "#FF3D00",
        },
        horzLine: {
          color: isDark ? "rgba(203,213,225,0.45)" : "rgba(71,85,105,0.5)",
          width: 1,
          style: 2,
          labelBackgroundColor: "#0f172a",
        },
      },
      rightPriceScale: {
        borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0",
        autoScale: settings.autoScale,
        mode:
          settings.priceScaleMode === "logarithmic"
            ? PriceScaleMode.Logarithmic
            : settings.priceScaleMode === "percentage"
              ? PriceScaleMode.Percentage
              : PriceScaleMode.Normal,
      },
      timeScale: {
        borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0",
        timeVisible: true,
        secondsVisible: timeframe === "45s",
        rightOffset: 12,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });

    chartRef.current = chart;

    const subTime = chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      renderOverlay();
    });
    chart.subscribeCrosshairMove((param) => {
      if (param.time && mainSeriesRef.current) {
        const d = param.seriesData.get(mainSeriesRef.current) as any;
        if (d) {
          const val = d.close ?? d.value;
          setHoveredCandle({
            time: Number(param.time),
            open: d.open ?? val,
            high: d.high ?? val,
            low: d.low ?? val,
            close: val,
          });
        }
      } else {
        setHoveredCandle(null);
      }
      renderOverlay();
    });

    const ro = new ResizeObserver(() => renderOverlay());
    ro.observe(el);

    return () => {
      void subTime;
      ro.disconnect();
      indicatorSeriesRef.current = [];
      tradePriceLinesRef.current = [];
      bidAskPriceLinesRef.current = [];
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      markersPluginRef.current = null;
      seriesMetaRef.current = { structuralKey: "", firstTime: null, lastTime: null, len: 0 };
      chart.remove();
      chartRef.current = null;
    };
  }, [isDark, settings.autoScale, settings.priceScaleMode, settings.showGrid, timeframe, renderOverlay]);

  // Rebuild series & indicators cleanly when data/type/indicators change (or O(1) update on live ticks)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const hasVol = settings.showVolume && candles.some((c) => c.volume && c.volume > 0);
    const structuralKey = [
      symbol,
      timeframe,
      seriesType,
      isDark ? "d" : "l",
      settings.bullColor,
      settings.bearColor,
      settings.showVolume ? "v1" : "v0",
      hasVol ? "hv1" : "hv0",
      symMeta.decimals,
      indicators.join(","),
      virtualTrades.filter((t) => t.symbol === symbol).map((t) => `${t.id}:${t.status}`).join(","),
    ].join("|");

    const prevMeta = seriesMetaRef.current;
    const firstTime = candles[0]?.time ?? null;
    const lastBar = candles[candles.length - 1] ?? null;
    const lastTime = lastBar?.time ?? null;
    const isLineLike = seriesType === "line" || seriesType === "area" || seriesType === "baseline";

    const canIncrementalUpdate =
      Boolean(mainSeriesRef.current) &&
      prevMeta.structuralKey === structuralKey &&
      prevMeta.len > 0 &&
      candles.length >= prevMeta.len &&
      candles.length <= prevMeta.len + 1 &&
      prevMeta.firstTime === firstTime &&
      lastBar !== null &&
      prevMeta.lastTime !== null &&
      lastBar.time >= prevMeta.lastTime &&
      indicators.length === 0;

    if (canIncrementalUpdate && mainSeriesRef.current && lastBar) {
      if (isLineLike) {
        mainSeriesRef.current.update({ time: lastBar.time as UTCTimestamp, value: lastBar.close });
      } else {
        mainSeriesRef.current.update({
          time: lastBar.time as UTCTimestamp,
          open: lastBar.open,
          high: lastBar.high,
          low: lastBar.low,
          close: lastBar.close,
        });
      }
      if (volumeSeriesRef.current) {
        volumeSeriesRef.current.update({
          time: lastBar.time as UTCTimestamp,
          value: lastBar.volume ?? 0,
          color: lastBar.close >= lastBar.open ? "rgba(8, 153, 129, 0.3)" : "rgba(242, 54, 69, 0.3)",
        });
      }
      seriesMetaRef.current = { structuralKey, firstTime, lastTime, len: candles.length };
      renderOverlay();
      return;
    }

    // Clear existing series cleanly
    if (mainSeriesRef.current) {
      try {
        chart.removeSeries(mainSeriesRef.current);
      } catch {
        // ignore
      }
      mainSeriesRef.current = null;
    }
    if (volumeSeriesRef.current) {
      try {
        chart.removeSeries(volumeSeriesRef.current);
      } catch {
        // ignore
      }
      volumeSeriesRef.current = null;
    }
    for (const is of indicatorSeriesRef.current) {
      try {
        chart.removeSeries(is);
      } catch {
        // ignore
      }
    }
    indicatorSeriesRef.current = [];
    tradePriceLinesRef.current = [];
    markersPluginRef.current = null;

    const priceFormat = {
      type: "price" as const,
      precision: symMeta.decimals,
      minMove: Math.pow(10, -symMeta.decimals),
    };

    let mainSeries: ISeriesApi<any>;
    if (seriesType === "bar") {
      mainSeries = chart.addSeries(BarSeries, {
        upColor: settings.bullColor,
        downColor: settings.bearColor,
        priceFormat,
      });
    } else if (seriesType === "line") {
      mainSeries = chart.addSeries(LineSeries, {
        color: "#FF3D00",
        lineWidth: 2,
        priceFormat,
      });
    } else if (seriesType === "area") {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor: "#FF3D00",
        topColor: "rgba(255, 61, 0, 0.28)",
        bottomColor: "rgba(255, 0, 110, 0.02)",
        lineWidth: 2,
        priceFormat,
      });
    } else if (seriesType === "baseline") {
      const mid = candles.length > 0 ? candles[0]!.close : 0;
      mainSeries = chart.addSeries(BaselineSeries, {
        baseValue: { type: "price", price: mid },
        topLineColor: settings.bullColor,
        bottomLineColor: settings.bearColor,
        priceFormat,
      });
    } else if (seriesType === "hollow") {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: "transparent",
        downColor: settings.bearColor,
        borderUpColor: settings.bullColor,
        borderDownColor: settings.bearColor,
        wickUpColor: settings.bullColor,
        wickDownColor: settings.bearColor,
        priceFormat,
      });
    } else {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: settings.bullColor,
        downColor: settings.bearColor,
        borderVisible: false,
        wickUpColor: settings.bullColor,
        wickDownColor: settings.bearColor,
        priceFormat,
      });
    }

    mainSeriesRef.current = mainSeries;

    if (candles.length > 0) {
      if (seriesType === "line" || seriesType === "area" || seriesType === "baseline") {
        mainSeries.setData(
          candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })),
        );
      } else {
        mainSeries.setData(
          candles.map((c) => ({
            time: c.time as UTCTimestamp,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          })),
        );
      }
    }

    // Optional Volume Histogram
    if (settings.showVolume && candles.some((c) => c.volume && c.volume > 0)) {
      const volSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      chart.priceScale("volume").applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      volSeries.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume ?? 0,
          color: c.close >= c.open ? "rgba(8, 153, 129, 0.3)" : "rgba(242, 54, 69, 0.3)",
        })),
      );
      volumeSeriesRef.current = volSeries;
    }

    // Indicators (Overlays & Subpanes)
    const addLineOverlay = (pts: { time: number; value: number }[], color: string, lineWidth: 1 | 2 = 2) => {
      if (pts.length === 0) return;
      const s = chart.addSeries(LineSeries, {
        color,
        lineWidth,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(pts.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
      indicatorSeriesRef.current.push(s);
    };

    if (indicators.includes("ema9")) addLineOverlay(calcEMA(candles, 9), "#FF7A18");
    if (indicators.includes("ema21")) addLineOverlay(calcEMA(candles, 21), "#FF006E");
    if (indicators.includes("sma20")) addLineOverlay(calcSMA(candles, 20), "#2563eb");
    if (indicators.includes("sma50")) addLineOverlay(calcSMA(candles, 50), "#7c3aed");
    if (indicators.includes("sma200")) addLineOverlay(calcSMA(candles, 200), isDark ? "#e2e8f0" : "#0f172a", 2);
    if (indicators.includes("vwap")) addLineOverlay(calcVWAP(candles), "#f59e0b");
    if (indicators.includes("bb")) {
      const bb = calcBollingerBands(candles, 20, 2);
      addLineOverlay(bb.upper, "#0ea5e9", 1);
      addLineOverlay(bb.middle, "rgba(14,165,233,0.65)", 1);
      addLineOverlay(bb.lower, "#0ea5e9", 1);
    }

    let nextPane = 1;
    if (indicators.includes("rsi")) {
      const rsiPts = calcRSI(candles, 14);
      if (rsiPts.length > 0) {
        const s = chart.addSeries(LineSeries, { color: "#FF3D00", lineWidth: 2 }, nextPane);
        s.setData(rsiPts.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        indicatorSeriesRef.current.push(s);
        nextPane++;
      }
    }
    if (indicators.includes("macd")) {
      const macd = calcMACD(candles);
      if (macd.macd.length > 0) {
        const hist = chart.addSeries(HistogramSeries, {}, nextPane);
        hist.setData(macd.histogram.map((h) => ({ time: h.time as UTCTimestamp, value: h.value, color: h.color })));
        const l1 = chart.addSeries(LineSeries, { color: "#2563eb", lineWidth: 2, priceLineVisible: false }, nextPane);
        l1.setData(macd.macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        const l2 = chart.addSeries(LineSeries, { color: "#FF7A18", lineWidth: 2, priceLineVisible: false }, nextPane);
        l2.setData(macd.signal.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        indicatorSeriesRef.current.push(hist, l1, l2);
        nextPane++;
      }
    }
    if (indicators.includes("atr")) {
      const atrPts = calcATR(candles, 14);
      if (atrPts.length > 0) {
        const s = chart.addSeries(LineSeries, { color: "#10b981", lineWidth: 2 }, nextPane);
        s.setData(atrPts.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        indicatorSeriesRef.current.push(s);
        nextPane++;
      }
    }

    // Virtual Trade Entry/SL/TP Price Lines & Markers
    const symTrades = virtualTrades.filter((t) => t.symbol === symbol);
    const markers = symTrades.map((t) => ({
      time: t.openTime as UTCTimestamp,
      position: (t.direction === "BUY" ? "belowBar" : "aboveBar") as "belowBar" | "aboveBar",
      color: t.direction === "BUY" ? "#089981" : "#F23645",
      shape: (t.direction === "BUY" ? "arrowUp" : "arrowDown") as "arrowUp" | "arrowDown",
      text: `${t.direction} @ ${t.entryPrice.toFixed(symMeta.decimals)}`,
    }));

    if (markers.length > 0) {
      markersPluginRef.current = createSeriesMarkers(
        mainSeries,
        markers.sort((a, b) => Number(a.time) - Number(b.time)),
      );
    }

    for (const t of symTrades.filter((tr) => tr.status === "OPEN" || tr.status === "PENDING")) {
      tradePriceLinesRef.current.push(
        mainSeries.createPriceLine({
          price: t.entryPrice,
          color: t.direction === "BUY" ? "#089981" : "#F23645",
          lineWidth: 1,
          lineStyle: t.status === "PENDING" ? 2 : 0,
          axisLabelVisible: true,
          title: `${t.direction} ${t.lotSize}L`,
        }),
      );
      if (t.stopLoss > 0) {
        tradePriceLinesRef.current.push(
          mainSeries.createPriceLine({
            price: t.stopLoss,
            color: "#F23645",
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: "SL",
          }),
        );
      }
      if (t.takeProfit > 0) {
        tradePriceLinesRef.current.push(
          mainSeries.createPriceLine({
            price: t.takeProfit,
            color: "#089981",
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: "TP",
          }),
        );
      }
    }

    seriesMetaRef.current = { structuralKey, firstTime, lastTime, len: candles.length };
    renderOverlay();
  }, [
    candles,
    indicators,
    isDark,
    renderOverlay,
    seriesType,
    settings.bearColor,
    settings.bullColor,
    settings.showVolume,
    symMeta.decimals,
    symbol,
    timeframe,
    virtualTrades,
  ]);

  // Bid / Ask horizontal lines updated cleanly without rebuilding series
  useEffect(() => {
    const ms = mainSeriesRef.current;
    if (!ms) return;
    for (const pl of bidAskPriceLinesRef.current) {
      try {
        ms.removePriceLine(pl);
      } catch {}
    }
    bidAskPriceLinesRef.current = [];
    if (lastBidAsk?.bid != null) {
      bidAskPriceLinesRef.current.push(
        ms.createPriceLine({ price: lastBidAsk.bid, color: "#089981", lineWidth: 1, lineStyle: 1, title: "BID" }),
      );
    }
    if (lastBidAsk?.ask != null) {
      bidAskPriceLinesRef.current.push(
        ms.createPriceLine({ price: lastBidAsk.ask, color: "#F23645", lineWidth: 1, lineStyle: 1, title: "ASK" }),
      );
    }
  }, [lastBidAsk, candles, seriesType]);

  // Redraw overlay whenever drawings or selection changes
  useEffect(() => {
    renderOverlay();
  }, [drawings, draftDrawing, selectedDrawingId, renderOverlay]);

  // Scroll to target date/range when requested from Bottom Bar / Year Jump
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !scrollToTimeSec || candles.length === 0) return;

    let idx = candles.findIndex((c) => c.time >= scrollToTimeSec);
    if (idx < 0) idx = candles.length - 1;
    const from = Math.max(0, idx - 30);
    const to = Math.min(candles.length + 6, idx + 90);
    try {
      chart.timeScale().setVisibleLogicalRange({ from, to });
    } catch {
      // ignore if chart empty
    }
  }, [scrollToTimeSec, candles]);

  // ---------------- HIT TESTING & MOUSE EVENTS ----------------
  const hitTestDrawing = useCallback(
    (px: number, py: number): { id: string; mode: "move" | "anchor"; anchorIdx?: number } | null => {
      for (let i = drawings.length - 1; i >= 0; i--) {
        const d = drawings[i]!;
        const pts = d.anchors
          .map((a) => ({ x: timeToX(a.time), y: priceToY(a.price) }))
          .filter((p): p is { x: number; y: number } => p.x !== null && p.y !== null);
        if (pts.length === 0) continue;

        // 1. Anchor handles first
        for (let aIdx = 0; aIdx < pts.length; aIdx++) {
          if (Math.hypot(px - pts[aIdx]!.x, py - pts[aIdx]!.y) <= 9) {
            return { id: d.id, mode: "anchor", anchorIdx: aIdx };
          }
        }

        // 2. Body hit tests
        if (d.type === "horizontal" && Math.abs(py - pts[0]!.y) <= 6) {
          return { id: d.id, mode: "move" };
        }
        if (d.type === "vertical" && Math.abs(px - pts[0]!.x) <= 6) {
          return { id: d.id, mode: "move" };
        }
        if (d.type === "text" && px >= pts[0]!.x - 10 && px <= pts[0]!.x + 120 && Math.abs(py - pts[0]!.y + 6) <= 16) {
          return { id: d.id, mode: "move" };
        }
        if ((d.type === "trendline" || d.type === "arrow" || d.type === "channel") && pts.length >= 2) {
          if (pointToSegDist(px, py, pts[0]!.x, pts[0]!.y, pts[1]!.x, pts[1]!.y) <= 7) {
            return { id: d.id, mode: "move" };
          }
        }
        if (
          (d.type === "rectangle" ||
            d.type === "fibonacci" ||
            d.type === "priceRange" ||
            d.type === "measure") &&
          pts.length >= 2
        ) {
          const minX = Math.min(pts[0]!.x, pts[1]!.x);
          const maxX = Math.max(pts[0]!.x, pts[1]!.x);
          const minY = Math.min(pts[0]!.y, pts[1]!.y);
          const maxY = Math.max(pts[0]!.y, pts[1]!.y);
          if (px >= minX - 4 && px <= maxX + 4 && py >= minY - 4 && py <= maxY + 4) {
            return { id: d.id, mode: "move" };
          }
        }
        if (d.type === "circle" && pts.length >= 2) {
          const r = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
          if (Math.hypot(px - pts[0]!.x, py - pts[0]!.y) <= r + 6) {
            return { id: d.id, mode: "move" };
          }
        }
        if ((d.type === "longPosition" || d.type === "shortPosition") && pts.length >= 2) {
          const slPt = d.anchors[2] ? priceToY(d.anchors[2].price) : null;
          const ys = [pts[0]!.y, pts[1]!.y, ...(slPt !== null ? [slPt] : [])];
          const minX = Math.min(pts[0]!.x, pts[1]!.x);
          const maxX = Math.max(pts[0]!.x, pts[1]!.x, minX + 48);
          if (px >= minX && px <= maxX && py >= Math.min(...ys) - 4 && py <= Math.max(...ys) + 4) {
            return { id: d.id, mode: "move" };
          }
        }
        if (d.type === "brush" && pts.length >= 2) {
          for (let k = 1; k < pts.length; k++) {
            if (pointToSegDist(px, py, pts[k - 1]!.x, pts[k - 1]!.y, pts[k]!.x, pts[k]!.y) <= 8) {
              return { id: d.id, mode: "move" };
            }
          }
        }
      }
      return null;
    },
    [drawings, priceToY, timeToX],
  );

  // Overlay is always `pointer-events: none` in Crosshair mode UNLESS cursor hovers/drags an existing drawing!
  // We capture mouse events cleanly on the container wrapper when drawing/editing.
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = overlayRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Right price scale / bottom time scale should remain free for zooming
    if (x > rect.width - 70 || y > rect.height - 28) return;

    // 1. Replay Select-Candle click
    if (replaySelectingCandle && onReplayCandleClick && candles.length > 0) {
      const t = xToTime(x);
      if (t !== null) {
        let bestIdx = 0;
        let minDiff = Infinity;
        for (let i = 0; i < candles.length; i++) {
          const d = Math.abs(candles[i]!.time - t);
          if (d < minDiff) {
            minDiff = d;
            bestIdx = i;
          }
        }
        onReplayCandleClick(bestIdx, candles[bestIdx]!);
      }
      return;
    }

    const anchor = pointerToAnchor(x, y);
    if (!anchor) return;

    // 2. Active drawing creation
    if (activeTool !== "crosshair") {
      e.stopPropagation();

      if (activeTool === "text") {
        setTextModalAnchor({ anchor, x, y, value: "" });
        return;
      }

      if (activeTool === "horizontal" || activeTool === "vertical") {
        const created: DrawingObject = {
          id: crypto.randomUUID(),
          type: activeTool,
          symbol,
          timeframe,
          createdAt: new Date().toISOString(),
          year: new Date().getUTCFullYear(),
          anchors: [anchor],
          style: { color: "#FF3D00", lineWidth: 2 },
        };
        onAddDrawing(created);
        if (!stayInDrawingMode) onToolComplete();
        return;
      }

      if (activeTool === "longPosition" || activeTool === "shortPosition") {
        const isLong = activeTool === "longPosition";
        // Estimate default SL/TP offset from recent ATR or visible range (~1% / 2%)
        const offset = Math.max(symMeta.pipSize * 15, anchor.price * 0.004);
        const tpAnchor: DrawingAnchor = {
          time: anchor.time + tfSec * 12,
          price: isLong ? anchor.price + offset * 2 : anchor.price - offset * 2,
        };
        const slAnchor: DrawingAnchor = {
          time: anchor.time + tfSec * 12,
          price: isLong ? anchor.price - offset : anchor.price + offset,
        };
        const created: DrawingObject = {
          id: crypto.randomUUID(),
          type: activeTool,
          symbol,
          timeframe,
          createdAt: new Date().toISOString(),
          year: new Date().getUTCFullYear(),
          anchors: [anchor, tpAnchor, slAnchor],
          style: {
            color: isLong ? "#089981" : "#F23645",
            lineWidth: 1.5,
            riskPct,
            accountBalance,
          },
        };
        onAddDrawing(created);
        onSelectDrawing(created.id);
        if (!stayInDrawingMode) onToolComplete();
        return;
      }

      // 2-point / multi-point shapes
      if (!draftDrawing) {
        const next: DrawingObject = {
          id: crypto.randomUUID(),
          type: activeTool,
          symbol,
          timeframe,
          createdAt: new Date().toISOString(),
          year: new Date().getUTCFullYear(),
          anchors: activeTool === "brush" ? [anchor] : [anchor, anchor],
          style: {
            color:
              activeTool === "measure"
                ? "#2563eb"
                : activeTool === "priceRange"
                  ? "#089981"
                  : "#FF3D00",
            lineWidth: 2,
            fillOpacity: 0.14,
          },
        };
        setDraftDrawing(next);
      } else {
        // Complete draft on second click (or third point for parallel channel)
        if (draftDrawing.type === "channel" && draftDrawing.anchors.length < 3) {
          setDraftDrawing({ ...draftDrawing, anchors: [draftDrawing.anchors[0]!, anchor, anchor] });
        } else {
          const finalized = { ...draftDrawing };
          onAddDrawing(finalized);
          setDraftDrawing(null);
          if (finalized.type !== "measure") onSelectDrawing(finalized.id);
          if (!stayInDrawingMode) onToolComplete();
        }
      }
      return;
    }

    // 3. Crosshair / Select mode: Check hit on existing drawing
    const hit = hitTestDrawing(x, y);
    if (hit) {
      e.stopPropagation();
      const target = drawings.find((d) => d.id === hit.id);
      if (target && !target.locked) {
        onSelectDrawing(target.id);
        dragStateRef.current = {
          drawingId: target.id,
          mode: hit.mode,
          ...(hit.anchorIdx !== undefined ? { anchorIdx: hit.anchorIdx } : {}),
          startPointer: anchor,
          initialAnchors: target.anchors.map((a) => ({ ...a })),
        };
      }
    } else if (selectedDrawingId) {
      onSelectDrawing(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = overlayRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (replaySelectingCandle) {
      setReplayHoverX(x);
      renderOverlay();
      return;
    }

    const anchor = pointerToAnchor(x, y);
    if (!anchor) return;

    if (draftDrawing) {
      if (draftDrawing.type === "brush") {
        setDraftDrawing((prev) =>
          prev ? { ...prev, anchors: [...prev.anchors, anchor] } : null,
        );
      } else if (draftDrawing.type === "channel" && draftDrawing.anchors.length === 3) {
        setDraftDrawing((prev) =>
          prev ? { ...prev, anchors: [prev.anchors[0]!, prev.anchors[1]!, anchor] } : null,
        );
      } else {
        setDraftDrawing((prev) =>
          prev ? { ...prev, anchors: [prev.anchors[0]!, anchor] } : null,
        );
      }
      return;
    }

    if (dragStateRef.current) {
      const drag = dragStateRef.current;
      const target = drawings.find((d) => d.id === drag.drawingId);
      if (!target) return;
      const dt = anchor.time - drag.startPointer.time;
      const dp = anchor.price - drag.startPointer.price;

      const updatedAnchors =
        drag.mode === "anchor" && drag.anchorIdx !== undefined
          ? drag.initialAnchors.map((a, idx) => (idx === drag.anchorIdx ? anchor : a))
          : drag.initialAnchors.map((a) => ({ time: a.time + dt, price: a.price + dp }));

      onUpdateDrawing({ ...target, anchors: updatedAnchors });
    }
  };

  const handlePointerUp = () => {
    if (draftDrawing && draftDrawing.type === "brush") {
      onAddDrawing(draftDrawing);
      setDraftDrawing(null);
      if (!stayInDrawingMode) onToolComplete();
    }
    dragStateRef.current = null;
  };

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) ?? null,
    [drawings, selectedDrawingId],
  );

  const latestCandle = hoveredCandle ?? (candles.length > 0 ? candles[candles.length - 1]! : null);
  const priceUp = latestCandle ? latestCandle.close >= latestCandle.open : true;

  return (
    <div
      className="btl-chart-pane"
      onPointerDownCapture={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        cursor: replaySelectingCandle
          ? "col-resize"
          : activeTool !== "crosshair"
            ? "crosshair"
            : undefined,
      }}
    >
      {/* Top-Left OHLC Live HUD */}
      <div className="btl-ohlc-hud">
        <span className="btl-hud-symbol">{symbol}</span>
        <span className="btl-hud-badge">{timeframe}</span>
        {loadingCandles && (
          <span className="btl-hud-badge" style={{ color: "#2962FF" }}>
            Loading...
          </span>
        )}
        {latestCandle && (
          <div className="btl-hud-ohlc">
            <span>
              O{" "}
              <strong style={{ color: priceUp ? settings.bullColor : settings.bearColor }}>
                {latestCandle.open.toFixed(symMeta.decimals)}
              </strong>
            </span>
            <span>
              H{" "}
              <strong style={{ color: priceUp ? settings.bullColor : settings.bearColor }}>
                {latestCandle.high.toFixed(symMeta.decimals)}
              </strong>
            </span>
            <span>
              L{" "}
              <strong style={{ color: priceUp ? settings.bullColor : settings.bearColor }}>
                {latestCandle.low.toFixed(symMeta.decimals)}
              </strong>
            </span>
            <span>
              C{" "}
              <strong style={{ color: priceUp ? settings.bullColor : settings.bearColor }}>
                {latestCandle.close.toFixed(symMeta.decimals)}
              </strong>
            </span>
            {latestCandle.volume !== undefined && latestCandle.volume > 0 && (
              <span style={{ color: "var(--text-3)" }}>
                Vol <strong>{latestCandle.volume.toLocaleString()}</strong>
              </span>
            )}
          </div>
        )}
        {lastBidAsk?.bid != null && lastBidAsk?.ask != null && (
          <div className="btl-hud-ohlc" style={{ fontSize: 11 }}>
            <span style={{ color: "#089981" }}>Bid {lastBidAsk.bid.toFixed(symMeta.decimals)}</span>
            <span style={{ color: "#F23645" }}>Ask {lastBidAsk.ask.toFixed(symMeta.decimals)}</span>
            {lastBidAsk.spreadPips != null && (
              <span style={{ color: "var(--text-3)" }}>Spr {lastBidAsk.spreadPips.toFixed(1)}p</span>
            )}
            {lastBidAsk.tradeable === false && (
              <span style={{ color: "#F59E0B", fontWeight: 600 }}>Closed</span>
            )}
          </div>
        )}
      </div>

      {/* Main Lightweight Charts Canvas */}
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {/* Synchronized Interactive Drawing & Replay Overlay */}
      <canvas
        ref={overlayRef}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: activeTool !== "crosshair" || replaySelectingCandle || dragStateRef.current ? "auto" : "none",
          zIndex: 8,
        }}
      />

      {/* Transparent Bottom-Left DFX TRADING Watermark (Section 7) */}
      {settings.showWatermark && (
        <div className="btl-watermark" aria-label="DFX TRADING">
          <LogoMark size={18} />
          <span className="btl-watermark-text">DFX TRADING</span>
        </div>
      )}

      {/* Text Annotation Input Popover */}
      {textModalAnchor && (
        <div
          style={{
            position: "absolute",
            left: Math.min(textModalAnchor.x, 380),
            top: Math.max(12, textModalAnchor.y - 20),
            zIndex: 40,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: 8,
            boxShadow: "0 10px 28px rgba(0,0,0,0.18)",
            display: "flex",
            gap: 6,
            alignItems: "center",
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <input
            autoFocus
            className="dfx-input"
            placeholder="Annotation text..."
            value={textModalAnchor.value}
            onChange={(e) => setTextModalAnchor({ ...textModalAnchor, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && textModalAnchor.value.trim()) {
                onAddDrawing({
                  id: crypto.randomUUID(),
                  type: "text",
                  symbol,
                  timeframe,
                  createdAt: new Date().toISOString(),
                  year: new Date().getUTCFullYear(),
                  anchors: [textModalAnchor.anchor],
                  style: { color: "#FF3D00", lineWidth: 2, text: textModalAnchor.value.trim(), fontSize: 13 },
                });
                setTextModalAnchor(null);
                if (!stayInDrawingMode) onToolComplete();
              } else if (e.key === "Escape") {
                setTextModalAnchor(null);
              }
            }}
            style={{ width: 170, height: 30, fontSize: 12 }}
          />
          <button
            type="button"
            className="btl-btn-gradient"
            onClick={() => {
              if (!textModalAnchor.value.trim()) return;
              onAddDrawing({
                id: crypto.randomUUID(),
                type: "text",
                symbol,
                timeframe,
                createdAt: new Date().toISOString(),
                year: new Date().getUTCFullYear(),
                anchors: [textModalAnchor.anchor],
                style: { color: "#FF3D00", lineWidth: 2, text: textModalAnchor.value.trim(), fontSize: 13 },
              });
              setTextModalAnchor(null);
              if (!stayInDrawingMode) onToolComplete();
            }}
          >
            <Check size={14} />
          </button>
          <button type="button" className="btl-tool-btn" onClick={() => setTextModalAnchor(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Selected Drawing Floating Inspector (Color / Execute Virtual Trade / Delete) */}
      {selectedDrawing && (
        <div className="btl-draw-inspector" onPointerDown={(e) => e.stopPropagation()}>
          <Palette size={13} style={{ color: "var(--text-3)" }} />
          {DRAW_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() =>
                onUpdateDrawing({
                  ...selectedDrawing,
                  style: { ...selectedDrawing.style, color: c },
                })
              }
              style={{
                width: 15,
                height: 15,
                borderRadius: "50%",
                background: c,
                border: selectedDrawing.style.color === c ? "2px solid #0f172a" : "1px solid #cbd5e1",
                cursor: "pointer",
              }}
              aria-label={`Color ${c}`}
            />
          ))}

          {(selectedDrawing.type === "longPosition" || selectedDrawing.type === "shortPosition") &&
            onExecuteFromPositionTool && (
              <>
                <div className="btl-divider-v" />
                <button
                  type="button"
                  className="btl-btn-gradient"
                  onClick={() => {
                    const entry = selectedDrawing.anchors[0]!.price;
                    const tp = selectedDrawing.anchors[1]!.price;
                    const sl =
                      selectedDrawing.anchors[2]?.price ??
                      (selectedDrawing.type === "longPosition"
                        ? entry - Math.abs(tp - entry) / 2
                        : entry + Math.abs(tp - entry) / 2);
                    onExecuteFromPositionTool({
                      direction: selectedDrawing.type === "longPosition" ? "BUY" : "SELL",
                      entryPrice: entry,
                      stopLoss: sl,
                      takeProfit: tp,
                    });
                  }}
                >
                  <TrendingUp size={13} />
                  <span>Execute Virtual {selectedDrawing.type === "longPosition" ? "Buy" : "Sell"}</span>
                </button>
              </>
            )}

          <div className="btl-divider-v" />
          <button
            type="button"
            className="btl-tool-btn"
            style={{ color: "#F23645" }}
            onClick={() => onDeleteDrawing(selectedDrawing.id)}
            title="Delete Drawing"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(255,61,0,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

function pointToSegDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
