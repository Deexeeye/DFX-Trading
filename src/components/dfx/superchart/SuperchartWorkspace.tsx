import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IChartApi } from "lightweight-charts";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { useUser } from "@/lib/data";
import { loadCachedCandles, saveCandlesToYearlyCache } from "@/lib/market-data/cache";
import {
  fetchBiQuoteSymbolQuote,
  fetchHistoricalCandles,
  fetchMarketNews,
  fetchOandaAccountInfo,
  fetchOandaInstrumentsList,
  fetchOandaSymbolPricing,
  fetchWatchlistQuotes,
  type MarketNewsArticle,
} from "@/lib/market-data/server";
import {
  getSessionAlignmentForSymbol,
  loadCustomTimeframes,
  saveCustomTimeframes,
} from "@/lib/superchart/timeframes";
import type { CandleBar, ProviderConfig, ReplaySpeed, Timeframe, VirtualTrade, WatchlistQuote } from "@/components/dfx/backtest-live/types";
import {
  calculatePositionSizing,
  evaluateVirtualTradesAtCandle,
  loadProviderConfig,
  loadVirtualAccountBalance,
  loadVirtualTrades,
  saveProviderConfig,
  saveVirtualAccountBalance,
  saveVirtualTrades,
} from "@/components/dfx/backtest-live/storage";
import {
  deleteLayoutById,
  deleteSingleDrawingDb,
  loadAlerts,
  loadChartPrefs,
  loadChartTemplates,
  loadDrawingTemplates,
  loadIndicatorTemplates,
  loadLayouts,
  loadRecentSymbols,
  loadSuperchartDrawings,
  loadWatchlistGroups,
  persistSuperchartDrawings,
  recordRecentSymbol,
  saveAlerts,
  saveChartPrefs,
  saveChartTemplates,
  saveDrawingTemplates,
  saveIndicatorTemplates,
  saveLayout,
  saveWatchlistGroups,
  upsertAlertDb,
  upsertSingleDrawing,
} from "@/lib/superchart/db";
import { INDICATOR_PRESETS, arrayRSI } from "@/lib/superchart/indicators-engine";
import {
  connectMarketStream,
  mergeLiveTickIntoCandles,
  type LiveQuoteTick,
  type StreamConnectionStatus,
} from "@/lib/superchart/streaming";
import { SuperchartBottomPanel } from "./SuperchartBottomPanel";
import { SuperchartCoreCanvas, type SuperchartCrosshairReadout } from "./SuperchartCoreCanvas";
import { SuperchartLeftToolbar } from "./SuperchartLeftToolbar";
import {
  AlertCreateModal,
  ChartSettingsModal,
  DataSettingsModal,
  GoToDateModal,
  IndicatorsModal,
  QuickSearchModal,
  SymbolSearchModal,
  type OandaClientStatusInfo,
} from "./SuperchartModals";
import { SuperchartRightSidebar } from "./SuperchartRightSidebar";
import { SuperchartTopBar } from "./SuperchartTopBar";
import {
  DEFAULT_SUPERCHART_PREFS,
  getSuperchartSymbolInfo,
  normalizeCanonicalSymbol,
  tfSeconds,
  type DiscoveredOandaInstrument,
  type DrawingTemplate,
  type IndicatorTemplate,
  type SuperchartAlert,
  type SuperchartBottomTab,
  type SuperchartChartType,
  type SuperchartDrawing,
  type SuperchartDrawingTool,
  type SuperchartIndicatorInstance,
  type SuperchartPreferences,
  type SuperchartSettingsTemplate,
  type SuperchartRightTab,
  type SuperchartTimeframe,
  type SuperchartWorkspaceLayout,
  type SuperchartWatchlistGroup,
} from "./types";
import "./superchart.css";

const COMPARE_COLORS = ["#FF9800", "#9C27B0", "#00BCD4", "#E91E63"];

function mergeCandlesChrono(a: CandleBar[], b: CandleBar[]): CandleBar[] {
  const m = new Map<number, CandleBar>();
  for (const x of a) m.set(x.time, x);
  for (const x of b) m.set(x.time, x);
  return Array.from(m.values()).sort((p, q) => p.time - q.time);
}

export function SuperchartWorkspace() {
  const { data: me } = useUser();
  const userId = me?.user?.id;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const chartApiRef = useRef<IChartApi | null>(null);

  // Layouts & Active Core Chart State
  const [layouts, setLayouts] = useState<SuperchartWorkspaceLayout[]>([]);
  const [activeLayoutId, setActiveLayoutId] = useState("default-layout");
  const [symbol, setSymbol] = useState("BTCUSD");
  const [timeframe, setTimeframe] = useState<SuperchartTimeframe>("15m");
  const [customTimeframes, setCustomTimeframes] = useState<string[]>(() => loadCustomTimeframes(userId));
  const [chartType, setChartType] = useState<SuperchartChartType>("candlestick");
  const [indicators, setIndicators] = useState<SuperchartIndicatorInstance[]>([]);
  const [prefs, setPrefs] = useState<SuperchartPreferences>(() => loadChartPrefs(userId));
  const [chartTemplates, setChartTemplates] = useState<SuperchartSettingsTemplate[]>(() =>
    loadChartTemplates(userId),
  );
  const [compareSymbols, setCompareSymbols] = useState<string[]>([]);
  const [compareData, setCompareData] = useState<{ symbol: string; color: string; candles: CandleBar[] }[]>([]);

  // Market Data State + OANDA Discovery
  const [oandaStatus, setOandaStatus] = useState<OandaClientStatusInfo | null>(null);
  const [discoveredOanda, setDiscoveredOanda] = useState<DiscoveredOandaInstrument[]>([]);
  const [liveTick, setLiveTick] = useState<LiveQuoteTick | null>(null);
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(() => loadProviderConfig(userId));
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [cachedBySymbol, setCachedBySymbol] = useState<Record<string, CandleBar[]>>({});
  const [loadingCandles, setLoadingCandles] = useState(false);
  const [providerUsed, setProviderUsed] = useState("Loading...");
  const [earliestDate, setEarliestDate] = useState<string | null>(null);
  const [feedMessage, setFeedMessage] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamConnectionStatus>("disconnected");

  // Drawings & Undo/Redo Stack
  const [drawings, setDrawings] = useState<SuperchartDrawing[]>([]);
  const [undoStack, setUndoStack] = useState<SuperchartDrawing[][]>([]);
  const [redoStack, setRedoStack] = useState<SuperchartDrawing[][]>([]);
  const [activeTool, setActiveTool] = useState<SuperchartDrawingTool>("crosshair");
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [magnetMode, setMagnetMode] = useState(false);
  const [stayInMode, setStayInMode] = useState(false);
  const [lockAll, setLockAll] = useState(false);
  const [hideAll, setHideAll] = useState(false);

  // Templates & Recent
  const [indTemplates, setIndTemplates] = useState<IndicatorTemplate[]>([]);
  const [drawTemplates, setDrawTemplates] = useState<DrawingTemplate[]>([]);
  const [recentSymbols, setRecentSymbols] = useState<string[]>(["BTCUSD", "XAUUSD", "EURUSD", "NAS100"]);

  // Watchlist, Quotes, Alerts, News, Paper Trading
  const [watchlistGroups, setWatchlistGroups] = useState<SuperchartWatchlistGroup[]>([]);
  const [activeWatchlistId, setActiveWatchlistId] = useState("main-wl");
  const [quotes, setQuotes] = useState<Record<string, WatchlistQuote>>({});
  const [alerts, setAlerts] = useState<SuperchartAlert[]>([]);
  const [newsArticles, setNewsArticles] = useState<MarketNewsArticle[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsMessage, setNewsMessage] = useState<string | null>(null);
  const [accountBalance, setAccountBalance] = useState<number>(() => loadVirtualAccountBalance(userId));
  const [virtualTrades, setVirtualTrades] = useState<VirtualTrade[]>(() => loadVirtualTrades(userId));

  // Replay State
  const [replayActive, setReplayActive] = useState(false);
  const [replaySelecting, setReplaySelecting] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<ReplaySpeed>(2);
  const [replayIndex, setReplayIndex] = useState(0);

  // Formula Study & View Triggers
  const [customStudyExpr, setCustomStudyExpr] = useState<string | null>(null);
  const [scrollToTimeSec, setScrollToTimeSec] = useState<number | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [resetViewTrigger, setResetViewTrigger] = useState(0);
  const [crosshairReadout, setCrosshairReadout] = useState<SuperchartCrosshairReadout>({
    time: null,
    candle: null,
    indicatorValues: [],
  });

  // UI Panels & Modals
  const [rightTab, setRightTab] = useState<SuperchartRightTab | null>("watchlist");
  const [bottomTab, setBottomTab] = useState<SuperchartBottomTab | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [modal, setModal] = useState<
    | null
    | "symbol"
    | "compare"
    | "quickSearch"
    | "indicators"
    | "settings"
    | "goToDate"
    | "dataSettings"
    | "alert"
  >(null);
  const [alertSeedPrice, setAlertSeedPrice] = useState<number | null>(null);

  const symInfo = useMemo(() => {
    const base = getSuperchartSymbolInfo(symbol);
    const oandaMatch = discoveredOanda.find((d) => d.symbol === base.symbol);
    if (!oandaMatch) return base;
    return {
      ...base,
      description: oandaMatch.displayName || base.description,
      exchange: "OANDA V20",
      decimals: oandaMatch.decimals,
      pipSize: oandaMatch.pipSize,
    };
  }, [symbol, discoveredOanda]);

  // Discover OANDA backend health & account instruments dynamically
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [statusRes, instRes] = await Promise.all([
          fetchOandaAccountInfo(),
          fetchOandaInstrumentsList(),
        ]);
        if (!alive) return;
        setOandaStatus(statusRes);
        if (instRes.ok && instRes.instruments.length > 0) {
          setDiscoveredOanda(instRes.instruments);
        }
      } catch {
        // leave default status if offline
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Initial Load from Supabase / localStorage
  useEffect(() => {
    let alive = true;
    (async () => {
      const [ls, dr, wl, al] = await Promise.all([
        loadLayouts(userId),
        loadSuperchartDrawings(userId),
        loadWatchlistGroups(userId),
        loadAlerts(userId),
      ]);
      if (!alive) return;
      setLayouts(ls);
      const first = ls[0];
      if (first) {
        setActiveLayoutId(first.id);
        setSymbol(first.symbol);
        setTimeframe(first.timeframe);
        setChartType(first.chartType);
        setIndicators(first.indicators);
        setCompareSymbols(first.compareSymbols ?? []);
        if (typeof first.replayIndex === "number" && first.replayIndex > 0) {
          setReplayIndex(first.replayIndex);
        }
      }
      setPrefs(loadChartPrefs(userId));
      setChartTemplates(loadChartTemplates(userId));
      setDrawings(dr);
      setWatchlistGroups(wl);
      if (wl[0]) setActiveWatchlistId(wl[0].id);
      setAlerts(al);
      setIndTemplates(loadIndicatorTemplates(userId));
      setDrawTemplates(loadDrawingTemplates(userId));
      setRecentSymbols(loadRecentSymbols(userId));
      setProviderConfig(loadProviderConfig(userId));
      setAccountBalance(loadVirtualAccountBalance(userId));
      setVirtualTrades(loadVirtualTrades(userId));
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  // Load Historical Candles for Active Symbol + Timeframe
  const loadSeries = useCallback(
    async (targetSym: string, targetTf: SuperchartTimeframe, opts?: { startDate?: string; endDate?: string; appendMerge?: boolean }) => {
      setLoadingCandles(true);
      setFeedMessage(null);
      try {
        const cached = !opts?.startDate && !opts?.endDate
          ? await loadCachedCandles(targetSym, targetTf as unknown as Timeframe)
          : { candles: [] as CandleBar[], source: null };

        if (cached.candles.length > 0 && !opts?.appendMerge) {
          setCandles(cached.candles);
          setCachedBySymbol((prev) => ({ ...prev, [targetSym]: cached.candles }));
        }

        const res = await fetchHistoricalCandles({
          data: {
            symbol: targetSym,
            timeframe: targetTf,
            limit: 600,
            provider: providerConfig.preferredProvider,
            ...(opts?.startDate ? { startDate: opts.startDate } : {}),
            ...(opts?.endDate ? { endDate: opts.endDate } : {}),
            apiKeys: {
              twelveDataKey: providerConfig.twelveDataKey,
              polygonKey: providerConfig.polygonKey,
              alphaVantageKey: providerConfig.alphaVantageKey,
              eodhdKey: providerConfig.eodhdKey,
            },
          },
        });

        setProviderUsed(res.providerUsed);
        setEarliestDate(res.earliestAvailableDate);

        if (!res.ok || res.candles.length === 0) {
          if (cached.candles.length === 0) {
            setCandles([]);
            setFeedMessage(res.message || `No historical feed available for ${targetSym}.`);
          }
          return [] as CandleBar[];
        }

        await saveCandlesToYearlyCache(targetSym, targetTf as unknown as Timeframe, res.candles, res.providerUsed);

        let nextMerged: CandleBar[] = res.candles;
        setCandles((prev) => {
          // Never mix bars from different providers; on fresh load, replace with authoritative provider series
          nextMerged = opts?.appendMerge ? mergeCandlesChrono(prev, res.candles) : res.candles;
          return nextMerged;
        });
        setCachedBySymbol((prev) => ({ ...prev, [targetSym]: nextMerged }));
        return res.candles;
      } catch (err) {
        setFeedMessage(err instanceof Error ? err.message : "Failed to load market candles.");
        return [] as CandleBar[];
      } finally {
        setLoadingCandles(false);
      }
    },
    [providerConfig],
  );

  useEffect(() => {
    setReplayActive(false);
    setReplayPlaying(false);
    setReplaySelecting(false);
    loadSeries(symbol, timeframe);
  }, [symbol, timeframe, loadSeries]);

  // Load Compare Overlay Series
  useEffect(() => {
    if (compareSymbols.length === 0) {
      setCompareData([]);
      return;
    }
    let alive = true;
    Promise.all(
      compareSymbols.map(async (cs, idx) => {
        const res = await fetchHistoricalCandles({
          data: {
            symbol: cs,
            timeframe,
            limit: 400,
            provider: providerConfig.preferredProvider,
            apiKeys: {
              twelveDataKey: providerConfig.twelveDataKey,
              polygonKey: providerConfig.polygonKey,
              alphaVantageKey: providerConfig.alphaVantageKey,
              eodhdKey: providerConfig.eodhdKey,
            },
          },
        });
        return {
          symbol: cs,
          color: COMPARE_COLORS[idx % COMPARE_COLORS.length]!,
          candles: res.ok ? res.candles : [],
        };
      }),
    ).then((arr) => {
      if (alive) setCompareData(arr.filter((x) => x.candles.length > 0));
    });
    return () => {
      alive = false;
    };
  }, [compareSymbols, timeframe, providerConfig]);

  // Refresh Watchlist Quotes
  const refreshQuotes = useCallback(async () => {
    const activeGroup = watchlistGroups.find((g) => g.id === activeWatchlistId) ?? watchlistGroups[0];
    const syms = activeGroup?.symbols ?? [symbol];
    try {
      const list = await fetchWatchlistQuotes({
        data: {
          symbols: syms,
          apiKeys: {
            twelveDataKey: providerConfig.twelveDataKey,
            polygonKey: providerConfig.polygonKey,
            eodhdKey: providerConfig.eodhdKey,
          },
        },
      });
      setQuotes((prev) => {
        const next = { ...prev };
        for (const q of list) next[q.symbol] = q;
        return next;
      });
    } catch {
      // ignore network timeout silently
    }
  }, [watchlistGroups, activeWatchlistId, symbol, providerConfig]);

  useEffect(() => {
    if (watchlistGroups.length > 0) {
      refreshQuotes();
    }
  }, [watchlistGroups, activeWatchlistId, refreshQuotes]);

  // Visible Slice (Strictly Replay-Isolated!)
  const visibleCandles = useMemo(() => {
    if (!replayActive) return candles;
    const safeIdx = Math.max(0, Math.min(candles.length - 1, replayIndex));
    return candles.slice(0, safeIdx + 1);
  }, [candles, replayActive, replayIndex]);

  // Alert Evaluation Helper
  const evaluateAlertsOnBar = useCallback(
    (prevClose: number | null, bar: CandleBar, allBarsUpToBar: CandleBar[]) => {
      if (alerts.length === 0) return;
      const nowIso = new Date().toISOString();
      let changed = false;

      let latestRsi: number | null = null;
      const needsRsi = alerts.some(
        (a) => a.status === "active" && a.symbol === symbol && (a.condition === "rsi_overbought" || a.condition === "rsi_oversold"),
      );
      if (needsRsi && allBarsUpToBar.length >= 16) {
        const rsiArr = arrayRSI(
          allBarsUpToBar.slice(-50).map((b) => b.close),
          14,
        );
        latestRsi = rsiArr[rsiArr.length - 1] ?? null;
      }

      const nextAlerts = alerts.map((a): SuperchartAlert => {
        if (a.status !== "active" || a.symbol !== symbol) return a;
        if (a.expiresAt && new Date(a.expiresAt).getTime() <= Date.now()) {
          changed = true;
          return { ...a, status: "expired" };
        }

        let fired = false;
        if (a.condition === "above" && bar.high >= a.targetValue) fired = true;
        else if (a.condition === "below" && bar.low <= a.targetValue) fired = true;
        else if (a.condition === "cross_above" && prevClose !== null && prevClose < a.targetValue && bar.high >= a.targetValue) {
          fired = true;
        } else if (a.condition === "cross_below" && prevClose !== null && prevClose > a.targetValue && bar.low <= a.targetValue) {
          fired = true;
        } else if (a.condition === "rsi_overbought" && latestRsi !== null && latestRsi >= a.targetValue) {
          fired = true;
        } else if (a.condition === "rsi_oversold" && latestRsi !== null && latestRsi <= a.targetValue) {
          fired = true;
        }

        if (!fired) return a;
        changed = true;
        const msg = `Alert triggered: ${symbol} ${a.condition.replace(/_/g, " ")} ${a.targetValue} @ ${bar.close.toFixed(symInfo.decimals)}`;
        toast.success(msg);
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("DFX Supercharts Alert", { body: msg });
        }
        const triggered: SuperchartAlert = {
          ...a,
          status: "triggered",
          triggeredAt: nowIso,
          triggerPrice: bar.close,
        };
        upsertAlertDb(triggered, userId);
        return triggered;
      });

      if (changed) {
        setAlerts(nextAlerts);
        saveAlerts(nextAlerts, userId);
      }
    },
    [alerts, symbol, symInfo.decimals, userId],
  );

  useEffect(() => {
    setCustomTimeframes(loadCustomTimeframes(userId));
  }, [userId]);

  const handleAddCustomTimeframe = useCallback(
    (tf: string) => {
      setCustomTimeframes((prev) => {
        if (prev.includes(tf)) return prev;
        const next = [...prev, tf];
        saveCustomTimeframes(next, userId);
        return next;
      });
    },
    [userId],
  );

  const handleRemoveCustomTimeframe = useCallback(
    (tf: string) => {
      setCustomTimeframes((prev) => {
        const next = prev.filter((x) => x !== tf);
        saveCustomTimeframes(next, userId);
        return next;
      });
    },
    [userId],
  );

  // Fetch initial Bid/Ask/Spread snapshot for active symbol immediately (BiQuote for DXY, OANDA for FX/Metals)
  useEffect(() => {
    if (replayActive || replaySelecting) return;
    const canonical = normalizeCanonicalSymbol(symbol);
    const info = getSuperchartSymbolInfo(symbol);
    const isDxy = canonical === "DXY" || canonical === "TVCDXY" || providerConfig.preferredProvider === "biquote";
    let alive = true;

    if (isDxy && info.providers.biquote) {
      fetchBiQuoteSymbolQuote({ data: { symbols: [info.providers.biquote] } })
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
          setQuotes((prev) => ({
            ...prev,
            [canonical]: {
              symbol: canonical,
              last: mid,
              bid,
              ask,
              spread,
              spreadPips: q.spreadPips,
              tradeable: q.marketState === "open" && !q.stale,
              marketState: q.marketState,
              stale: q.stale,
              quoteAgeSeconds: q.quoteAgeSeconds,
              change: null,
              changePct: q.marketState === "open" && !q.stale ? (q.dayDiffPercent ?? null) : null,
              source: q.stale ? "BiQuote Stale" : q.marketState === "open" ? "BiQuote Live" : "BiQuote Closed",
              ...(q.lastQuoteAt ? { updatedAt: q.lastQuoteAt } : {}),
            },
          }));
        })
        .catch(() => {
          // ignore pricing snapshot failure
        });
      return () => {
        alive = false;
      };
    }

    if (canonical === "DXY" || canonical === "TVCDXY") return;
    if (info.providers.binance && providerConfig.preferredProvider !== "oanda") return;
    if (!info.providers.oanda && !discoveredOanda.some((d) => d.symbol === canonical)) return;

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
          setQuotes((prev) => ({
            ...prev,
            [q.symbol]: {
              symbol: q.symbol,
              last: q.mid,
              bid: q.bid,
              ask: q.ask,
              spread: q.spread,
              spreadPips: q.spreadPips,
              tradeable: q.tradeable,
              change: null,
              changePct: null,
              source: `OANDA ${q.tradeable ? "Live" : "Closed"}`,
              ...(q.time ? { updatedAt: q.time } : {}),
            },
          }));
        }
      })
      .catch(() => {
        // ignore pricing snapshot failure
      });
    return () => {
      alive = false;
    };
  }, [symbol, replayActive, replaySelecting, providerConfig.preferredProvider]);

  // Live WebSocket / SignalR / SSE Streaming (Automatically disconnected during Bar Replay!)
  useEffect(() => {
    if (replayActive || replaySelecting) {
      setStreamStatus("disconnected");
      setStreamError(null);
      return;
    }

    setLiveTick(null);
    setStreamError(null);

    const info = getSuperchartSymbolInfo(symbol);
    const canonical = normalizeCanonicalSymbol(symbol);
    const isDxy = canonical === "DXY" || canonical === "TVCDXY";
    const usesBinance = providerConfig.preferredProvider !== "oanda" && Boolean(info.providers.binance);
    const hasOandaMapping = Boolean(info.providers.oanda) || discoveredOanda.some((d) => d.symbol === canonical);

    if (!isDxy && !usesBinance && !hasOandaMapping && providerConfig.preferredProvider === "auto") {
      setStreamStatus("disconnected");
      return;
    }

    const stop = connectMarketStream(symbol, timeframe, {
      preferredProvider: providerConfig.preferredProvider,
      onStatusChange: (nextStatus) => {
        setStreamStatus(nextStatus);
        if (nextStatus === "connected") {
          setStreamError(null);
        }
      },
      onErrorMessage: (msg) => {
        setStreamError(msg);
      },
      onTickUpdate: (tick) => {
        setLiveTick(tick);
        setStreamError(null);
        const alignment = getSessionAlignmentForSymbol(canonical, providerConfig.preferredProvider);
        setCandles((prev) => {
          const prevClose = prev[prev.length - 1]?.close ?? null;
          const next = mergeLiveTickIntoCandles(prev, tick, timeframe, alignment);
          const updatedLast = next[next.length - 1];
          if (updatedLast) evaluateAlertsOnBar(prevClose, updatedLast, next);
          return next;
        });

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
          if (bar.time === last.time) {
            evaluateAlertsOnBar(last.close, bar, prev);
            const next = prev.slice(0, -1).concat(bar);
            return next;
          }
          if (bar.time > last.time) {
            evaluateAlertsOnBar(last.close, bar, [...prev, bar]);
            return [...prev, bar];
          }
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
    return stop;
  }, [
    symbol,
    timeframe,
    replayActive,
    replaySelecting,
    providerConfig.preferredProvider,
    providerConfig.twelveDataKey,
    providerConfig.polygonKey,
    providerConfig.eodhdKey,
    discoveredOanda,
    evaluateAlertsOnBar,
  ]);

  // Replay Auto-Playback Interval + Paper Trade Execution
  useEffect(() => {
    if (!replayActive || !replayPlaying || candles.length === 0) return;
    const ms = Math.max(45, Math.round(900 / replaySpeed));
    const t = setInterval(() => {
      setReplayIndex((curr) => {
        if (curr >= candles.length - 1) {
          setReplayPlaying(false);
          return curr;
        }
        const nextIdx = curr + 1;
        const bar = candles[nextIdx]!;
        const prevBar = candles[curr] ?? null;

        evaluateAlertsOnBar(prevBar?.close ?? null, bar, candles.slice(0, nextIdx + 1));

        setVirtualTrades((prevTrades) => {
          const { updated, triggeredEvents } = evaluateVirtualTradesAtCandle(prevTrades, bar, symbol);
          if (triggeredEvents.length > 0) {
            for (const ev of triggeredEvents) toast.info(ev);
          }
          saveVirtualTrades(updated, userId);
          return updated;
        });

        return nextIdx;
      });
    }, ms);
    return () => clearInterval(t);
  }, [replayActive, replayPlaying, replaySpeed, candles, symbol, userId, evaluateAlertsOnBar]);

  // Drawing Mutation Helpers with Undo/Redo History
  const pushUndoSnapshot = useCallback((snapshot: SuperchartDrawing[]) => {
    setUndoStack((prev) => [...prev.slice(-29), snapshot]);
    setRedoStack([]);
  }, []);

  const handleAddDrawing = useCallback(
    (d: SuperchartDrawing) => {
      pushUndoSnapshot(drawings);
      const next = [...drawings, d];
      setDrawings(next);
      persistSuperchartDrawings(next, userId);
      upsertSingleDrawing(d, userId);
    },
    [drawings, pushUndoSnapshot, userId],
  );

  const handleUpdateDrawing = useCallback(
    (d: SuperchartDrawing) => {
      pushUndoSnapshot(drawings);
      const next = drawings.map((x) => (x.id === d.id ? d : x));
      setDrawings(next);
      persistSuperchartDrawings(next, userId);
      upsertSingleDrawing(d, userId);
    },
    [drawings, pushUndoSnapshot, userId],
  );

  const handleDeleteDrawing = useCallback(
    (id: string) => {
      pushUndoSnapshot(drawings);
      const next = drawings.filter((x) => x.id !== id);
      setDrawings(next);
      persistSuperchartDrawings(next, userId);
      deleteSingleDrawingDb(id, userId);
      if (selectedDrawingId === id) setSelectedDrawingId(null);
    },
    [drawings, pushUndoSnapshot, selectedDrawingId, userId],
  );

  const handleDuplicateDrawing = useCallback(
    (d: SuperchartDrawing) => {
      const stepT = tfSeconds(timeframe) * 4;
      const copy: SuperchartDrawing = {
        ...d,
        id: crypto.randomUUID ? crypto.randomUUID() : `dr-${Date.now()}`,
        anchors: d.anchors.map((a) => ({ time: a.time + stepT, price: a.price })),
        createdAt: new Date().toISOString(),
      };
      handleAddDrawing(copy);
      setSelectedDrawingId(copy.id);
    },
    [timeframe, handleAddDrawing],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1]!;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, drawings]);
    setDrawings(prev);
    persistSuperchartDrawings(prev, userId);
  }, [undoStack, drawings, userId]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nxt = redoStack[redoStack.length - 1]!;
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, drawings]);
    setDrawings(nxt);
    persistSuperchartDrawings(nxt, userId);
  }, [redoStack, drawings, userId]);

  const handleQuickOrder = useCallback(
    (direction: "BUY" | "SELL", orderType: "MARKET" | "LIMIT", price: number, labelNote?: string) => {
      const slDist = Math.max(symInfo.pipSize * 15, price * 0.005);
      const stopLoss = direction === "BUY" ? price - slDist : price + slDist;
      const takeProfit = direction === "BUY" ? price + slDist * 2 : price - slDist * 2;
      const sizing = calculatePositionSizing({
        symbol,
        accountBalance,
        riskPct: 1,
        entryPrice: price,
        stopLoss,
        takeProfit,
      });
      const trade: VirtualTrade = {
        id: `sc-vt-${Date.now()}`,
        symbol,
        timeframe: timeframe as unknown as Timeframe,
        direction,
        orderType,
        status: orderType === "MARKET" ? "OPEN" : "PENDING",
        entryPrice: price,
        stopLoss,
        takeProfit,
        lotSize: sizing.lotSize,
        riskPct: 1,
        accountBalanceAtEntry: accountBalance,
        riskAmount: sizing.riskAmount,
        pnl: 0,
        rrRatio: sizing.rrRatio,
        openTime: visibleCandles[visibleCandles.length - 1]?.time ?? Math.floor(Date.now() / 1000),
      };
      const next = [trade, ...virtualTrades];
      setVirtualTrades(next);
      saveVirtualTrades(next, userId);
      setBottomTab("tradingPanel");
      toast.success(
        `${labelNote ? `${labelNote}: ` : ""}${direction} ${sizing.lotSize} ${symbol} @ ${price.toFixed(symInfo.decimals)}`,
      );
    },
    [accountBalance, symbol, symInfo.decimals, symInfo.pipSize, timeframe, userId, virtualTrades, visibleCandles],
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal("quickSearch");
        return;
      }
      if (typing) return;

      const curPrice =
        crosshairReadout.candle?.close ??
        visibleCandles[visibleCandles.length - 1]?.close ??
        0;

      if (e.altKey && !e.shiftKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        setResetViewTrigger((x) => x + 1);
      } else if (e.altKey && !e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setAlertSeedPrice(curPrice > 0 ? curPrice : null);
        setModal("alert");
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (curPrice > 0) handleQuickOrder("SELL", "LIMIT", curPrice, "Limit SELL");
      } else if (!e.altKey && !e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        setRightTab("trading");
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedDrawingId) {
        e.preventDefault();
        handleDeleteDrawing(selectedDrawingId);
      } else if (e.key === "Escape") {
        if (modal) setModal(null);
        else if (replaySelecting) setReplaySelecting(false);
        else setActiveTool("crosshair");
      } else if (e.key === " " && replayActive) {
        e.preventDefault();
        setReplayPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleQuickOrder,
    selectedDrawingId,
    handleDeleteDrawing,
    modal,
    replaySelecting,
    replayActive,
    crosshairReadout.candle,
    visibleCandles,
  ]);

  // News Loader when switching to News tab or Symbol
  const refreshNews = useCallback(async () => {
    setNewsLoading(true);
    setNewsMessage(null);
    try {
      const res = await fetchMarketNews({
        data: {
          symbol,
          apiKeys: {
            polygonKey: providerConfig.polygonKey,
            alphaVantageKey: providerConfig.alphaVantageKey,
          },
        },
      });
      setNewsArticles(res.articles);
      if (!res.ok) setNewsMessage(res.message ?? "No market news returned.");
    } catch {
      setNewsMessage("Failed to fetch market headlines.");
    } finally {
      setNewsLoading(false);
    }
  }, [symbol, providerConfig]);

  useEffect(() => {
    if (rightTab === "news") refreshNews();
  }, [rightTab, refreshNews]);

  // Actions: Switch Symbol / Layouts / Exports / Replay / Historical Jumps
  const handleSelectSymbol = (newSym: string) => {
    const clean = normalizeCanonicalSymbol(newSym) || newSym;
    setSymbol(clean);
    setRecentSymbols(recordRecentSymbol(clean, userId));
  };

  const currentLayoutSnapshot = useMemo<SuperchartWorkspaceLayout>(
    () => ({
      id: activeLayoutId,
      name: layouts.find((l) => l.id === activeLayoutId)?.name || "Superchart 1",
      symbol,
      timeframe,
      chartType,
      indicators,
      prefs,
      compareSymbols,
      ...(replayActive ? { replayIndex } : {}),
      replayDate:
        replayActive && candles[replayIndex]
          ? new Date(candles[replayIndex]!.time * 1000).toISOString()
          : null,
      updatedAt: new Date().toISOString(),
    }),
    [activeLayoutId, layouts, symbol, timeframe, chartType, indicators, prefs, compareSymbols, replayActive, replayIndex, candles],
  );

  const handleSaveCurrentLayout = async () => {
    const nextLayouts = layouts.some((l) => l.id === currentLayoutSnapshot.id)
      ? layouts.map((l) => (l.id === currentLayoutSnapshot.id ? currentLayoutSnapshot : l))
      : [currentLayoutSnapshot, ...layouts];
    setLayouts(nextLayouts);
    await saveLayout(currentLayoutSnapshot, userId);
    toast.success(`Saved layout "${currentLayoutSnapshot.name}"`);
  };

  const handleLoadEarlierHistory = async (silent = false) => {
    if (candles.length === 0) {
      await loadSeries(symbol, timeframe);
      return;
    }
    const earliestBar = candles[0]!;
    const endIso = new Date((earliestBar.time - 1) * 1000).toISOString();
    const prevLen = candles.length;
    const fetched = await loadSeries(symbol, timeframe, { endDate: endIso, appendMerge: true });
    if (fetched.length > 0 && replayActive) {
      setReplayIndex((idx) => idx + (fetched.length > 0 ? Math.max(0, candles.length - prevLen + fetched.length) : 0));
    }
    if (!silent) {
      toast.success(
        fetched.length > 0
          ? `Loaded ${fetched.length} earlier bars.`
          : "Reached earliest verified exchange history.",
      );
    }
  };

  const handleGoToDate = async (isoDate: string) => {
    const sec = Math.floor(new Date(isoDate).getTime() / 1000);
    if (!Number.isFinite(sec) || sec <= 0) return;
    const step = tfSeconds(timeframe);
    const startIso = new Date((sec - step * 150) * 1000).toISOString();
    const endIso = new Date((sec + step * 350) * 1000).toISOString();
    await loadSeries(symbol, timeframe, { startDate: startIso, endDate: endIso, appendMerge: true });
    setScrollToTimeSec(sec);
  };

  const handleJumpReplayDate = async (isoDate: string) => {
    const sec = Math.floor(new Date(isoDate).getTime() / 1000);
    if (!Number.isFinite(sec) || sec <= 0) return;
    const step = tfSeconds(timeframe);
    const first = candles[0];
    if (!first || sec < first.time) {
      const startIso = new Date((sec - step * 100) * 1000).toISOString();
      const endIso = new Date((sec + step * 400) * 1000).toISOString();
      await loadSeries(symbol, timeframe, { startDate: startIso, endDate: endIso, appendMerge: true });
    }
    setCandles((curr) => {
      let bestIdx = curr.findIndex((b) => b.time >= sec);
      if (bestIdx < 0) bestIdx = Math.max(0, curr.length - 1);
      setReplayIndex(Math.max(1, bestIdx));
      setReplayActive(true);
      setReplayPlaying(false);
      setReplaySelecting(false);
      return curr;
    });
  };

  const handleSelectRangePreset = async (preset: "1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "All") => {
    const nowSec = Math.floor(Date.now() / 1000);
    let targetTf: SuperchartTimeframe = timeframe;
    let startSec = nowSec - 86400;

    if (preset === "1D") {
      targetTf = "5m";
      startSec = nowSec - 86400;
    } else if (preset === "5D") {
      targetTf = "15m";
      startSec = nowSec - 5 * 86400;
    } else if (preset === "1M") {
      targetTf = "1h";
      startSec = nowSec - 30 * 86400;
    } else if (preset === "3M") {
      targetTf = "4h";
      startSec = nowSec - 90 * 86400;
    } else if (preset === "6M") {
      targetTf = "4h";
      startSec = nowSec - 180 * 86400;
    } else if (preset === "YTD") {
      targetTf = "1D";
      startSec = Math.floor(Date.UTC(new Date().getUTCFullYear(), 0, 1) / 1000);
    } else if (preset === "1Y") {
      targetTf = "1D";
      startSec = nowSec - 365 * 86400;
    } else if (preset === "5Y") {
      targetTf = "1W";
      startSec = nowSec - 5 * 365 * 86400;
    } else if (preset === "All") {
      targetTf = "1M";
      startSec = Math.floor(Date.UTC(2000, 0, 1) / 1000);
    }

    if (targetTf !== timeframe) {
      setTimeframe(targetTf);
    }
    await loadSeries(symbol, targetTf, {
      startDate: new Date(startSec * 1000).toISOString(),
    });
    setFitTrigger((x) => x + 1);
  };

  const handleTakeSnapshot = () => {
    const shotCanvas = chartApiRef.current?.takeScreenshot();
    if (!shotCanvas) {
      toast.error("Chart canvas is not ready for snapshot.");
      return;
    }
    const url = shotCanvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `dfx-superchart-${symbol}-${timeframe}.png`;
    a.click();
    toast.success("Downloaded PNG chart snapshot.");
  };

  const handleExportCsv = () => {
    const rows = ["timestamp_utc,open,high,low,close,volume"];
    for (const c of visibleCandles) {
      rows.push(`${new Date(c.time * 1000).toISOString()},${c.open},${c.high},${c.low},${c.close},${c.volume ?? 0}`);
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `dfx-${symbol}-${timeframe}.csv`;
    a.click();
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(visibleCandles, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `dfx-${symbol}-${timeframe}.json`;
    a.click();
  };

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) ?? null,
    [drawings, selectedDrawingId],
  );

  const lastVisibleBar = visibleCandles[visibleCandles.length - 1] ?? null;
  const activeQuote = quotes[normalizeCanonicalSymbol(symbol)] ?? quotes[symbol];
  const bidAsk = useMemo(() => {
    if (!prefs.showBidAsk || replayActive) return null;
    if (liveTick && liveTick.symbol === normalizeCanonicalSymbol(symbol)) {
      return {
        bid: liveTick.bid,
        ask: liveTick.ask,
        mid: liveTick.mid,
        spread: liveTick.spread,
        spreadPips: liveTick.spreadPips,
        tradeable: liveTick.tradeable,
        ...(liveTick.marketState ? { marketState: liveTick.marketState } : {}),
        ...(liveTick.stale !== undefined ? { stale: liveTick.stale } : {}),
        lastUpdateMs: liveTick.timeMs,
      };
    }
    if (activeQuote?.bid != null && activeQuote?.ask != null) {
      const updatedMs = activeQuote.updatedAt ? Date.parse(activeQuote.updatedAt) : NaN;
      return {
        bid: activeQuote.bid,
        ask: activeQuote.ask,
        mid: activeQuote.last,
        spread: activeQuote.spread ?? Math.max(0, activeQuote.ask - activeQuote.bid),
        spreadPips: activeQuote.spreadPips ?? null,
        tradeable: activeQuote.tradeable ?? true,
        ...(activeQuote.marketState ? { marketState: activeQuote.marketState } : {}),
        ...(activeQuote.stale !== undefined ? { stale: activeQuote.stale } : {}),
        lastUpdateMs: Number.isFinite(updatedMs) ? updatedMs : null,
      };
    }
    return null;
  }, [liveTick, activeQuote, prefs.showBidAsk, replayActive, symbol]);

  const addIndicatorFromPreset = (presetIdx: number) => {
    const p = INDICATOR_PRESETS[presetIdx];
    if (!p) return;
    const inst: SuperchartIndicatorInstance = {
      ...p,
      id: `ind-${p.type}-${Date.now()}`,
      params: { ...p.params },
    };
    setIndicators((prev) => [...prev, inst]);
    toast.success(`Added ${p.name}`);
  };

  return (
    <div
      ref={rootRef}
      className={`tvsc-root ${isFullscreen ? "fullscreen" : ""}`}
      data-sc-theme={prefs.theme}
    >
      {/* TOP TRADINGVIEW SUPERCHARTS TOOLBAR */}
      <SuperchartTopBar
        symbol={symbol}
        onSelectSymbol={handleSelectSymbol}
        onOpenSymbolSearch={() => setModal("symbol")}
        onOpenCompare={() => setModal("compare")}
        onOpenQuickSearch={() => setModal("quickSearch")}
        timeframe={timeframe}
        onSelectTimeframe={setTimeframe}
        chartType={chartType}
        onSelectChartType={setChartType}
        activeIndicatorsCount={indicators.length}
        onOpenIndicators={() => setModal("indicators")}
        onOpenAlertModal={() => {
          setAlertSeedPrice(lastVisibleBar?.close ?? null);
          setModal("alert");
        }}
        replayActive={replayActive}
        onToggleReplay={() => {
          if (replayActive) {
            setReplayActive(false);
            setReplayPlaying(false);
            setReplaySelecting(false);
          } else {
            setReplaySelecting(true);
            setBottomTab("replayConsole");
            toast.info("Click any historical candle on the chart to start Bar Replay.");
          }
        }}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        layouts={layouts}
        activeLayoutId={activeLayoutId}
        onSelectLayout={(id) => {
          const found = layouts.find((l) => l.id === id);
          if (!found) return;
          setActiveLayoutId(found.id);
          setSymbol(found.symbol);
          setTimeframe(found.timeframe);
          setChartType(found.chartType);
          setIndicators(found.indicators);
          setPrefs(found.prefs);
          setCompareSymbols(found.compareSymbols ?? []);
        }}
        onSaveLayout={handleSaveCurrentLayout}
        onRenameLayout={async (name) => {
          const next = layouts.map((l) => (l.id === activeLayoutId ? { ...l, name } : l));
          setLayouts(next);
          const cur = next.find((l) => l.id === activeLayoutId);
          if (cur) await saveLayout(cur, userId);
        }}
        onDuplicateLayout={async () => {
          const copy: SuperchartWorkspaceLayout = {
            ...currentLayoutSnapshot,
            id: `layout-${Date.now()}`,
            name: `${currentLayoutSnapshot.name} Copy`,
            updatedAt: new Date().toISOString(),
          };
          setLayouts((prev) => [copy, ...prev]);
          setActiveLayoutId(copy.id);
          await saveLayout(copy, userId);
        }}
        onDeleteLayout={async (id) => {
          const rest = layouts.filter((l) => l.id !== id);
          setLayouts(rest);
          if (rest[0]) setActiveLayoutId(rest[0].id);
          await deleteLayoutById(id, userId);
        }}
        scTheme={prefs.theme}
        onToggleTheme={() =>
          setPrefs((p) => ({ ...p, theme: p.theme === "dark" ? "light" : "dark" }))
        }
        onOpenSettings={() => setModal("settings")}
        onTakeSnapshot={handleTakeSnapshot}
        onExportCsv={handleExportCsv}
        onExportJson={handleExportJson}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
        onOpenDataSettings={() => setModal("dataSettings")}
        streamStatus={streamStatus}
        streamError={streamError}
        loadingCandles={loadingCandles}
        {...(liveTick ? { tradeable: liveTick.tradeable } : {})}
        {...(liveTick?.stale !== undefined ? { stale: liveTick.stale } : {})}
        {...(liveTick?.marketState ? { marketState: liveTick.marketState } : {})}
        customTimeframes={customTimeframes}
        onAddCustomTimeframe={handleAddCustomTimeframe}
        onRemoveCustomTimeframe={handleRemoveCustomTimeframe}
        providerLabel={
          replayActive
            ? "Replay Mode"
            : streamStatus === "connected"
              ? liveTick?.source === "OANDA SSE"
                ? `${providerUsed} • SSE`
                : liveTick?.source?.startsWith("BiQuote")
                  ? `${providerUsed} • SignalR`
                  : `${providerUsed} • WS`
              : providerUsed
        }
      />

      {/* MIDDLE ROW: LEFT TOOLS + CENTER CHART & BOTTOM DRAWER + RIGHT SIDEBAR */}
      <div className="tvsc-middle">
        <SuperchartLeftToolbar
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          magnetMode={magnetMode}
          onToggleMagnet={() => setMagnetMode((m) => !m)}
          stayInDrawingMode={stayInMode}
          onToggleStayInMode={() => setStayInMode((s) => !s)}
          lockAll={lockAll}
          onToggleLockAll={() => setLockAll((l) => !l)}
          hideAll={hideAll}
          onToggleHideAll={() => setHideAll((h) => !h)}
          onRemoveAllDrawings={() => {
            pushUndoSnapshot(drawings);
            const rest = drawings.filter((d) => d.symbol !== symbol);
            setDrawings(rest);
            persistSuperchartDrawings(rest, userId);
          }}
          onOpenObjectTree={() => setRightTab("objectTree")}
        />

        <div className="tvsc-center-col">
          {/* HONEST MISSING-PROVIDER / STREAM ERROR BANNER */}
          {((feedMessage && candles.length === 0) || (streamError && candles.length > 0)) && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "7px 12px",
                background: streamError && candles.length > 0 ? "rgba(242, 54, 69, 0.14)" : "rgba(41, 98, 255, 0.14)",
                borderBottom: `1px solid ${streamError && candles.length > 0 ? "var(--tv-bear)" : "var(--tv-accent)"}`,
                fontSize: 12,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <AlertCircle size={14} /> {candles.length === 0 ? feedMessage : streamError}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="tvsc-btn-primary"
                  style={{ height: 24, fontSize: 11 }}
                  onClick={() => handleSelectSymbol("BTCUSD")}
                >
                  Load Free BTCUSD Feed
                </button>
                <button
                  type="button"
                  className="tvsc-btn-outline"
                  style={{ height: 24, fontSize: 11 }}
                  onClick={() => setModal("dataSettings")}
                >
                  API Key / Upload CSV
                </button>
              </div>
            </div>
          )}

          {/* MAIN INTERACTIVE CHART CANVAS */}
          <SuperchartCoreCanvas
            symbol={symbol}
            timeframe={timeframe}
            chartType={chartType}
            candles={visibleCandles}
            compareData={compareData}
            indicators={indicators}
            customStudyExpr={customStudyExpr}
            prefs={prefs}
            activeTool={activeTool}
            magnetMode={magnetMode}
            stayInDrawingMode={stayInMode}
            lockAllDrawings={lockAll}
            hideAllDrawings={hideAll}
            onToolComplete={() => setActiveTool("crosshair")}
            drawings={drawings}
            selectedDrawingId={selectedDrawingId}
            onSelectDrawing={setSelectedDrawingId}
            onAddDrawing={handleAddDrawing}
            onUpdateDrawing={handleUpdateDrawing}
            onDeleteDrawing={handleDeleteDrawing}
            onDuplicateDrawing={handleDuplicateDrawing}
            drawingTemplates={drawTemplates}
            onSaveDrawingTemplate={(d) => {
              const tpl: DrawingTemplate = {
                id: `dtpl-${Date.now()}`,
                name: `${d.toolType} Template`,
                toolType: d.toolType,
                style: { ...d.style },
              };
              const next = [...drawTemplates, tpl];
              setDrawTemplates(next);
              saveDrawingTemplates(next, userId);
              toast.success("Saved drawing style template.");
            }}
            replaySelectingCandle={replaySelecting}
            onReplayCandleSelect={(idx) => {
              setReplayIndex(Math.max(1, idx));
              setReplayActive(true);
              setReplaySelecting(false);
              setReplayPlaying(false);
              setBottomTab("replayConsole");
            }}
            virtualTrades={virtualTrades.filter((t) => t.symbol === symbol)}
            scrollToTimeSec={scrollToTimeSec}
            fitTrigger={fitTrigger}
            resetViewTrigger={resetViewTrigger}
            onCrosshairReadout={setCrosshairReadout}
            onAddAlertAtPrice={(price) => {
              setAlertSeedPrice(price);
              setModal("alert");
            }}
            onQuickOrder={handleQuickOrder}
            onOpenOrderModal={() => setRightTab("trading")}
            onToggleLockVerticalCursor={(timeSec) => {
              setPrefs((p) => {
                const next: SuperchartPreferences = {
                  ...p,
                  lockVerticalCursorByTime: !p.lockVerticalCursorByTime,
                  lockedCursorTimeSec: !p.lockVerticalCursorByTime ? timeSec : null,
                };
                saveChartPrefs(next, userId);
                return next;
              });
            }}
            onOpenTableView={() => setBottomTab("dataExport")}
            onOpenObjectTree={() => setRightTab("objectTree")}
            chartTemplates={chartTemplates}
            onSaveChartTemplate={(name) => {
              const tpl: SuperchartSettingsTemplate = {
                id: `ctpl-${Date.now()}`,
                name,
                prefs,
                createdAt: new Date().toISOString(),
              };
              const next = [tpl, ...chartTemplates];
              setChartTemplates(next);
              saveChartTemplates(next, userId);
              toast.success(`Saved chart template "${name}"`);
            }}
            onApplyChartTemplate={(patch) => {
              setPrefs((p) => {
                const next = { ...p, ...patch };
                saveChartPrefs(next, userId);
                return next;
              });
              toast.success("Applied chart template.");
            }}
            onOpenSettings={() => setModal("settings")}
            onOpenGoToDate={() => setModal("goToDate")}
            onNeedEarlierHistory={() => {
              if (!loadingCandles && !replayActive && candles.length > 0) {
                void handleLoadEarlierHistory(true);
              }
            }}
            activeQuoteChangePct={activeQuote?.changePct ?? null}
            lastBidAsk={bidAsk}
            isLiveStreaming={!replayActive && streamStatus === "connected"}
            loadingCandles={loadingCandles}
            chartRefOut={chartApiRef}
          />

          {/* RANGE STRIP & BOTTOM DRAWER */}
          <SuperchartBottomPanel
            activeTab={bottomTab}
            onSelectTab={setBottomTab}
            symbol={symbol}
            timeframe={timeframe}
            allCandles={candles}
            visibleCandles={visibleCandles}
            providerLabel={providerUsed}
            earliestAvailableDate={earliestDate}
            loadingHistory={loadingCandles}
            onLoadEarlierHistory={() => {
              void handleLoadEarlierHistory(false);
            }}
            onSelectRangePreset={handleSelectRangePreset}
            onOpenGoToDate={() => setModal("goToDate")}
            prefs={prefs}
            onUpdatePrefs={(patch) => {
              setPrefs((p) => {
                const next = { ...p, ...patch };
                saveChartPrefs(next, userId);
                return next;
              });
            }}
            onScrollToTime={(sec) => setScrollToTimeSec(sec)}
            replayActive={replayActive}
            replaySelecting={replaySelecting}
            replayPlaying={replayPlaying}
            replaySpeed={replaySpeed}
            replayIndex={replayIndex}
            onToggleReplay={() => {
              if (replayActive) {
                setReplayActive(false);
                setReplayPlaying(false);
                setReplaySelecting(false);
              } else {
                setReplayActive(true);
                setReplayIndex(Math.max(1, Math.floor(candles.length * 0.7)));
              }
            }}
            onToggleReplaySelecting={() => setReplaySelecting((s) => !s)}
            onToggleReplayPlay={() => setReplayPlaying((p) => !p)}
            onStepReplay={(delta) =>
              setReplayIndex((idx) => Math.max(1, Math.min(candles.length - 1, idx + delta)))
            }
            onScrubReplay={(idx) => setReplayIndex(idx)}
            onChangeReplaySpeed={setReplaySpeed}
            onJumpReplayDate={handleJumpReplayDate}
            onSaveReplayState={handleSaveCurrentLayout}
            virtualTrades={virtualTrades}
            accountBalance={accountBalance}
            onClosePaperTrade={(id) => {
              const bar = lastVisibleBar;
              if (!bar) return;
              const next = virtualTrades.map((vt): VirtualTrade => {
                if (vt.id !== id || vt.status === "CLOSED") return vt;
                const slDist = Math.abs(vt.entryPrice - vt.stopLoss);
                const move = vt.direction === "BUY" ? bar.close - vt.entryPrice : vt.entryPrice - bar.close;
                const pnl = slDist > 0 ? Math.round((vt.riskAmount * (move / slDist)) * 100) / 100 : 0;
                return {
                  ...vt,
                  status: "CLOSED",
                  exitPrice: bar.close,
                  closeTime: bar.time,
                  exitReason: "MANUAL",
                  pnl,
                };
              });
              setVirtualTrades(next);
              saveVirtualTrades(next, userId);
            }}
            onDeletePaperTrade={(id) => {
              const next = virtualTrades.filter((vt) => vt.id !== id);
              setVirtualTrades(next);
              saveVirtualTrades(next, userId);
            }}
            onResetPaperAccount={() => {
              setVirtualTrades([]);
              setAccountBalance(10000);
              saveVirtualTrades([], userId);
              saveVirtualAccountBalance(10000, userId);
              toast.success("Paper trading account reset to $10,000.");
            }}
            customStudyExpr={customStudyExpr}
            onApplyCustomStudy={setCustomStudyExpr}
            selectedDrawing={selectedDrawing}
            onUpdateDrawing={handleUpdateDrawing}
            onDeleteDrawing={handleDeleteDrawing}
            onDuplicateDrawing={handleDuplicateDrawing}
            onExportCsv={handleExportCsv}
            onExportJson={handleExportJson}
            onOpenImportModal={() => setModal("dataSettings")}
          />
        </div>

        {/* RIGHT INSPECTOR & UTILITY ICON RAIL */}
        <SuperchartRightSidebar
          activeTab={rightTab}
          onSelectTab={setRightTab}
          symbol={symbol}
          timeframe={timeframe}
          onSelectSymbol={handleSelectSymbol}
          candles={visibleCandles}
          cachedCandlesBySymbol={cachedBySymbol}
          watchlistGroups={watchlistGroups}
          activeWatchlistId={activeWatchlistId}
          onChangeActiveWatchlist={setActiveWatchlistId}
          onUpdateWatchlistGroups={(groups) => {
            setWatchlistGroups(groups);
            saveWatchlistGroups(groups, userId);
          }}
          quotes={quotes}
          onRefreshQuotes={refreshQuotes}
          alerts={alerts}
          onCreateAlert={(a) => {
            const created: SuperchartAlert = {
              ...a,
              id: crypto.randomUUID ? crypto.randomUUID() : `al-${Date.now()}`,
              status: "active",
              createdAt: new Date().toISOString(),
            };
            const next = [created, ...alerts];
            setAlerts(next);
            saveAlerts(next, userId);
            upsertAlertDb(created, userId);
            toast.success(`Alert set for ${created.symbol} @ ${created.targetValue}`);
          }}
          onDeleteAlert={(id) => {
            const next = alerts.filter((x) => x.id !== id);
            setAlerts(next);
            saveAlerts(next, userId);
          }}
          onClearTriggeredAlerts={() => {
            const next = alerts.filter((x) => x.status !== "triggered");
            setAlerts(next);
            saveAlerts(next, userId);
          }}
          newsArticles={newsArticles}
          newsLoading={newsLoading}
          newsMessage={newsMessage}
          onRefreshNews={refreshNews}
          indicators={indicators}
          onToggleIndicator={(id) =>
            setIndicators((prev) =>
              prev.map((ind) => (ind.id === id ? { ...ind, visible: !ind.visible } : ind)),
            )
          }
          onRemoveIndicator={(id) =>
            setIndicators((prev) => prev.filter((ind) => ind.id !== id))
          }
          drawings={drawings}
          selectedDrawingId={selectedDrawingId}
          onSelectDrawing={setSelectedDrawingId}
          onUpdateDrawing={handleUpdateDrawing}
          onDeleteDrawing={handleDeleteDrawing}
          onDuplicateDrawing={handleDuplicateDrawing}
          crosshairReadout={crosshairReadout}
          virtualTrades={virtualTrades}
          accountBalance={accountBalance}
          onPlacePaperOrder={(order) => {
            const sizing = calculatePositionSizing({
              symbol,
              accountBalance,
              riskPct: order.riskPct,
              entryPrice: order.entryPrice,
              stopLoss: order.stopLoss,
              takeProfit: order.takeProfit,
            });
            const trade: VirtualTrade = {
              id: `sc-vt-${Date.now()}`,
              symbol,
              timeframe: timeframe as unknown as Timeframe,
              direction: order.direction,
              orderType: order.orderType,
              status: order.orderType === "MARKET" ? "OPEN" : "PENDING",
              entryPrice: order.entryPrice,
              stopLoss: order.stopLoss,
              takeProfit: order.takeProfit,
              lotSize: sizing.lotSize,
              riskPct: order.riskPct,
              accountBalanceAtEntry: accountBalance,
              riskAmount: sizing.riskAmount,
              pnl: 0,
              rrRatio: sizing.rrRatio,
              openTime: lastVisibleBar?.time ?? Math.floor(Date.now() / 1000),
            };
            const next = [trade, ...virtualTrades];
            setVirtualTrades(next);
            saveVirtualTrades(next, userId);
            setBottomTab("tradingPanel");
            toast.success(`Placed ${trade.direction} ${trade.orderType} (${trade.lotSize} lots) on ${symbol}`);
          }}
          onOpenDataSettings={() => setModal("dataSettings")}
          discoveredOanda={discoveredOanda}
          oandaAuthenticated={Boolean(oandaStatus?.authenticated)}
          liveTick={liveTick}
          streamStatus={streamStatus}
        />
      </div>

      {/* MODALS */}
      {(modal === "symbol" || modal === "compare") && (
        <SymbolSearchModal
          mode={modal}
          currentSymbol={symbol}
          recentSymbols={recentSymbols}
          compareSymbols={compareSymbols}
          discoveredOanda={discoveredOanda}
          oandaAuthenticated={Boolean(oandaStatus?.authenticated)}
          onClose={() => setModal(null)}
          onSelectSymbol={handleSelectSymbol}
          onToggleCompare={(cs) =>
            setCompareSymbols((prev) =>
              prev.includes(cs) ? prev.filter((x) => x !== cs) : [...prev, cs],
            )
          }
        />
      )}

      {modal === "quickSearch" && (
        <QuickSearchModal
          discoveredOanda={discoveredOanda}
          onClose={() => setModal(null)}
          onSelectSymbol={handleSelectSymbol}
          onSelectTimeframe={setTimeframe}
          onAddIndicatorPreset={addIndicatorFromPreset}
        />
      )}

      {modal === "indicators" && (
        <IndicatorsModal
          activeIndicators={indicators}
          templates={indTemplates}
          onClose={() => setModal(null)}
          onAddIndicator={addIndicatorFromPreset}
          onUpdateIndicator={(updated) =>
            setIndicators((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
          }
          onRemoveIndicator={(id) => setIndicators((prev) => prev.filter((x) => x.id !== id))}
          onSaveTemplate={(name) => {
            const tpl: IndicatorTemplate = {
              id: `itpl-${Date.now()}`,
              name,
              indicators,
              createdAt: new Date().toISOString(),
            };
            const next = [...indTemplates, tpl];
            setIndTemplates(next);
            saveIndicatorTemplates(next, userId);
            toast.success(`Saved indicator template "${name}"`);
          }}
          onApplyTemplate={(tpl) => {
            setIndicators(tpl.indicators);
            setModal(null);
            toast.success(`Applied indicator template "${tpl.name}"`);
          }}
          onDeleteTemplate={(id) => {
            const next = indTemplates.filter((t) => t.id !== id);
            setIndTemplates(next);
            saveIndicatorTemplates(next, userId);
          }}
        />
      )}

      {modal === "settings" && (
        <ChartSettingsModal
          prefs={prefs}
          templates={chartTemplates}
          onSaveTemplate={(name, tplPrefs) => {
            const tpl: SuperchartSettingsTemplate = {
              id: `ctpl-${Date.now()}`,
              name,
              prefs: tplPrefs,
              createdAt: new Date().toISOString(),
            };
            const next = [tpl, ...chartTemplates];
            setChartTemplates(next);
            saveChartTemplates(next, userId);
            toast.success(`Saved template "${name}"`);
          }}
          onDeleteTemplate={(id) => {
            const next = chartTemplates.filter((t) => t.id !== id);
            setChartTemplates(next);
            saveChartTemplates(next, userId);
          }}
          onUpdate={(patch) => setPrefs((p) => ({ ...p, ...patch }))}
          onCommit={(nextPrefs) => {
            setPrefs(nextPrefs);
            saveChartPrefs(nextPrefs, userId);
            toast.success("Chart settings saved.");
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "goToDate" && (
        <GoToDateModal
          symbol={symbol}
          onClose={() => setModal(null)}
          onGoToDate={handleGoToDate}
        />
      )}

      {modal === "alert" && (
        <AlertCreateModal
          symbol={symbol}
          initialPrice={alertSeedPrice}
          onClose={() => setModal(null)}
          onCreateAlert={(a) => {
            const created: SuperchartAlert = {
              ...a,
              id: crypto.randomUUID ? crypto.randomUUID() : `al-${Date.now()}`,
              status: "active",
              createdAt: new Date().toISOString(),
            };
            const next = [created, ...alerts];
            setAlerts(next);
            saveAlerts(next, userId);
            upsertAlertDb(created, userId);
            toast.success(`Alert saved for ${created.symbol}`);
          }}
        />
      )}

      {modal === "dataSettings" && (
        <DataSettingsModal
          config={providerConfig}
          symbol={symbol}
          oandaStatus={oandaStatus}
          onClose={() => setModal(null)}
          onSaveConfig={(cfg) => {
            setProviderConfig(cfg);
            saveProviderConfig(cfg, userId);
            toast.success("Market data settings saved. Reloading chart...");
          }}
          onImportCsvCandles={(bars, fileName) => {
            setCandles(bars);
            setCachedBySymbol((prev) => ({ ...prev, [symbol]: bars }));
            saveCandlesToYearlyCache(symbol, timeframe as unknown as Timeframe, bars, `CSV (${fileName})`);
            setProviderUsed(`CSV (${fileName})`);
            setFeedMessage(null);
            setFitTrigger((x) => x + 1);
            toast.success(`Loaded ${bars.length} real candles from ${fileName}`);
          }}
        />
      )}
    </div>
  );
}
export default SuperchartWorkspace;
