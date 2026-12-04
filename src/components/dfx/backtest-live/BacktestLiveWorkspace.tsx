import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { toast } from "sonner";
import {
  Calendar,
  Database,
  History,
  AlertTriangle,
  GripVertical,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import { useUser } from "@/lib/data";
import { fetchBiQuoteSymbolQuote, fetchHistoricalCandles, fetchOandaSymbolPricing, fetchWatchlistQuotes } from "@/lib/market-data/server";
import {
  connectMarketStream,
  mergeLiveTickIntoCandles,
  type LiveQuoteTick,
  type StreamConnectionStatus,
} from "@/lib/superchart/streaming";
import { getSessionAlignmentForSymbol } from "@/lib/superchart/timeframes";
import { normalizeCanonicalSymbol, type SuperchartTimeframe } from "@/components/dfx/superchart/types";
import {
  loadCachedCandles,
  runRollingYearlyCleanup,
  saveCandlesToYearlyCache,
} from "@/lib/market-data/cache";
import { getActiveRollingWindow } from "@/lib/market-data/rolling-retention";
import { resampleCandles } from "@/lib/market-data/csv-importer";
import {
  DEFAULT_CHART_SETTINGS,
  getTimeframeSeconds,
  resolveSymbolMeta,
  type CandleBar,
  type ChartSeriesType,
  type ChartSettings,
  type DrawingObject,
  type DrawingToolType,
  type IndicatorId,
  type ProviderConfig,
  type ReplaySpeed,
  type ReplayState,
  type Timeframe,
  type VirtualTrade,
  type WatchlistQuote,
} from "./types";
import {
  calculatePositionSizing,
  computeBacktestStats,
  evaluateVirtualTradesAtCandle,
  loadChartLayout,
  loadDrawings,
  loadProviderConfig,
  loadVirtualAccountBalance,
  loadVirtualTrades,
  loadWatchlistSymbols,
  saveChartLayout,
  saveDrawings,
  saveProviderConfig,
  saveVirtualAccountBalance,
  saveVirtualTrades,
  saveWatchlistSymbols,
} from "./storage";
import { TopToolbar } from "./TopToolbar";
import { DrawingToolbar, DRAWING_TOOLS_LIST } from "./DrawingToolbar";
import { SuperchartCanvas } from "./SuperchartCanvas";
import { ReplayControlsBar } from "./ReplayControlsBar";
import { WatchlistPanel } from "./WatchlistPanel";
import {
  ChartSettingsModal,
  DataFeedModal,
  IndicatorsModal,
  SymbolSearchModal,
} from "./BacktestLiveModals";
import "./backtest-live.css";

export function BacktestLiveWorkspace() {
  const { theme } = useTheme();
  const { data: me } = useUser();
  const userId = me?.user?.id;
  const workspaceRef = useRef<HTMLDivElement>(null);

  const initialLayout = useMemo(() => loadChartLayout(userId), [userId]);

  // Core chart layout & instrument state
  const [symbol, setSymbol] = useState<string>(initialLayout.symbol || "BTCUSD");
  const [timeframe, setTimeframe] = useState<Timeframe>(initialLayout.timeframe || "15m");
  const [secondaryTimeframe, setSecondaryTimeframe] = useState<Timeframe>(
    initialLayout.secondaryTimeframe || "1h",
  );
  const [splitLayout, setSplitLayout] = useState<"single" | "dual">(initialLayout.splitLayout || "single");
  const [seriesType, setSeriesType] = useState<ChartSeriesType>(initialLayout.seriesType || "candlestick");
  const [indicators, setIndicators] = useState<IndicatorId[]>(initialLayout.indicators || []);
  const [settings, setSettings] = useState<ChartSettings>(
    initialLayout.settings || DEFAULT_CHART_SETTINGS,
  );
  const [layoutName] = useState<string>(initialLayout.name || "DFX Superchart");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Market Data Feed & Candles State
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(() =>
    loadProviderConfig(userId),
  );
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [secondaryCandles, setSecondaryCandles] = useState<CandleBar[]>([]);
  const [loadingCandles, setLoadingCandles] = useState(false);
  const [liveTick, setLiveTick] = useState<LiveQuoteTick | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamConnectionStatus>("disconnected");
  const [streamError, setStreamError] = useState<string | null>(null);
  const [feedInfo, setFeedInfo] = useState<{
    providerUsed: string;
    earliestDate: string | null;
    errorMsg: string | null;
    requiresConfig: boolean;
  }>({
    providerUsed: "Connecting...",
    earliestDate: null,
    errorMsg: null,
    requiresConfig: false,
  });

  // Watchlist & Live Quotes
  const [watchlist, setWatchlist] = useState<string[]>(() => loadWatchlistSymbols(userId));
  const [quotes, setQuotes] = useState<Record<string, WatchlistQuote>>({});
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState<"watchlist" | "trade" | "stats" | null>("watchlist");

  // Drawings & Undo/Redo stacks with Yearly Retention Cleanup
  const [drawings, setDrawings] = useState<DrawingObject[]>(() => {
    const res = loadDrawings(userId);
    return res.drawings;
  });
  const [undoStack, setUndoStack] = useState<DrawingObject[][]>([]);
  const [redoStack, setRedoStack] = useState<DrawingObject[][]>([]);
  const [activeTool, setActiveTool] = useState<DrawingToolType>("crosshair");
  const [magnetMode, setMagnetMode] = useState(false);
  const [stayInDrawingMode, setStayInDrawingMode] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);

  // Bar Replay State (100% Free)
  const [replay, setReplay] = useState<ReplayState>({
    active: false,
    selectingCandle: false,
    playing: false,
    speed: 1,
    replayIndex: 0,
    startDate: null,
  });

  // Virtual Execution & Backtest Stats
  const [accountBalance, setAccountBalance] = useState<number>(() =>
    loadVirtualAccountBalance(userId),
  );
  const [riskPct, setRiskPct] = useState<number>(1);
  const [virtualTrades, setVirtualTrades] = useState<VirtualTrade[]>(() =>
    loadVirtualTrades(userId),
  );
  const [draftOrder, setDraftOrder] = useState({
    direction: "BUY" as "BUY" | "SELL",
    entryPrice: "",
    stopLoss: "",
    takeProfit: "",
    orderType: "MARKET" as "MARKET" | "LIMIT",
  });

  // Modals & Navigation triggers
  const [symbolModalMode, setSymbolModalMode] = useState<"switch" | "add" | null>(null);
  const [showIndicatorsModal, setShowIndicatorsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showDataFeedModal, setShowDataFeedModal] = useState(false);
  const [scrollToTimeSec, setScrollToTimeSec] = useState<number | null>(null);
  const [liveClock, setLiveClock] = useState<string>("");
  const [jumpDateInput, setJumpDateInput] = useState<string>("");

  const rollingWindow = useMemo(() => getActiveRollingWindow(), []);

  // Re-sync user-scoped storage when user loads
  useEffect(() => {
    if (!userId) return;
    setWatchlist(loadWatchlistSymbols(userId));
    setDrawings(loadDrawings(userId).drawings);
    setVirtualTrades(loadVirtualTrades(userId));
    setAccountBalance(loadVirtualAccountBalance(userId));
    setProviderConfig(loadProviderConfig(userId));
  }, [userId]);

  // Live Clock in bottom bar (matches TradingView UTC clock)
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setLiveClock(now.toLocaleTimeString("en-US", { hour12: true }));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Automatic Rolling Yearly Cache Cleanup (preserves active chart & ongoing replay)
  useEffect(() => {
    runRollingYearlyCleanup({
      activeSymbol: symbol,
      activeTimeframe: timeframe,
      replayActive: replay.active,
    }).catch(() => {});
  }, [symbol, timeframe, replay.active]);

  // Load Candles (IndexedDB Yearly Cache first -> Server Provider Fetch -> Merge & Persist)
  const loadSymbolData = useCallback(
    async (
      targetSymbol: string,
      targetTf: Timeframe,
      opts?: { startDate?: string; endDate?: string; mergeWithExisting?: boolean },
    ) => {
      setLoadingCandles(true);
      try {
        // 1. Fast IndexedDB cache check first
        const cached = await loadCachedCandles(targetSymbol, targetTf);
        if (cached.candles.length > 0 && !opts?.mergeWithExisting) {
          setCandles(cached.candles);
          setFeedInfo({
            providerUsed: `${cached.source || "Cached"} (IndexedDB)`,
            earliestDate: new Date(cached.candles[0]!.time * 1000).toISOString().slice(0, 10),
            errorMsg: null,
            requiresConfig: false,
          });
        }

        // 2. Fetch live / requested historical chunk via secure Server Function
        const res = await fetchHistoricalCandles({
          data: {
            symbol: targetSymbol,
            timeframe: targetTf,
            startDate: opts?.startDate ?? rollingWindow.startDateIso,
            endDate: opts?.endDate ?? new Date().toISOString().slice(0, 10),
            limit: 1500,
            provider: providerConfig.preferredProvider,
            apiKeys: {
              twelveDataKey: providerConfig.twelveDataKey,
              polygonKey: providerConfig.polygonKey,
              alphaVantageKey: providerConfig.alphaVantageKey,
              eodhdKey: providerConfig.eodhdKey,
            },
          },
        });

        if (res.ok && res.candles.length > 0) {
          const mergedMap = new Map<number, CandleBar>();
          for (const c of cached.candles) mergedMap.set(c.time, c);
          for (const c of res.candles) mergedMap.set(c.time, c);
          const merged = Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);

          setCandles(merged);
          await saveCandlesToYearlyCache(targetSymbol, targetTf, merged, res.providerUsed);

          setFeedInfo({
            providerUsed: res.providerUsed,
            earliestDate: new Date(merged[0]!.time * 1000).toISOString().slice(0, 10),
            errorMsg: null,
            requiresConfig: false,
          });
        } else if (cached.candles.length === 0) {
          setCandles([]);
          setFeedInfo({
            providerUsed: res.providerUsed,
            earliestDate: res.earliestAvailableDate,
            errorMsg: res.message || "Historical feed not connected.",
            requiresConfig: Boolean(res.requiresConfiguration),
          });
        } else if (res.message) {
          // Keep locally imported CSV / cached candles even when live API key isn't set
          setFeedInfo((prev) => ({
            ...prev,
            earliestDate: new Date(cached.candles[0]!.time * 1000).toISOString().slice(0, 10),
            requiresConfig: false,
          }));
        }
      } catch (err) {
        console.error(err);
        setFeedInfo({
          providerUsed: "Connection Error",
          earliestDate: null,
          errorMsg: err instanceof Error ? err.message : "Failed to fetch historical candles.",
          requiresConfig: false,
        });
      } finally {
        setLoadingCandles(false);
      }
    },
    [providerConfig, rollingWindow.startDateIso],
  );

  useEffect(() => {
    loadSymbolData(symbol, timeframe);
  }, [symbol, timeframe, loadSymbolData]);

  // Load secondary split pane data when dual layout enabled
  useEffect(() => {
    if (splitLayout !== "dual") return;
    let cancelled = false;
    (async () => {
      const cached = await loadCachedCandles(symbol, secondaryTimeframe);
      if (cached.candles.length > 0 && !cancelled) {
        setSecondaryCandles(cached.candles);
      }
      const res = await fetchHistoricalCandles({
        data: {
          symbol,
          timeframe: secondaryTimeframe,
          startDate: rollingWindow.startDateIso,
          endDate: new Date().toISOString().slice(0, 10),
          limit: 1000,
          provider: providerConfig.preferredProvider,
          apiKeys: {
            twelveDataKey: providerConfig.twelveDataKey,
            polygonKey: providerConfig.polygonKey,
            alphaVantageKey: providerConfig.alphaVantageKey,
            eodhdKey: providerConfig.eodhdKey,
          },
        },
      });
      if (res.ok && res.candles.length > 0 && !cancelled) {
        setSecondaryCandles(res.candles);
        await saveCandlesToYearlyCache(symbol, secondaryTimeframe, res.candles, res.providerUsed);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [splitLayout, symbol, secondaryTimeframe, providerConfig, rollingWindow.startDateIso]);

  // Watchlist live quotes refresh
  const refreshQuotes = useCallback(async () => {
    setQuotesLoading(true);
    try {
      const res = await fetchWatchlistQuotes({
        data: {
          symbols: watchlist,
          apiKeys: {
            twelveDataKey: providerConfig.twelveDataKey,
            polygonKey: providerConfig.polygonKey,
            eodhdKey: providerConfig.eodhdKey,
          },
        },
      });
      const map: Record<string, WatchlistQuote> = {};
      for (const q of res) map[q.symbol] = q;
      setQuotes(map);
    } catch {
      // ignore quote error
    } finally {
      setQuotesLoading(false);
    }
  }, [watchlist, providerConfig.twelveDataKey, providerConfig.polygonKey, providerConfig.eodhdKey]);

  useEffect(() => {
    refreshQuotes();
    const timer = setInterval(refreshQuotes, 25000);
    return () => clearInterval(timer);
  }, [refreshQuotes]);

  // Fetch initial OANDA Bid/Ask/Spread snapshot + connect real-time stream (disabled during Bar Replay)
  useEffect(() => {
    if (replay.active || replay.selectingCandle) {
      setStreamStatus("disconnected");
      setStreamError(null);
      return;
    }

    setLiveTick(null);
    setStreamError(null);
    const canonical = normalizeCanonicalSymbol(symbol);
    const meta = resolveSymbolMeta(symbol);
    const streamTf = (timeframe === "D" ? "1D" : timeframe === "W" ? "1W" : timeframe === "M" ? "1M" : timeframe) as SuperchartTimeframe;

    let alive = true;
    const isDxy = canonical === "DXY" || canonical === "TVCDXY" || providerConfig.preferredProvider === "biquote";
    if (isDxy && meta.providers?.biquote) {
      fetchBiQuoteSymbolQuote({ data: { symbols: [meta.providers.biquote] } })
        .then((res) => {
          if (!alive || !res.ok || res.quotes.length === 0) return;
          const q = res.quotes[0]!;
          if (q.bid == null || q.ask == null || q.mid == null) return;
          const bid = q.bid;
          const ask = q.ask;
          const mid = q.mid;
          const spread = q.spread ?? Math.max(0, ask - bid);
          const quoteTimeMs = q.lastQuoteAt ? Date.parse(q.lastQuoteAt) : q.timestamp ? Date.parse(q.timestamp) : Date.now();
          setLiveTick((prev) =>
            prev && prev.symbol === canonical
              ? prev
              : {
                  symbol: canonical,
                  bid,
                  ask,
                  mid,
                  spread,
                  spreadPips: q.spreadPips ?? 0,
                  timeMs: Number.isFinite(quoteTimeMs) ? quoteTimeMs : Date.now(),
                  tradeable: q.marketState === "open" && !q.stale,
                  marketState: q.marketState,
                  stale: q.stale,
                  quoteAgeSeconds: q.quoteAgeSeconds,
                  dayDiffPercent: q.dayDiffPercent,
                  source: "BiQuote REST",
                },
          );
        })
        .catch(() => {});
    } else if (!isDxy && (!meta.providers?.binance || providerConfig.preferredProvider === "oanda") && meta.providers?.oanda) {
      fetchOandaSymbolPricing({ data: { symbols: [symbol] } })
        .then((res) => {
          if (!alive || !res.ok || res.quotes.length === 0) return;
          const q = res.quotes[0]!;
          if (q.bid != null && q.ask != null && q.mid != null && q.spread != null && q.spreadPips != null) {
            setLiveTick((prev) =>
              prev && prev.symbol === q.symbol
                ? prev
                : {
                    symbol: q.symbol,
                    bid: q.bid!,
                    ask: q.ask!,
                    mid: q.mid!,
                    spread: q.spread!,
                    spreadPips: q.spreadPips!,
                    timeMs: q.time ? Date.parse(q.time) : Date.now(),
                    tradeable: q.tradeable,
                    source: "OANDA Pricing REST",
                  },
            );
          }
        })
        .catch(() => {});
    }

    const stop = connectMarketStream(symbol, streamTf, {
      preferredProvider: providerConfig.preferredProvider,
      onStatusChange: (s) => {
        setStreamStatus(s);
        if (s === "connected") setStreamError(null);
      },
      onErrorMessage: (msg) => setStreamError(msg),
      onTickUpdate: (tick) => {
        setLiveTick(tick);
        setStreamError(null);
        const alignment = getSessionAlignmentForSymbol(canonical, providerConfig.preferredProvider);
        setCandles((prev) => mergeLiveTickIntoCandles(prev, tick, streamTf, alignment));
        setQuotes((prev) => ({
          ...prev,
          [canonical]: {
            symbol: canonical,
            last: tick.mid,
            bid: tick.bid,
            ask: tick.ask,
            spread: tick.spread,
            spreadPips: tick.spreadPips,
            tradeable: tick.tradeable,
            ...(tick.marketState ? { marketState: tick.marketState } : {}),
            ...(tick.stale !== undefined ? { stale: tick.stale } : {}),
            ...(tick.quoteAgeSeconds !== undefined ? { quoteAgeSeconds: tick.quoteAgeSeconds } : {}),
            change: prev[canonical]?.change ?? null,
            changePct:
              tick.marketState === "closed" || tick.stale
                ? null
                : (tick.dayDiffPercent ?? prev[canonical]?.changePct ?? null),
            source: tick.source,
            updatedAt: new Date(tick.timeMs).toISOString(),
          },
        }));
      },
      onCandleUpdate: (bar) => {
        setStreamError(null);
        setCandles((prev) => {
          if (prev.length === 0) return [bar];
          const last = prev[prev.length - 1]!;
          if (bar.time === last.time) return prev.slice(0, -1).concat(bar);
          if (bar.time > last.time) return [...prev, bar];
          return prev;
        });
        setQuotes((prev) => ({
          ...prev,
          [canonical]: {
            symbol: canonical,
            last: bar.close,
            change: prev[canonical]?.change ?? null,
            changePct: prev[canonical]?.changePct ?? null,
            source: "Binance WS Live",
            updatedAt: new Date().toISOString(),
          },
        }));
      },
    });

    return () => {
      alive = false;
      stop();
    };
  }, [symbol, timeframe, replay.active, replay.selectingCandle, providerConfig.preferredProvider]);

  // Pagination: Load earlier historical chunk ending just before oldest cached candle
  const handleLoadEarlierHistory = async () => {
    if (candles.length === 0) return;
    const oldestSec = candles[0]!.time;
    const earliestDateIso = new Date(oldestSec * 1000).toISOString().slice(0, 10);
    if (earliestDateIso <= rollingWindow.startDateIso) {
      toast.info(`Already loaded down to ${rollingWindow.startDateIso}`);
      return;
    }
    const endDt = new Date((oldestSec - getTimeframeSeconds(timeframe)) * 1000)
      .toISOString()
      .slice(0, 10);
    await loadSymbolData(symbol, timeframe, {
      startDate: rollingWindow.startDateIso,
      endDate: endDt,
      mergeWithExisting: true,
    });
    toast.success(`Loaded earlier historical chunk ending ${endDt}`);
  };

  // Drawings mutation helpers with Undo/Redo & persistence
  const pushDrawingsState = useCallback(
    (next: DrawingObject[]) => {
      setUndoStack((prev) => [...prev.slice(-29), drawings]);
      setRedoStack([]);
      setDrawings(next);
      saveDrawings(next, userId);
    },
    [drawings, userId],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1]!;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, drawings]);
    setDrawings(prev);
    saveDrawings(prev, userId);
  }, [undoStack, drawings, userId]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, drawings]);
    setDrawings(next);
    saveDrawings(next, userId);
  }, [redoStack, drawings, userId]);

  const symbolDrawings = useMemo(
    () => drawings.filter((d) => d.symbol === symbol),
    [drawings, symbol],
  );

  // Keyboard shortcuts: Ctrl+Z, Ctrl+Y, Delete
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (
          selectedDrawingId &&
          !(document.activeElement instanceof HTMLInputElement) &&
          !(document.activeElement instanceof HTMLTextAreaElement)
        ) {
          pushDrawingsState(drawings.filter((d) => d.id !== selectedDrawingId));
          setSelectedDrawingId(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndo, handleRedo, selectedDrawingId, drawings, pushDrawingsState]);

  // Visible candles strictly sliced during Bar Replay so future candles NEVER appear
  const visibleCandles = useMemo(() => {
    if (!replay.active || candles.length === 0) return candles;
    const clampedIdx = Math.max(0, Math.min(candles.length - 1, replay.replayIndex));
    return candles.slice(0, clampedIdx + 1);
  }, [candles, replay.active, replay.replayIndex]);

  const currentCandle =
    visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1]! : null;
  const currentPrice = currentCandle?.close ?? null;

  // Step replay forward & evaluate virtual positions against real candle High/Low
  const stepReplayForward = useCallback(() => {
    setReplay((prev) => {
      if (!prev.active || candles.length === 0) return prev;
      if (prev.replayIndex >= candles.length - 1) {
        return { ...prev, playing: false };
      }
      const nextIdx = prev.replayIndex + 1;
      const bar = candles[nextIdx]!;

      setVirtualTrades((currTrades) => {
        const evalRes = evaluateVirtualTradesAtCandle(currTrades, bar, symbol);
        if (evalRes.triggeredEvents.length > 0) {
          evalRes.triggeredEvents.forEach((ev) => toast.info(ev));
        }
        saveVirtualTrades(evalRes.updated, userId);
        return evalRes.updated;
      });

      return { ...prev, replayIndex: nextIdx };
    });
  }, [candles, symbol, userId]);

  const stepReplayBackward = useCallback(() => {
    setReplay((prev) => ({
      ...prev,
      playing: false,
      replayIndex: Math.max(1, prev.replayIndex - 1),
    }));
  }, []);

  // Bar Replay interval timer scaled cleanly by selected speed (0.5x to 50x)
  useEffect(() => {
    if (!replay.active || !replay.playing) return;
    const intervalMs = Math.max(20, Math.round(1000 / replay.speed));
    const timer = setInterval(stepReplayForward, intervalMs);
    return () => clearInterval(timer);
  }, [replay.active, replay.playing, replay.speed, stepReplayForward]);

  // Place Virtual Trade (Market or Limit)
  const placeVirtualOrder = (override?: {
    direction: "BUY" | "SELL";
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
  }) => {
    const dir = override?.direction ?? draftOrder.direction;
    const entry = override?.entryPrice ?? (Number(draftOrder.entryPrice) || currentPrice || 0);
    const sl = override?.stopLoss ?? (Number(draftOrder.stopLoss) || 0);
    const tp = override?.takeProfit ?? (Number(draftOrder.takeProfit) || 0);
    if (!entry) {
      toast.error("Load market candles or enter a valid entry price first.");
      return;
    }

    const stats = computeBacktestStats(virtualTrades, accountBalance);
    const sizing = calculatePositionSizing({
      symbol,
      accountBalance: stats.currentBalance,
      riskPct,
      entryPrice: entry,
      stopLoss: sl,
      takeProfit: tp,
    });

    const newTrade: VirtualTrade = {
      id: crypto.randomUUID(),
      symbol,
      timeframe,
      direction: dir,
      orderType: override ? "MARKET" : draftOrder.orderType,
      status: !override && draftOrder.orderType === "LIMIT" ? "PENDING" : "OPEN",
      entryPrice: entry,
      stopLoss: sl,
      takeProfit: tp,
      lotSize: sizing.lotSize,
      riskPct,
      accountBalanceAtEntry: stats.currentBalance,
      riskAmount: sizing.riskAmount,
      pnl: 0,
      rrRatio: sizing.rrRatio,
      openTime: currentCandle?.time ?? Math.floor(Date.now() / 1000),
    };

    const nextTrades = [newTrade, ...virtualTrades];
    setVirtualTrades(nextTrades);
    saveVirtualTrades(nextTrades, userId);
    toast.success(`Virtual ${dir} order placed @ ${entry}`);
  };

  const handleCloseTradeManually = (tradeId: string) => {
    if (!currentCandle) return;
    const next = virtualTrades.map((t): VirtualTrade => {
      if (t.id !== tradeId) return t;
      const slDist = Math.abs(t.entryPrice - t.stopLoss);
      const move =
        t.direction === "BUY"
          ? currentCandle.close - t.entryPrice
          : t.entryPrice - currentCandle.close;
      const rMultiple = slDist > 0 ? move / slDist : 0;
      const realizedPnl = Math.round(t.riskAmount * rMultiple * 100) / 100;
      return {
        ...t,
        status: "CLOSED",
        exitPrice: currentCandle.close,
        closeTime: currentCandle.time,
        exitReason: "MANUAL",
        pnl: realizedPnl,
      };
    });
    setVirtualTrades(next);
    saveVirtualTrades(next, userId);
    toast.success("Virtual trade closed manually");
  };

  const stats = useMemo(
    () => computeBacktestStats(virtualTrades, accountBalance),
    [virtualTrades, accountBalance],
  );

  // Import Historical CSV/JSON handler
  const handleImportHistoricalCandles = async (imported: CandleBar[], label: string) => {
    const resampled = resampleCandles(imported, timeframe);
    await saveCandlesToYearlyCache(symbol, timeframe, resampled, `CSV (${label})`);
    // Also store higher timeframes cleanly so timeframe switches work immediately
    for (const tf of ["5m", "15m", "1h", "4h", "D", "W", "M"] as Timeframe[]) {
      const r = resampleCandles(imported, tf);
      if (r.length > 0) await saveCandlesToYearlyCache(symbol, tf, r, `CSV (${label})`);
    }
    setCandles(resampled);
    setFeedInfo({
      providerUsed: `Imported File (${label})`,
      earliestDate: new Date(resampled[0]!.time * 1000).toISOString().slice(0, 10),
      errorMsg: null,
      requiresConfig: false,
    });
    toast.success(`Imported ${resampled.length.toLocaleString()} historical candles from ${label}`);
  };

  // Bottom Quick Date Ranges
  const handleQuickRange = (range: "1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "ALL") => {
    if (visibleCandles.length === 0) return;
    const latest = visibleCandles[visibleCandles.length - 1]!.time;
    if (range === "ALL") {
      setScrollToTimeSec(visibleCandles[0]!.time);
      return;
    }
    if (range === "YTD") {
      const y = new Date(latest * 1000).getUTCFullYear();
      setScrollToTimeSec(Math.floor(Date.UTC(y, 0, 1) / 1000));
      return;
    }
    const daysMap = { "1D": 1, "5D": 5, "1M": 30, "3M": 90, "6M": 180, "1Y": 365, "5Y": 1825 };
    setScrollToTimeSec(latest - daysMap[range] * 86400);
  };

  const handleToggleFullscreen = async () => {
    if (!workspaceRef.current) return;
    if (!document.fullscreenElement) {
      await workspaceRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const handleCaptureSnapshot = () => {
    const canvas = workspaceRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `DFX-${symbol}-${timeframe}-${new Date().toISOString().slice(0, 10)}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast.success("Chart snapshot downloaded");
  };

  const handleSaveLayout = () => {
    saveChartLayout(
      {
        id: "default",
        name: layoutName,
        symbol,
        timeframe,
        secondaryTimeframe,
        splitLayout,
        seriesType,
        indicators,
        settings,
        watchlist,
        updatedAt: new Date().toISOString(),
      },
      userId,
    );
    saveDrawings(drawings, userId);
    toast.success("Chart layout and drawings saved");
  };

  return (
    <div ref={workspaceRef} className={`btl-workspace ${isFullscreen ? "fullscreen" : ""}`}>
      {/* 1. SUPERCHARTS TOP TOOLBAR */}
      <TopToolbar
        symbol={symbol}
        onOpenSymbolSearch={() => setSymbolModalMode("switch")}
        onOpenAddSymbol={() => setSymbolModalMode("add")}
        timeframe={timeframe}
        onSelectTimeframe={(tf) => {
          setTimeframe(tf);
        }}
        seriesType={seriesType}
        onSelectSeriesType={setSeriesType}
        activeIndicatorsCount={indicators.length}
        onOpenIndicators={() => setShowIndicatorsModal(true)}
        replayActive={replay.active}
        onToggleReplay={() => {
          setReplay((prev) => {
            if (prev.active) {
              return { ...prev, active: false, selectingCandle: false, playing: false };
            }
            const mid = Math.max(0, Math.floor(candles.length * 0.65));
            return {
              ...prev,
              active: true,
              selectingCandle: true,
              playing: false,
              replayIndex: mid,
            };
          });
        }}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        splitLayout={splitLayout}
        onToggleSplitLayout={() => setSplitLayout((s) => (s === "single" ? "dual" : "single"))}
        secondaryTimeframe={secondaryTimeframe}
        onSelectSecondaryTimeframe={setSecondaryTimeframe}
        layoutName={layoutName}
        onSaveLayout={handleSaveLayout}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenDataFeed={() => setShowDataFeedModal(true)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onCaptureSnapshot={handleCaptureSnapshot}
        rightPanelTab={rightPanelTab}
        onToggleTradePanel={() => setRightPanelTab((t) => (t === "trade" ? "watchlist" : "trade"))}
        providerStatusLabel={feedInfo.providerUsed.split(" ")[0] || "Feed"}
        streamStatus={streamStatus}
        streamError={streamError}
        loadingCandles={loadingCandles}
        {...(liveTick ? { tradeable: liveTick.tradeable } : {})}
      />

      {/* 2. MAIN WORKSPACE BODY */}
      <div className="btl-body">
        {/* Left Vertical Drawing Toolbar */}
        <DrawingToolbar
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          magnetMode={magnetMode}
          onToggleMagnet={() => setMagnetMode((m) => !m)}
          stayInDrawingMode={stayInDrawingMode}
          onToggleStayInMode={() => setStayInDrawingMode((s) => !s)}
          drawingsCount={symbolDrawings.length}
          selectedDrawingId={selectedDrawingId}
          onDeleteSelected={() => {
            if (!selectedDrawingId) return;
            pushDrawingsState(drawings.filter((d) => d.id !== selectedDrawingId));
            setSelectedDrawingId(null);
          }}
          onClearAllDrawings={() => {
            pushDrawingsState(drawings.filter((d) => d.symbol !== symbol));
            setSelectedDrawingId(null);
            toast.success(`Cleared drawings on ${symbol}`);
          }}
        />

        {/* Center Chart Stage */}
        <div className="btl-center">
          {/* Floating Top-Center Favorites Drawing Strip (Matching TradingView Screenshot) */}
          <div className="btl-float-drawbar" aria-label="Favorite Drawing Tools">
            <GripVertical size={13} style={{ color: "var(--text-3)", marginRight: 2 }} />
            {DRAWING_TOOLS_LIST.filter((t) => t.favorite).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`btl-float-btn ${activeTool === t.id ? "active" : ""}`}
                  onClick={() => setActiveTool(t.id)}
                  title={t.label}
                >
                  <Icon size={14} />
                </button>
              );
            })}
          </div>

          {replay.active && replay.selectingCandle && (
            <div className="btl-replay-banner">
              <span>Click any historical candle on the chart to jump replay</span>
            </div>
          )}

          {/* Chart Container (1-Pane or 2-Pane Split) */}
          <div className={`btl-charts-split ${splitLayout === "dual" ? "dual" : ""}`}>
            <SuperchartCanvas
              symbol={symbol}
              timeframe={timeframe}
              candles={visibleCandles}
              seriesType={seriesType}
              indicators={indicators}
              settings={settings}
              activeTool={activeTool}
              magnetMode={magnetMode}
              stayInDrawingMode={stayInDrawingMode}
              onToolComplete={() => setActiveTool("crosshair")}
              drawings={symbolDrawings}
              selectedDrawingId={selectedDrawingId}
              onSelectDrawing={setSelectedDrawingId}
              onAddDrawing={(d) => pushDrawingsState([...drawings, d])}
              onUpdateDrawing={(d) => {
                const next = drawings.map((item) => (item.id === d.id ? d : item));
                setDrawings(next);
                saveDrawings(next, userId);
              }}
              onDeleteDrawing={(id) => {
                pushDrawingsState(drawings.filter((d) => d.id !== id));
                setSelectedDrawingId(null);
              }}
              replaySelectingCandle={replay.active && replay.selectingCandle}
              onReplayCandleClick={(idx, c) => {
                setReplay((prev) => ({
                  ...prev,
                  selectingCandle: false,
                  playing: false,
                  replayIndex: idx,
                  startDate: new Date(c.time * 1000).toISOString().slice(0, 10),
                }));
              }}
              virtualTrades={virtualTrades}
              accountBalance={stats.currentBalance}
              riskPct={riskPct}
              onExecuteFromPositionTool={(params) => {
                placeVirtualOrder(params);
                setRightPanelTab("trade");
              }}
              scrollToTimeSec={scrollToTimeSec}
              theme={theme}
              loadingCandles={loadingCandles}
              lastBidAsk={
                !replay.active && liveTick && liveTick.symbol === normalizeCanonicalSymbol(symbol)
                  ? {
                      bid: liveTick.bid,
                      ask: liveTick.ask,
                      spread: liveTick.spread,
                      spreadPips: liveTick.spreadPips,
                      tradeable: liveTick.tradeable,
                    }
                  : null
              }
            />

            {splitLayout === "dual" && (
              <SuperchartCanvas
                symbol={symbol}
                timeframe={secondaryTimeframe}
                candles={
                  replay.active && currentCandle
                    ? secondaryCandles.filter((c) => c.time <= currentCandle.time)
                    : secondaryCandles
                }
                seriesType={seriesType}
                indicators={indicators}
                settings={settings}
                activeTool="crosshair"
                magnetMode={magnetMode}
                stayInDrawingMode={false}
                onToolComplete={() => {}}
                drawings={symbolDrawings}
                selectedDrawingId={null}
                onSelectDrawing={() => {}}
                onAddDrawing={() => {}}
                onUpdateDrawing={() => {}}
                onDeleteDrawing={() => {}}
                replaySelectingCandle={false}
                virtualTrades={virtualTrades}
                accountBalance={stats.currentBalance}
                riskPct={riskPct}
                theme={theme}
              />
            )}
          </div>

          {/* Honest Data Configuration Notice (Only shown when symbol has no active candles & requires API key/CSV) */}
          {!loadingCandles && candles.length === 0 && feedInfo.errorMsg && (
            <div className="btl-feed-notice">
              <div className="btl-feed-card">
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <AlertTriangle size={18} style={{ color: "#FF3D00" }} />
                  <h4 style={{ margin: 0, fontSize: 14.5 }}>
                    Connect Historical Market Feed for {symbol} ({timeframe})
                  </h4>
                </div>
                <p style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55, marginBottom: 12 }}>
                  {feedInfo.errorMsg}
                </p>
                <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 12 }}>
                  Earliest Expected Coverage: <strong>{feedInfo.earliestDate || "2000-01-01"}</strong> • Zero synthetic or random prices are generated.
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    className="btl-btn-gradient"
                    onClick={() => setShowDataFeedModal(true)}
                  >
                    <Database size={13} />
                    <span>Connect Provider API Key / CSV</span>
                  </button>
                  <button
                    type="button"
                    className="btl-btn-outline"
                    onClick={() => {
                      setSymbol("BTCUSD");
                      toast.info("Loaded live Binance Public historical feed for BTCUSD");
                    }}
                  >
                    <span>Load Free Public BTCUSD Feed</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Free Bar Replay Controller Bar */}
          <ReplayControlsBar
            replay={replay}
            candles={candles}
            timeframe={timeframe}
            onChangeTimeframe={setTimeframe}
            onToggleSelectCandle={() =>
              setReplay((prev) => ({ ...prev, selectingCandle: !prev.selectingCandle }))
            }
            onJumpToDate={(dateIso) => {
              const targetSec = Math.floor(Date.parse(`${dateIso}T00:00:00Z`) / 1000);
              const idx = candles.findIndex((c) => c.time >= targetSec);
              if (idx < 0) {
                toast.warning(
                  `Loaded candles start at ${feedInfo.earliestDate || "later date"}. Fetching / importing earlier chunks from ${dateIso}...`,
                );
                loadSymbolData(symbol, timeframe, { startDate: dateIso, mergeWithExisting: true });
              } else {
                setReplay((prev) => ({
                  ...prev,
                  playing: false,
                  selectingCandle: false,
                  replayIndex: Math.max(1, idx),
                  startDate: dateIso,
                }));
              }
            }}
            onTogglePlay={() =>
              setReplay((prev) => ({ ...prev, playing: !prev.playing, selectingCandle: false }))
            }
            onStepForward={stepReplayForward}
            onStepBackward={stepReplayBackward}
            onChangeSpeed={(speed: ReplaySpeed) => setReplay((prev) => ({ ...prev, speed }))}
            onResetReplay={() =>
              setReplay((prev) => ({
                ...prev,
                playing: false,
                replayIndex: Math.min(20, Math.max(0, candles.length - 1)),
              }))
            }
            onExitReplay={() =>
              setReplay((prev) => ({ ...prev, active: false, playing: false, selectingCandle: false }))
            }
          />

          {/* Bottom Time Range / Historical Jump / Scale Bar (Matching TradingView screenshot) */}
          <div className="btl-bottom-bar">
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {(["1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "ALL"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className="btl-tf-btn"
                  style={{ fontSize: 11, padding: "2px 6px" }}
                  onClick={() => handleQuickRange(r)}
                >
                  {r === "ALL" ? `All (${rollingWindow.startYear}–Now)` : r}
                </button>
              ))}

              <div className="btl-divider-v" style={{ height: 14 }} />

              <label
                style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--text-3)" }}
                title="Jump chart view to specific historical date"
              >
                <Calendar size={12} />
                <input
                  type="date"
                  min={`${rollingWindow.startYear}-01-01`}
                  max={new Date().toISOString().slice(0, 10)}
                  value={jumpDateInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setJumpDateInput(v);
                    if (v) {
                      const sec = Math.floor(Date.parse(`${v}T00:00:00Z`) / 1000);
                      setScrollToTimeSec(sec);
                      if (candles.length > 0 && sec < candles[0]!.time) {
                        loadSymbolData(symbol, timeframe, { startDate: v, mergeWithExisting: true });
                      }
                    }
                  }}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 5,
                    background: "transparent",
                    color: "var(--text-2)",
                    fontSize: 10.5,
                    padding: "1px 4px",
                  }}
                />
              </label>

              <button
                type="button"
                className="btl-tf-btn"
                style={{ fontSize: 11, gap: 3, display: "inline-flex", alignItems: "center" }}
                onClick={handleLoadEarlierHistory}
                title="Load earlier historical candles back toward 2000"
              >
                <History size={12} />
                <span>Load Earlier</span>
              </button>

              {feedInfo.earliestDate && (
                <span style={{ fontSize: 10.5, color: "var(--text-3)", whiteSpace: "nowrap" }}>
                  Earliest: <strong>{feedInfo.earliestDate}</strong>
                </span>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span className="mono" style={{ fontSize: 11, color: "var(--text-2)", whiteSpace: "nowrap" }}>
                {liveClock} {settings.timezone}
              </span>
              <div className="btl-divider-v" style={{ height: 14 }} />
              <button
                type="button"
                className={`btl-tf-btn ${settings.priceScaleMode === "percentage" ? "active" : ""}`}
                style={{ fontSize: 11, padding: "2px 6px" }}
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    priceScaleMode: s.priceScaleMode === "percentage" ? "normal" : "percentage",
                  }))
                }
              >
                %
              </button>
              <button
                type="button"
                className={`btl-tf-btn ${settings.priceScaleMode === "logarithmic" ? "active" : ""}`}
                style={{ fontSize: 11, padding: "2px 6px" }}
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    priceScaleMode: s.priceScaleMode === "logarithmic" ? "normal" : "logarithmic",
                  }))
                }
              >
                log
              </button>
              <button
                type="button"
                className={`btl-tf-btn ${settings.autoScale ? "active" : ""}`}
                style={{ fontSize: 11, padding: "2px 6px" }}
                onClick={() => setSettings((s) => ({ ...s, autoScale: !s.autoScale }))}
              >
                auto
              </button>
            </div>
          </div>
        </div>

        {/* 3. RIGHT SIDEBAR: WATCHLIST + VIRTUAL ORDER EXECUTION + STATS */}
        <WatchlistPanel
          activeTab={rightPanelTab}
          onSelectTab={setRightPanelTab}
          symbols={watchlist}
          activeSymbol={symbol}
          onSelectSymbol={(sym) => {
            setSymbol(sym);
            setReplay((r) => ({ ...r, playing: false }));
          }}
          onAddSymbolClick={() => setSymbolModalMode("add")}
          onRemoveSymbol={(sym) => {
            const next = watchlist.filter((x) => x !== sym);
            setWatchlist(next);
            saveWatchlistSymbols(next, userId);
            if (symbol === sym && next.length > 0) setSymbol(next[0]!);
          }}
          onReorderSymbol={(idx, delta) => {
            const target = idx + delta;
            if (target < 0 || target >= watchlist.length) return;
            const copy = [...watchlist];
            const [item] = copy.splice(idx, 1);
            copy.splice(target, 0, item!);
            setWatchlist(copy);
            saveWatchlistSymbols(copy, userId);
          }}
          quotes={quotes}
          quotesLoading={quotesLoading}
          onRefreshQuotes={refreshQuotes}
          currentPrice={currentPrice}
          accountBalance={accountBalance}
          onChangeAccountBalance={(b) => {
            setAccountBalance(b);
            saveVirtualAccountBalance(b, userId);
          }}
          riskPct={riskPct}
          onChangeRiskPct={setRiskPct}
          draftOrder={draftOrder}
          onChangeDraftOrder={setDraftOrder}
          onPlaceVirtualOrder={() => placeVirtualOrder()}
          virtualTrades={virtualTrades}
          onCloseTradeManually={handleCloseTradeManually}
          onDeleteVirtualTrade={(id) => {
            const next = virtualTrades.filter((t) => t.id !== id);
            setVirtualTrades(next);
            saveVirtualTrades(next, userId);
          }}
          stats={stats}
          onResetVirtualAccount={() => {
            setVirtualTrades([]);
            saveVirtualTrades([], userId);
            toast.success("Virtual backtest history cleared");
          }}
        />
      </div>

      {/* MODALS */}
      {symbolModalMode && (
        <SymbolSearchModal
          mode={symbolModalMode}
          watchlist={watchlist}
          onSelectSymbol={(sym) => setSymbol(sym)}
          onAddToWatchlist={(sym) => {
            if (!watchlist.includes(sym)) {
              const next = [...watchlist, sym];
              setWatchlist(next);
              saveWatchlistSymbols(next, userId);
              toast.success(`${sym} added to watchlist`);
            }
          }}
          onClose={() => setSymbolModalMode(null)}
        />
      )}

      {showIndicatorsModal && (
        <IndicatorsModal
          active={indicators}
          onToggle={(id) =>
            setIndicators((curr) =>
              curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id],
            )
          }
          onClose={() => setShowIndicatorsModal(false)}
        />
      )}

      {showSettingsModal && (
        <ChartSettingsModal
          settings={settings}
          onUpdate={setSettings}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showDataFeedModal && (
        <DataFeedModal
          symbol={symbol}
          timeframe={timeframe}
          config={providerConfig}
          onSaveConfig={(cfg) => {
            setProviderConfig(cfg);
            saveProviderConfig(cfg, userId);
            toast.success("Market data provider configuration saved");
          }}
          onImportHistoricalCandles={handleImportHistoricalCandles}
          earliestDateLoaded={feedInfo.earliestDate}
          loadedCount={candles.length}
          onClose={() => setShowDataFeedModal(false)}
        />
      )}
    </div>
  );
}
