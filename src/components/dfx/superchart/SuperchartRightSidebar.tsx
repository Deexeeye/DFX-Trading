import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import type {
  CandleBar,
  VirtualTrade,
  WatchlistQuote,
} from "@/components/dfx/backtest-live/types";
import { calculatePositionSizing } from "@/components/dfx/backtest-live/storage";
import type { MarketNewsArticle } from "@/lib/market-data/server";
import type { LiveQuoteTick, StreamConnectionStatus } from "@/lib/superchart/streaming";
import { arrayEMA, arrayRSI } from "@/lib/superchart/indicators-engine";
import { fetchEconomicEvents } from "@/components/dfx/calendar/data";
import type { CurrencyCode, EconomicEvent } from "@/components/dfx/calendar/types";
import type { SuperchartCrosshairReadout } from "./SuperchartCoreCanvas";
import {
  SUPERCHART_CATALOG,
  getSuperchartSymbolInfo,
  normalizeCanonicalSymbol,
  type DiscoveredOandaInstrument,
  type SuperchartAlert,
  type SuperchartDrawing,
  type SuperchartIndicatorInstance,
  type SuperchartRightTab,
  type SuperchartTimeframe,
  type SuperchartWatchlistGroup,
} from "./types";
import { TvIconBell, TvIconObjectTree, TvIconUnlock } from "./SuperchartIcons";

interface SuperchartRightSidebarProps {
  activeTab: SuperchartRightTab | null;
  onSelectTab: (tab: SuperchartRightTab | null) => void;
  symbol: string;
  timeframe: SuperchartTimeframe;
  onSelectSymbol: (symbol: string) => void;
  candles: CandleBar[];
  cachedCandlesBySymbol: Record<string, CandleBar[]>;
  watchlistGroups: SuperchartWatchlistGroup[];
  activeWatchlistId: string;
  onChangeActiveWatchlist: (id: string) => void;
  onUpdateWatchlistGroups: (groups: SuperchartWatchlistGroup[]) => void;
  quotes: Record<string, WatchlistQuote>;
  onRefreshQuotes: () => void;
  alerts: SuperchartAlert[];
  onCreateAlert: (alert: Omit<SuperchartAlert, "id" | "status" | "createdAt">) => void;
  onDeleteAlert: (id: string) => void;
  onClearTriggeredAlerts: () => void;
  newsArticles: MarketNewsArticle[];
  newsLoading: boolean;
  newsMessage?: string | null;
  onRefreshNews: () => void;
  indicators: SuperchartIndicatorInstance[];
  onToggleIndicator: (id: string) => void;
  onRemoveIndicator: (id: string) => void;
  drawings: SuperchartDrawing[];
  selectedDrawingId: string | null;
  onSelectDrawing: (id: string | null) => void;
  onUpdateDrawing: (d: SuperchartDrawing) => void;
  onDeleteDrawing: (id: string) => void;
  onDuplicateDrawing: (d: SuperchartDrawing) => void;
  crosshairReadout: SuperchartCrosshairReadout;
  virtualTrades: VirtualTrade[];
  accountBalance: number;
  onPlacePaperOrder: (order: {
    direction: "BUY" | "SELL";
    orderType: "MARKET" | "LIMIT";
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    riskPct: number;
  }) => void;
  onOpenDataSettings: () => void;
  discoveredOanda?: DiscoveredOandaInstrument[];
  oandaAuthenticated?: boolean;
  liveTick?: LiveQuoteTick | null;
  streamStatus?: StreamConnectionStatus;
}

const RAIL_TABS: { id: SuperchartRightTab; title: string }[] = [
  { id: "watchlist", title: "Watchlist & Quotes" },
  { id: "details", title: "Symbol Details" },
  { id: "alerts", title: "Alerts Manager" },
  { id: "news", title: "Market News" },
  { id: "objectTree", title: "Object Tree" },
  { id: "dataWindow", title: "Data Window" },
  { id: "calendar", title: "Economic Calendar" },
  { id: "screener", title: "Multi-Asset Screener" },
  { id: "trading", title: "Paper Execution" },
];

export function SuperchartRightSidebar(props: SuperchartRightSidebarProps) {
  const symInfo = useMemo(() => {
    const base = getSuperchartSymbolInfo(props.symbol);
    const oandaMatch = props.discoveredOanda?.find((d) => d.symbol === base.symbol);
    if (!oandaMatch) return base;
    return {
      ...base,
      description: oandaMatch.displayName || base.description,
      exchange: "OANDA V20",
      decimals: oandaMatch.decimals,
      pipSize: oandaMatch.pipSize,
    };
  }, [props.symbol, props.discoveredOanda]);
  const lastBar = props.candles[props.candles.length - 1] ?? null;
  const activeQuote = props.quotes[normalizeCanonicalSymbol(props.symbol)] ?? props.quotes[props.symbol];
  const activeBidAsk = useMemo(() => {
    if (props.liveTick && props.liveTick.symbol === normalizeCanonicalSymbol(props.symbol)) {
      return {
        bid: props.liveTick.bid,
        ask: props.liveTick.ask,
        mid: props.liveTick.mid,
        spread: props.liveTick.spread,
        spreadPips: props.liveTick.spreadPips,
        tradeable: props.liveTick.tradeable,
        marketState: props.liveTick.marketState,
        stale: props.liveTick.stale,
        lastUpdateMs: props.liveTick.timeMs,
      };
    }
    if (activeQuote?.bid != null && activeQuote?.ask != null) {
      return {
        bid: activeQuote.bid,
        ask: activeQuote.ask,
        mid: activeQuote.last,
        spread: activeQuote.spread ?? Math.max(0, activeQuote.ask - activeQuote.bid),
        spreadPips: activeQuote.spreadPips ?? null,
        tradeable: activeQuote.tradeable ?? true,
        marketState: activeQuote.marketState,
        stale: activeQuote.stale,
        lastUpdateMs: activeQuote.updatedAt ?? null,
      };
    }
    return null;
  }, [props.liveTick, props.symbol, activeQuote]);

  // Watchlist group controls
  const [newWlName, setNewWlName] = useState("");
  const [addSymInput, setAddSymInput] = useState("");
  const activeGroup =
    props.watchlistGroups.find((g) => g.id === props.activeWatchlistId) ??
    props.watchlistGroups[0];

  // Alerts form state
  const [alertCond, setAlertCond] = useState<SuperchartAlert["condition"]>("cross_above");
  const [alertPrice, setAlertPrice] = useState<string>("");
  const [alertExpiry, setAlertExpiry] = useState<string>("");
  const [alertNote, setAlertNote] = useState<string>("");
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );

  useEffect(() => {
    if (lastBar && !alertPrice) {
      setAlertPrice(lastBar.close.toFixed(symInfo.decimals));
    }
  }, [lastBar, symInfo.decimals, alertPrice]);

  // Calendar events
  const [calEvents, setCalEvents] = useState<EconomicEvent[]>([]);
  const [calCurrency, setCalCurrency] = useState<CurrencyCode>("ALL");
  const [calImpact, setCalImpact] = useState<"All" | "High" | "Medium">("All");

  useEffect(() => {
    if (props.activeTab !== "calendar") return;
    let alive = true;
    fetchEconomicEvents()
      .then((res) => {
        if (alive) setCalEvents(res.events.slice(0, 60));
      })
      .catch(() => {
        if (alive) setCalEvents([]);
      });
    return () => {
      alive = false;
    };
  }, [props.activeTab]);

  // Paper order ticket state
  const [orderSide, setOrderSide] = useState<"BUY" | "SELL">("BUY");
  const [orderType, setOrderType] = useState<"MARKET" | "LIMIT">("MARKET");
  const [limitPriceInput, setLimitPriceInput] = useState<string>("");
  const [riskPctInput, setRiskPctInput] = useState<string>("1");
  const [slInput, setSlInput] = useState<string>("");
  const [tpInput, setTpInput] = useState<string>("");

  const effectiveEntry = useMemo(() => {
    if (orderType === "LIMIT" && Number(limitPriceInput) > 0) return Number(limitPriceInput);
    return lastBar?.close ?? 0;
  }, [orderType, limitPriceInput, lastBar]);

  useEffect(() => {
    if (!lastBar) return;
    const step = symInfo.pipSize * 20;
    const nextSl = orderSide === "BUY" ? lastBar.close - step : lastBar.close + step;
    const nextTp = orderSide === "BUY" ? lastBar.close + step * 2 : lastBar.close - step * 2;
    setSlInput(nextSl.toFixed(symInfo.decimals));
    setTpInput(nextTp.toFixed(symInfo.decimals));
    setLimitPriceInput(lastBar.close.toFixed(symInfo.decimals));
  }, [props.symbol, orderSide, lastBar?.time, symInfo.decimals, symInfo.pipSize]);

  const sizingPreview = useMemo(() => {
    const sl = Number(slInput) || 0;
    const tp = Number(tpInput) || 0;
    const riskPct = Math.max(0.1, Number(riskPctInput) || 1);
    if (effectiveEntry <= 0 || sl <= 0 || tp <= 0) return null;
    return calculatePositionSizing({
      symbol: props.symbol,
      accountBalance: props.accountBalance,
      riskPct,
      entryPrice: effectiveEntry,
      stopLoss: sl,
      takeProfit: tp,
    });
  }, [effectiveEntry, slInput, tpInput, riskPctInput, props.symbol, props.accountBalance]);

  // Data window hovered or latest bar
  const dwBar = props.crosshairReadout.candle ?? lastBar;
  const dwIndex = useMemo(() => {
    if (!dwBar) return -1;
    return props.candles.findIndex((c) => c.time === dwBar.time);
  }, [dwBar, props.candles]);
  const prevDwBar = dwIndex > 0 ? props.candles[dwIndex - 1] ?? null : null;

  // Screener computed metrics from genuinely loaded/cached candles
  const screenerRows = useMemo(() => {
    const syms = activeGroup?.symbols ?? SUPERCHART_CATALOG.slice(0, 8).map((x) => x.symbol);
    return syms.map((s) => {
      const bars = s === props.symbol ? props.candles : props.cachedCandlesBySymbol[s];
      const q = props.quotes[s];
      const meta = getSuperchartSymbolInfo(s);
      let rsiVal: number | null = null;
      let trend: "Bullish" | "Bearish" | "Neutral" | null = null;
      let lastPrice: number | null = q?.last ?? null;
      let chgPct: number | null = q?.changePct ?? null;

      if (bars && bars.length >= 22) {
        const closes = bars.map((b) => b.close);
        const rArr = arrayRSI(closes, 14);
        const eArr = arrayEMA(closes, 21);
        const lastB = bars[bars.length - 1]!;
        const prevB = bars[bars.length - 2]!;
        if (lastPrice === null) lastPrice = lastB.close;
        if (chgPct === null && prevB.close > 0) {
          chgPct = ((lastB.close - prevB.close) / prevB.close) * 100;
        }
        const rv = rArr[rArr.length - 1];
        const ev = eArr[eArr.length - 1];
        if (typeof rv === "number") rsiVal = rv;
        if (typeof ev === "number") {
          trend = lastB.close > ev ? "Bullish" : lastB.close < ev ? "Bearish" : "Neutral";
        }
      }
      return { symbol: s, meta, lastPrice, chgPct, rsiVal, trend, hasCandles: Boolean(bars?.length) };
    });
  }, [activeGroup, props.symbol, props.candles, props.cachedCandlesBySymbol, props.quotes]);

  const handleAddWatchlist = () => {
    const clean = newWlName.trim();
    if (!clean) return;
    const id = `wl-${Date.now()}`;
    props.onUpdateWatchlistGroups([
      ...props.watchlistGroups,
      { id, name: clean, symbols: [props.symbol] },
    ]);
    props.onChangeActiveWatchlist(id);
    setNewWlName("");
  };

  const handleAddSymbolToWl = (rawSym: string) => {
    if (!activeGroup) return;
    const clean = rawSym.trim().toUpperCase().replace(/[^A-Z0-9._:-]/g, "");
    if (!clean) return;
    if (!activeGroup.symbols.includes(clean)) {
      props.onUpdateWatchlistGroups(
        props.watchlistGroups.map((g) =>
          g.id === activeGroup.id ? { ...g, symbols: [...g.symbols, clean] } : g,
        ),
      );
    }
    setAddSymInput("");
  };

  const handleRemoveSymbolFromWl = (sym: string) => {
    if (!activeGroup) return;
    props.onUpdateWatchlistGroups(
      props.watchlistGroups.map((g) =>
        g.id === activeGroup.id ? { ...g, symbols: g.symbols.filter((x) => x !== sym) } : g,
      ),
    );
  };

  const handleCreateAlert = () => {
    const val = Number(alertPrice);
    if (!Number.isFinite(val)) return;
    props.onCreateAlert({
      symbol: props.symbol,
      condition: alertCond,
      targetValue: val,
      ...(alertExpiry ? { expiresAt: new Date(alertExpiry).toISOString() } : {}),
      ...(alertNote.trim() ? { note: alertNote.trim() } : {}),
    });
    setAlertNote("");
  };

  const requestNotif = async () => {
    if (typeof Notification === "undefined") return;
    const res = await Notification.requestPermission();
    setNotifPerm(res);
  };

  const filteredEvents = useMemo(
    () =>
      calEvents.filter(
        (ev) =>
          (calCurrency === "ALL" || ev.currency === calCurrency) &&
          (calImpact === "All" || ev.impact === calImpact),
      ),
    [calEvents, calCurrency, calImpact],
  );

  const symbolDrawings = useMemo(
    () => props.drawings.filter((d) => d.symbol === props.symbol),
    [props.drawings, props.symbol],
  );

  const sessionStatus = useMemo(() => {
    if (symInfo.category === "Crypto") return "Open 24/7";
    const now = new Date();
    const day = now.getUTCDay();
    const hour = now.getUTCHours();
    if (day === 6 || (day === 5 && hour >= 22) || (day === 0 && hour < 22)) {
      return "Weekend Closed";
    }
    return "Session Open";
  }, [symInfo.category]);

  return (
    <>
      {props.activeTab !== null && (
        <aside className="tvsc-right-panel" aria-label="Superchart right inspector">
          <div className="tvsc-right-head">
            <span>{RAIL_TABS.find((t) => t.id === props.activeTab)?.title ?? "Panel"}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {(props.activeTab === "watchlist" || props.activeTab === "screener") && (
                <button
                  type="button"
                  className="tvsc-btn"
                  style={{ height: 22, padding: "0 5px" }}
                  title="Refresh Quotes"
                  onClick={props.onRefreshQuotes}
                >
                  <RefreshCw size={12} />
                </button>
              )}
              {props.activeTab === "news" && (
                <button
                  type="button"
                  className="tvsc-btn"
                  style={{ height: 22, padding: "0 5px" }}
                  title="Refresh Headlines"
                  onClick={props.onRefreshNews}
                >
                  <RefreshCw size={12} />
                </button>
              )}
              <button
                type="button"
                className="tvsc-btn"
                style={{ height: 22, padding: "0 5px" }}
                title="Close Panel"
                onClick={() => props.onSelectTab(null)}
              >
                <X size={13} />
              </button>
            </div>
          </div>

          <div className="tvsc-right-scroll">
            {/* ---------------- WATCHLIST ---------------- */}
            {props.activeTab === "watchlist" && activeGroup && (
              <>
                <div style={{ display: "flex", gap: 4 }}>
                  <select
                    className="tvsc-input"
                    value={activeGroup.id}
                    onChange={(e) => props.onChangeActiveWatchlist(e.target.value)}
                  >
                    {props.watchlistGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.symbols.length})
                      </option>
                    ))}
                  </select>
                  {props.watchlistGroups.length > 1 && (
                    <button
                      type="button"
                      className="tvsc-btn-outline"
                      title="Delete current watchlist"
                      onClick={() => {
                        const rest = props.watchlistGroups.filter((g) => g.id !== activeGroup.id);
                        props.onUpdateWatchlistGroups(rest);
                        if (rest[0]) props.onChangeActiveWatchlist(rest[0].id);
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", gap: 4 }}>
                  <input
                    className="tvsc-input"
                    placeholder="Add symbol (e.g. BTCUSD)"
                    value={addSymInput}
                    onChange={(e) => setAddSymInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddSymbolToWl(addSymInput);
                    }}
                  />
                  <button
                    type="button"
                    className="tvsc-btn-primary"
                    onClick={() => handleAddSymbolToWl(addSymInput)}
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <div style={{ border: "1px solid var(--tv-border)", borderRadius: 6, overflow: "hidden" }}>
                  <div
                    className="tvsc-wl-row"
                    style={{
                      fontSize: 10.5,
                      color: "var(--tv-text-muted)",
                      fontWeight: 600,
                      cursor: "default",
                    }}
                  >
                    <span>Symbol</span>
                    <span style={{ textAlign: "right" }}>Last</span>
                    <span style={{ textAlign: "right" }}>Chg%</span>
                    <span style={{ textAlign: "right" }}>Feed</span>
                  </div>
                  {activeGroup.symbols.map((s) => {
                    const q = props.quotes[s];
                    const info = getSuperchartSymbolInfo(s);
                    const chgPct = q?.changePct ?? null;
                    const isStaleOrClosed = Boolean(q?.stale || q?.marketState === "closed");
                    const oandaSupported = props.discoveredOanda?.some((d) => d.symbol === info.symbol) ?? false;
                    const feedBadge = info.providers.binance
                      ? "Binance"
                      : info.providers.biquote
                        ? "BiQuote"
                        : oandaSupported
                          ? "OANDA"
                          : props.oandaAuthenticated && info.providers.oanda
                            ? "Unavail"
                            : q?.last != null
                              ? "API"
                              : "Key";
                    return (
                      <div
                        key={s}
                        className={`tvsc-wl-row ${s === props.symbol ? "active" : ""}`}
                        onClick={() => props.onSelectSymbol(s)}
                        title={
                          q?.bid != null && q?.ask != null
                            ? `Bid ${q.bid.toFixed(info.decimals)} / Ask ${q.ask.toFixed(info.decimals)}${q.spreadPips != null ? ` (${q.spreadPips.toFixed(1)}p)` : ""}`
                            : info.description
                        }
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0 }}>
                          <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis" }}>
                            {s === "DXY" ? "TVC:DXY" : s}
                          </span>
                        </div>
                        <span style={{ textAlign: "right", fontFamily: "monospace" }}>
                          {q?.last != null ? q.last.toFixed(info.decimals) : "—"}
                        </span>
                        <span
                          style={{
                            textAlign: "right",
                            fontFamily: "monospace",
                            color: isStaleOrClosed
                              ? "var(--tv-text-muted)"
                              : chgPct != null
                                ? chgPct >= 0
                                  ? "var(--tv-bull)"
                                  : "var(--tv-bear)"
                                : "var(--tv-text-muted)",
                          }}
                        >
                          {isStaleOrClosed
                            ? q?.marketState === "closed"
                              ? "Closed"
                              : "Stale"
                            : chgPct != null
                              ? `${chgPct >= 0 ? "+" : ""}${chgPct.toFixed(2)}%`
                              : q?.spreadPips != null
                                ? `${q.spreadPips.toFixed(1)}p`
                                : "—"}
                        </span>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 4, alignItems: "center" }}>
                          <span
                            style={{
                              fontSize: 10,
                              color:
                                feedBadge === "Unavail"
                                  ? "var(--tv-bear)"
                                  : feedBadge === "OANDA" || feedBadge === "Binance" || feedBadge === "BiQuote"
                                    ? "var(--tv-bull)"
                                    : "var(--tv-text-muted)",
                            }}
                          >
                            {feedBadge}
                          </span>
                          <button
                            type="button"
                            className="tvsc-btn"
                            style={{ height: 18, padding: "0 3px" }}
                            title={`Remove ${s}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveSymbolFromWl(s);
                            }}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="tvsc-card" style={{ display: "flex", gap: 4 }}>
                  <input
                    className="tvsc-input"
                    placeholder="New watchlist name..."
                    value={newWlName}
                    onChange={(e) => setNewWlName(e.target.value)}
                  />
                  <button type="button" className="tvsc-btn-outline" onClick={handleAddWatchlist}>
                    Create
                  </button>
                </div>
              </>
            )}

            {/* ---------------- SYMBOL DETAILS ---------------- */}
            {props.activeTab === "details" && (
              <>
                <div className="tvsc-card">
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    {symInfo.symbol === "DXY" ? "TVC:DXY" : symInfo.symbol}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--tv-text-muted)", marginBottom: 6 }}>
                    {symInfo.description}
                  </div>
                  <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
                    <span className="tvsc-btn-outline" style={{ height: 22, fontSize: 11 }}>
                      {symInfo.exchange}
                    </span>
                    <span className="tvsc-btn-outline" style={{ height: 22, fontSize: 11 }}>
                      {symInfo.category}
                    </span>
                    <span
                      className="tvsc-btn-outline"
                      style={{
                        height: 22,
                        fontSize: 11,
                        color: sessionStatus.includes("Open") ? "var(--tv-bull)" : "var(--tv-text-muted)",
                      }}
                    >
                      {sessionStatus}
                    </span>
                  </div>
                </div>

                <div className="tvsc-card" style={{ display: "grid", gap: 6, fontSize: 12 }}>
                  <RowStat label="Session Hours" value={symInfo.sessionHours} />
                  <RowStat label="Decimals / Pip Size" value={`${symInfo.decimals} / ${symInfo.pipSize}`} />
                  <RowStat label="Contract Size" value={String(symInfo.contractSize)} />
                  <RowStat label="Earliest Verified" value={symInfo.earliestVerifiedDate} />
                  <RowStat label="Loaded Bars" value={String(props.candles.length)} />
                  {activeBidAsk && (
                    <>
                      {activeBidAsk.mid != null && (
                        <RowStat label="Mid" value={activeBidAsk.mid.toFixed(symInfo.decimals)} />
                      )}
                      <RowStat label="Bid" value={activeBidAsk.bid.toFixed(symInfo.decimals)} />
                      <RowStat label="Ask" value={activeBidAsk.ask.toFixed(symInfo.decimals)} />
                      <RowStat
                        label="Spread"
                        value={
                          activeBidAsk.spreadPips != null
                            ? `${activeBidAsk.spread.toFixed(symInfo.decimals)} (${activeBidAsk.spreadPips.toFixed(1)} pips)`
                            : activeBidAsk.spread.toFixed(symInfo.decimals)
                        }
                      />
                      <RowStat
                        label="Market State"
                        value={
                          activeBidAsk.stale
                            ? "Stale Quote"
                            : activeBidAsk.marketState === "closed" || !activeBidAsk.tradeable
                              ? "Closed / Non-tradeable"
                              : "Open (Live)"
                        }
                      />
                      {activeBidAsk.lastUpdateMs != null && (
                        <RowStat
                          label="Last Update"
                          value={new Date(activeBidAsk.lastUpdateMs).toISOString().replace("T", " ").slice(0, 19) + " UTC"}
                        />
                      )}
                    </>
                  )}
                  {lastBar && (
                    <>
                      <RowStat label="Latest Close" value={lastBar.close.toFixed(symInfo.decimals)} />
                      <RowStat label="Latest High / Low" value={`${lastBar.high.toFixed(symInfo.decimals)} / ${lastBar.low.toFixed(symInfo.decimals)}`} />
                    </>
                  )}
                </div>

                <div className="tvsc-card" style={{ fontSize: 11.5, color: "var(--tv-text-muted)", lineHeight: 1.45 }}>
                  <strong>Data Provenance:</strong> {symInfo.earliestNote}
                </div>
              </>
            )}

            {/* ---------------- ALERTS ---------------- */}
            {props.activeTab === "alerts" && (
              <>
                <div className="tvsc-card" style={{ display: "grid", gap: 7 }}>
                  <div style={{ fontWeight: 600, fontSize: 12 }}>Create Alert — {props.symbol}</div>
                  <select
                    className="tvsc-input"
                    value={alertCond}
                    onChange={(e) => {
                      const c = e.target.value as SuperchartAlert["condition"];
                      setAlertCond(c);
                      if (c === "rsi_overbought") setAlertPrice("70");
                      else if (c === "rsi_oversold") setAlertPrice("30");
                    }}
                  >
                    <option value="cross_above">Crossing Up (Price)</option>
                    <option value="cross_below">Crossing Down (Price)</option>
                    <option value="above">Greater Than (Price)</option>
                    <option value="below">Less Than (Price)</option>
                    <option value="rsi_overbought">RSI(14) Overbought (&gt;= Target)</option>
                    <option value="rsi_oversold">RSI(14) Oversold (&lt;= Target)</option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    className="tvsc-input"
                    placeholder="Target price or RSI value"
                    value={alertPrice}
                    onChange={(e) => setAlertPrice(e.target.value)}
                  />
                  <input
                    type="datetime-local"
                    className="tvsc-input"
                    value={alertExpiry}
                    onChange={(e) => setAlertExpiry(e.target.value)}
                    title="Optional expiration timestamp"
                  />
                  <input
                    className="tvsc-input"
                    placeholder="Optional alert message..."
                    value={alertNote}
                    onChange={(e) => setAlertNote(e.target.value)}
                  />
                  <button type="button" className="tvsc-btn-primary" style={{ justifyContent: "center" }} onClick={handleCreateAlert}>
                    <TvIconBell size={13} /> Add Alert
                  </button>
                  {notifPerm !== "granted" && notifPerm !== "unsupported" && (
                    <button type="button" className="tvsc-btn-outline" style={{ justifyContent: "center", fontSize: 11 }} onClick={requestNotif}>
                      Enable Browser Desktop Notifications
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 11.5, color: "var(--tv-text-muted)" }}>
                    Alerts ({props.alerts.length})
                  </span>
                  {props.alerts.some((a) => a.status === "triggered") && (
                    <button
                      type="button"
                      className="tvsc-btn"
                      style={{ height: 22, fontSize: 11 }}
                      onClick={props.onClearTriggeredAlerts}
                    >
                      Clear Triggered
                    </button>
                  )}
                </div>

                {props.alerts.length === 0 ? (
                  <div className="tvsc-card" style={{ fontSize: 11.5, color: "var(--tv-text-muted)" }}>
                    No alerts configured yet. Alerts evaluate live incoming ticks and Bar Replay candles locally & save per-user.
                  </div>
                ) : (
                  props.alerts.map((al) => (
                    <div key={al.id} className="tvsc-card" style={{ display: "grid", gap: 4, fontSize: 11.5 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong>{al.symbol}</strong>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 600,
                            color:
                              al.status === "triggered"
                                ? "var(--tv-bull)"
                                : al.status === "expired"
                                  ? "var(--tv-text-muted)"
                                  : "var(--tv-accent)",
                          }}
                        >
                          {al.status.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        {al.condition.replace(/_/g, " ")} <strong>{al.targetValue}</strong>
                      </div>
                      {al.note && <div style={{ color: "var(--tv-text-muted)" }}>{al.note}</div>}
                      {al.triggeredAt && (
                        <div style={{ fontSize: 10.5, color: "var(--tv-bull)" }}>
                          Triggered @ {al.triggerPrice} ({new Date(al.triggeredAt).toLocaleString()})
                        </div>
                      )}
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, fontSize: 11 }}
                          onClick={() => props.onDeleteAlert(al.id)}
                        >
                          <Trash2 size={11} /> Remove
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {/* ---------------- MARKET NEWS ---------------- */}
            {props.activeTab === "news" && (
              <>
                {props.newsLoading && (
                  <div className="tvsc-card" style={{ fontSize: 12 }}>
                    Loading verified market headlines for {props.symbol}...
                  </div>
                )}
                {!props.newsLoading && props.newsArticles.length === 0 && (
                  <div className="tvsc-card" style={{ display: "grid", gap: 8, fontSize: 12 }}>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 600 }}>
                      <AlertCircle size={14} /> Real Market News Feed
                    </div>
                    <p style={{ color: "var(--tv-text-muted)", lineHeight: 1.45, margin: 0 }}>
                      {props.newsMessage ||
                        "No headlines returned. Configure POLYGON_API_KEY or ALPHA_VANTAGE_API_KEY in Data Settings to stream verified market news."}
                    </p>
                    <button type="button" className="tvsc-btn-outline" onClick={props.onOpenDataSettings}>
                      Open Data &amp; API Settings
                    </button>
                  </div>
                )}
                {props.newsArticles.map((art) => (
                  <a
                    key={art.id}
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tvsc-card"
                    style={{ textDecoration: "none", color: "inherit", display: "grid", gap: 4 }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 12, lineHeight: 1.35 }}>{art.title}</div>
                    <div style={{ fontSize: 10.5, color: "var(--tv-text-muted)", display: "flex", justifyContent: "space-between" }}>
                      <span>{art.source}</span>
                      <span>{art.sentiment || new Date(art.publishedAt).toLocaleDateString()}</span>
                    </div>
                  </a>
                ))}
              </>
            )}

            {/* ---------------- OBJECT TREE ---------------- */}
            {props.activeTab === "objectTree" && (
              <>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--tv-text-muted)" }}>
                  ACTIVE INDICATORS ({props.indicators.length})
                </div>
                {props.indicators.length === 0 ? (
                  <div className="tvsc-card" style={{ fontSize: 11.5, color: "var(--tv-text-muted)" }}>
                    No indicators added. Use top toolbar Indicators button.
                  </div>
                ) : (
                  props.indicators.map((ind) => (
                    <div
                      key={ind.id}
                      className="tvsc-card"
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                        <span
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: "50%",
                            background: ind.color,
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {ind.name}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: 2 }}>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, padding: "0 5px" }}
                          onClick={() => props.onToggleIndicator(ind.id)}
                          title={ind.visible ? "Hide" : "Show"}
                        >
                          {ind.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                        </button>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, padding: "0 5px" }}
                          onClick={() => props.onRemoveIndicator(ind.id)}
                          title="Remove"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}

                <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--tv-text-muted)", marginTop: 6 }}>
                  DRAWINGS ON {props.symbol} ({symbolDrawings.length})
                </div>
                {symbolDrawings.length === 0 ? (
                  <div className="tvsc-card" style={{ fontSize: 11.5, color: "var(--tv-text-muted)" }}>
                    No drawings on this symbol.
                  </div>
                ) : (
                  symbolDrawings.map((d) => (
                    <div
                      key={d.id}
                      className="tvsc-card"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        borderColor: d.id === props.selectedDrawingId ? "var(--tv-accent)" : undefined,
                      }}
                      onClick={() => props.onSelectDrawing(d.id)}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                        <span
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: 2,
                            background: d.style.color,
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontSize: 12 }}>{d.name || d.toolType}</span>
                      </div>
                      <div style={{ display: "flex", gap: 2 }}>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, padding: "0 4px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            props.onUpdateDrawing({ ...d, visible: !d.visible });
                          }}
                        >
                          {d.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                        </button>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, padding: "0 4px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            props.onUpdateDrawing({ ...d, locked: !d.locked });
                          }}
                        >
                          {d.locked ? <Lock size={12} /> : <TvIconUnlock size={12} />}
                        </button>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, padding: "0 4px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            props.onDuplicateDrawing(d);
                          }}
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          className="tvsc-btn"
                          style={{ height: 22, padding: "0 4px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            props.onDeleteDrawing(d.id);
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {/* ---------------- DATA WINDOW ---------------- */}
            {props.activeTab === "dataWindow" && (
              <div className="tvsc-card" style={{ display: "grid", gap: 6, fontSize: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>
                  {props.symbol} • {props.timeframe}
                </div>
                {dwBar ? (
                  <>
                    <RowStat
                      label="Date (UTC)"
                      value={new Date(dwBar.time * 1000).toISOString().replace("T", " ").slice(0, 19)}
                    />
                    <RowStat label="Open" value={dwBar.open.toFixed(symInfo.decimals)} />
                    <RowStat label="High" value={dwBar.high.toFixed(symInfo.decimals)} />
                    <RowStat label="Low" value={dwBar.low.toFixed(symInfo.decimals)} />
                    <RowStat label="Close" value={dwBar.close.toFixed(symInfo.decimals)} />
                    {prevDwBar && (
                      <RowStat
                        label="Change"
                        value={`${(dwBar.close - prevDwBar.close) >= 0 ? "+" : ""}${(dwBar.close - prevDwBar.close).toFixed(symInfo.decimals)} (${(((dwBar.close - prevDwBar.close) / Math.max(1e-9, prevDwBar.close)) * 100).toFixed(2)}%)`}
                      />
                    )}
                    <RowStat
                      label="Volume"
                      value={dwBar.volume !== undefined ? dwBar.volume.toLocaleString() : "—"}
                    />
                    <div className="tvsc-sep" style={{ width: "100%", height: 1, margin: "4px 0" }} />
                    {props.crosshairReadout.indicatorValues.map((iv) => (
                      <RowStat key={iv.id} label={iv.name} value={iv.value} />
                    ))}
                  </>
                ) : (
                  <span style={{ color: "var(--tv-text-muted)" }}>No candle data loaded.</span>
                )}
              </div>
            )}

            {/* ---------------- ECONOMIC CALENDAR ---------------- */}
            {props.activeTab === "calendar" && (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                  <select
                    className="tvsc-input"
                    value={calCurrency}
                    onChange={(e) => setCalCurrency(e.target.value as CurrencyCode)}
                  >
                    <option value="ALL">All Currencies</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="JPY">JPY</option>
                    <option value="CHF">CHF</option>
                  </select>
                  <select
                    className="tvsc-input"
                    value={calImpact}
                    onChange={(e) => setCalImpact(e.target.value as "All" | "High" | "Medium")}
                  >
                    <option value="All">All Impact</option>
                    <option value="High">High Impact</option>
                    <option value="Medium">Medium Impact</option>
                  </select>
                </div>

                {filteredEvents.slice(0, 25).map((ev) => (
                  <div key={ev.id} className="tvsc-card" style={{ display: "grid", gap: 3, fontSize: 11.5 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>
                        {ev.flag} <strong>{ev.currency}</strong> • {ev.dateStr} {ev.timeUtc}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color:
                            ev.impact === "High"
                              ? "var(--tv-bear)"
                              : ev.impact === "Medium"
                                ? "#FF9800"
                                : "var(--tv-text-muted)",
                        }}
                      >
                        {ev.impact}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600 }}>{ev.title}</div>
                    <div style={{ display: "flex", gap: 10, fontSize: 10.5, color: "var(--tv-text-muted)" }}>
                      <span>Act: {ev.actual ?? "—"}</span>
                      <span>Fcst: {ev.forecast || "—"}</span>
                      <span>Prev: {ev.previous || "—"}</span>
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* ---------------- MULTI-ASSET SCREENER ---------------- */}
            {props.activeTab === "screener" && (
              <>
                <div style={{ fontSize: 11, color: "var(--tv-text-muted)" }}>
                  Computes real RSI(14) &amp; EMA(21) trend only from loaded/cached OHLCV candles. Symbols without cached candles prompt you to load them.
                </div>
                {screenerRows.map((row) => (
                  <div
                    key={row.symbol}
                    className="tvsc-card"
                    style={{ cursor: "pointer", display: "grid", gap: 4, fontSize: 11.5 }}
                    onClick={() => props.onSelectSymbol(row.symbol)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <strong>{row.symbol}</strong>
                      <span style={{ fontFamily: "monospace" }}>
                        {row.lastPrice != null ? row.lastPrice.toFixed(row.meta.decimals) : "—"}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
                      <span
                        style={{
                          color:
                            row.chgPct == null
                              ? "var(--tv-text-muted)"
                              : row.chgPct >= 0
                                ? "var(--tv-bull)"
                                : "var(--tv-bear)",
                        }}
                      >
                        Chg: {row.chgPct != null ? `${row.chgPct >= 0 ? "+" : ""}${row.chgPct.toFixed(2)}%` : "—"}
                      </span>
                      <span>RSI: {row.rsiVal != null ? row.rsiVal.toFixed(1) : "Load"}</span>
                      <span
                        style={{
                          fontWeight: 600,
                          color:
                            row.trend === "Bullish"
                              ? "var(--tv-bull)"
                              : row.trend === "Bearish"
                                ? "var(--tv-bear)"
                                : "var(--tv-text-muted)",
                        }}
                      >
                        {row.trend ?? "No Bars"}
                      </span>
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* ---------------- PAPER EXECUTION ---------------- */}
            {props.activeTab === "trading" && (
              <>
                <div className="tvsc-card" style={{ display: "grid", gap: 7 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                    <button
                      type="button"
                      className="tvsc-btn"
                      style={{
                        justifyContent: "center",
                        background: orderSide === "BUY" ? "var(--tv-bull)" : "var(--tv-bg)",
                        color: orderSide === "BUY" ? "#fff" : "var(--tv-text)",
                      }}
                      onClick={() => setOrderSide("BUY")}
                    >
                      BUY / LONG
                    </button>
                    <button
                      type="button"
                      className="tvsc-btn"
                      style={{
                        justifyContent: "center",
                        background: orderSide === "SELL" ? "var(--tv-bear)" : "var(--tv-bg)",
                        color: orderSide === "SELL" ? "#fff" : "var(--tv-text)",
                      }}
                      onClick={() => setOrderSide("SELL")}
                    >
                      SELL / SHORT
                    </button>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                    <select
                      className="tvsc-input"
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value as "MARKET" | "LIMIT")}
                    >
                      <option value="MARKET">Market</option>
                      <option value="LIMIT">Limit</option>
                    </select>
                    <input
                      type="number"
                      step="0.1"
                      className="tvsc-input"
                      value={riskPctInput}
                      onChange={(e) => setRiskPctInput(e.target.value)}
                      placeholder="Risk %"
                      title="Account Risk %"
                    />
                  </div>

                  {orderType === "LIMIT" && (
                    <input
                      type="number"
                      step="any"
                      className="tvsc-input"
                      value={limitPriceInput}
                      onChange={(e) => setLimitPriceInput(e.target.value)}
                      placeholder="Limit Entry Price"
                    />
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                    <div>
                      <div style={{ fontSize: 10.5, color: "var(--tv-text-muted)" }}>Stop Loss</div>
                      <input
                        type="number"
                        step="any"
                        className="tvsc-input"
                        value={slInput}
                        onChange={(e) => setSlInput(e.target.value)}
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: 10.5, color: "var(--tv-text-muted)" }}>Take Profit</div>
                      <input
                        type="number"
                        step="any"
                        className="tvsc-input"
                        value={tpInput}
                        onChange={(e) => setTpInput(e.target.value)}
                      />
                    </div>
                  </div>

                  {sizingPreview && (
                    <div style={{ fontSize: 11, color: "var(--tv-text-muted)", display: "grid", gap: 3 }}>
                      <RowStat label="Paper Balance" value={`$${props.accountBalance.toLocaleString()}`} />
                      <RowStat label="Lot Size" value={String(sizingPreview.lotSize)} />
                      <RowStat label="Risk / Reward" value={`$${sizingPreview.riskAmount} / $${sizingPreview.rewardAmount}`} />
                      <RowStat label="R:R Ratio" value={`1 : ${sizingPreview.rrRatio}`} />
                    </div>
                  )}

                  <button
                    type="button"
                    className="tvsc-btn-primary"
                    style={{
                      justifyContent: "center",
                      background: orderSide === "BUY" ? "var(--tv-bull)" : "var(--tv-bear)",
                    }}
                    disabled={effectiveEntry <= 0}
                    onClick={() =>
                      props.onPlacePaperOrder({
                        direction: orderSide,
                        orderType,
                        entryPrice: effectiveEntry,
                        stopLoss: Number(slInput) || effectiveEntry,
                        takeProfit: Number(tpInput) || effectiveEntry,
                        riskPct: Math.max(0.1, Number(riskPctInput) || 1),
                      })
                    }
                  >
                    Place {orderSide} {orderType} Paper Order
                  </button>
                </div>

                <div className="tvsc-card" style={{ fontSize: 11, color: "var(--tv-text-muted)", lineHeight: 1.45 }}>
                  <strong>Execution Scope:</strong> Simulated paper trading executes against loaded &amp; replay candles without lookahead bias. Live real-money broker routing requires connecting a broker adapter (e.g., cTrader, OANDA, or Interactive Brokers OAuth).
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {/* RIGHTMOST VERTICAL UTILITY ICON RAIL */}
      <nav className="tvsc-right-rail" aria-label="Right utility panels">
        {RAIL_TABS.map((t) => {
          const active = props.activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`tvsc-tool-main ${active ? "active" : ""}`}
              style={{ width: 34, height: 34, flex: "none" }}
              title={t.title}
              aria-label={t.title}
              onClick={() => props.onSelectTab(active ? null : t.id)}
            >
              {renderRightRailGlyph(t.id)}
            </button>
          );
        })}
      </nav>
    </>
  );
}

function RowStat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
      <span style={{ color: "var(--tv-text-muted)" }}>{label}</span>
      <span style={{ fontFamily: "monospace", textAlign: "right" }}>{value}</span>
    </div>
  );
}

function renderRightRailGlyph(id: SuperchartRightTab) {
  if (id === "watchlist") {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M8 6h12M8 12h12M8 18h12" />
        <circle cx="4" cy="6" r="1" fill="currentColor" />
        <circle cx="4" cy="12" r="1" fill="currentColor" />
        <circle cx="4" cy="18" r="1" fill="currentColor" />
      </svg>
    );
  }
  if (id === "details") return <Globe size={16} />;
  if (id === "alerts") return <TvIconBell size={16} />;
  if (id === "news") {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M7 9h6M7 13h10M7 17h7" />
      </svg>
    );
  }
  if (id === "objectTree") return <TvIconObjectTree size={16} />;
  if (id === "dataWindow") {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M4 9h16M11 9v11" />
      </svg>
    );
  }
  if (id === "calendar") return <Calendar size={16} />;
  if (id === "screener") {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M3 7h18M6 12h12M9 17h6" />
      </svg>
    );
  }
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16v10H4z" />
      <path d="M8 12h8M12 9v6" />
    </svg>
  );
}
