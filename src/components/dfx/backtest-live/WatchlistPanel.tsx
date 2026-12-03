import { useState, useMemo } from "react";
import {
  ListOrdered,
  TrendingUp,
  BarChart2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  X,
  CheckCircle2,
  PanelRightClose,
} from "lucide-react";
import {
  resolveSymbolMeta,
  type BacktestStats,
  type VirtualTrade,
  type WatchlistQuote,
} from "./types";
import { calculatePositionSizing } from "./storage";

interface WatchlistPanelProps {
  activeTab: "watchlist" | "trade" | "stats" | null;
  onSelectTab: (tab: "watchlist" | "trade" | "stats" | null) => void;
  symbols: string[];
  activeSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  onAddSymbolClick: () => void;
  onRemoveSymbol: (symbol: string) => void;
  onReorderSymbol: (index: number, delta: -1 | 1) => void;
  quotes: Record<string, WatchlistQuote>;
  quotesLoading: boolean;
  onRefreshQuotes: () => void;
  // Virtual Execution & Calculator Props
  currentPrice: number | null;
  accountBalance: number;
  onChangeAccountBalance: (bal: number) => void;
  riskPct: number;
  onChangeRiskPct: (r: number) => void;
  draftOrder: {
    direction: "BUY" | "SELL";
    entryPrice: string;
    stopLoss: string;
    takeProfit: string;
    orderType: "MARKET" | "LIMIT";
  };
  onChangeDraftOrder: (next: {
    direction: "BUY" | "SELL";
    entryPrice: string;
    stopLoss: string;
    takeProfit: string;
    orderType: "MARKET" | "LIMIT";
  }) => void;
  onPlaceVirtualOrder: () => void;
  virtualTrades: VirtualTrade[];
  onCloseTradeManually: (tradeId: string) => void;
  onDeleteVirtualTrade: (tradeId: string) => void;
  stats: BacktestStats;
  onResetVirtualAccount: () => void;
}

export function WatchlistPanel({
  activeTab,
  onSelectTab,
  symbols,
  activeSymbol,
  onSelectSymbol,
  onAddSymbolClick,
  onRemoveSymbol,
  onReorderSymbol,
  quotes,
  quotesLoading,
  onRefreshQuotes,
  currentPrice,
  accountBalance,
  onChangeAccountBalance,
  riskPct,
  onChangeRiskPct,
  draftOrder,
  onChangeDraftOrder,
  onPlaceVirtualOrder,
  virtualTrades,
  onCloseTradeManually,
  onDeleteVirtualTrade,
  stats,
  onResetVirtualAccount,
}: WatchlistPanelProps) {
  const [editMode, setEditMode] = useState(false);
  const symMeta = useMemo(() => resolveSymbolMeta(activeSymbol), [activeSymbol]);

  const entryNum = Number(draftOrder.entryPrice) || currentPrice || 0;
  const slNum = Number(draftOrder.stopLoss) || 0;
  const tpNum = Number(draftOrder.takeProfit) || 0;

  const sizing = useMemo(
    () =>
      calculatePositionSizing({
        symbol: activeSymbol,
        accountBalance: stats.currentBalance || accountBalance,
        riskPct,
        entryPrice: entryNum,
        stopLoss: slNum,
        takeProfit: tpNum,
      }),
    [activeSymbol, stats.currentBalance, accountBalance, riskPct, entryNum, slNum, tpNum],
  );

  const openTrades = virtualTrades.filter((t) => t.status === "OPEN" || t.status === "PENDING");
  const closedTrades = virtualTrades.filter((t) => t.status === "CLOSED");

  return (
    <>
      {activeTab && (
        <aside className="btl-right-sidebar">
          {/* ---------------- WATCHLIST TAB ---------------- */}
          {activeTab === "watchlist" && (
            <>
              <div className="btl-watchlist-head">
                <span>DFX Watchlist</span>
                <div style={{ display: "flex", gap: 3 }}>
                  <button
                    type="button"
                    className="btl-tool-btn"
                    onClick={onRefreshQuotes}
                    title="Refresh live quotes"
                  >
                    <RefreshCw size={13} className={quotesLoading ? "animate-spin" : ""} />
                  </button>
                  <button
                    type="button"
                    className="btl-tool-btn"
                    onClick={onAddSymbolClick}
                    title="Add symbol"
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    type="button"
                    className={`btl-tool-btn ${editMode ? "active" : ""}`}
                    onClick={() => setEditMode((v) => !v)}
                    title="Reorder / remove watchlist items"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btl-tool-btn"
                    onClick={() => onSelectTab(null)}
                    title="Collapse sidebar"
                  >
                    <PanelRightClose size={14} />
                  </button>
                </div>
              </div>

              <div className="btl-watchlist-cols">
                <span>Symbol</span>
                <span style={{ textAlign: "right" }}>Last</span>
                <span style={{ textAlign: "right" }}>Chg / Spr</span>
                <span style={{ textAlign: "right" }}>Chg%</span>
              </div>

              <div style={{ flex: 1, overflowY: "auto" }}>
                {symbols.map((sym, idx) => {
                  const meta = resolveSymbolMeta(sym);
                  const q = quotes[sym];
                  const hasPrice = q && q.last !== null;
                  const isPos = (q?.change ?? 0) >= 0;
                  return (
                    <div
                      key={sym}
                      className={`btl-watchlist-row ${activeSymbol === sym ? "active" : ""}`}
                      onClick={() => onSelectSymbol(sym)}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                        <span
                          className="btl-sym-dot"
                          style={{ background: meta.badgeColor, width: 18, height: 18, fontSize: 8 }}
                        >
                          {meta.badgeCode.slice(0, 2)}
                        </span>
                        <span
                          style={{
                            fontWeight: 700,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {sym}
                        </span>
                      </div>

                      {editMode ? (
                        <div
                          style={{
                            gridColumn: "span 3",
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: 4,
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="btl-tool-btn"
                            disabled={idx === 0}
                            onClick={() => onReorderSymbol(idx, -1)}
                            title="Move up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="btl-tool-btn"
                            disabled={idx === symbols.length - 1}
                            onClick={() => onReorderSymbol(idx, 1)}
                            title="Move down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className="btl-tool-btn"
                            style={{ color: "#F23645" }}
                            disabled={symbols.length <= 1}
                            onClick={() => onRemoveSymbol(sym)}
                            title="Remove symbol"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span
                            className="mono"
                            style={{ textAlign: "right", fontWeight: 600 }}
                          >
                            {hasPrice ? q.last!.toFixed(meta.decimals) : "—"}
                          </span>
                          <span
                            className="mono"
                            style={{
                              textAlign: "right",
                              color:
                                hasPrice && q.change !== null
                                  ? isPos
                                    ? "#089981"
                                    : "#F23645"
                                  : "var(--text-3)",
                            }}
                            title={
                              q?.bid != null && q?.ask != null
                                ? `Bid ${q.bid.toFixed(meta.decimals)} / Ask ${q.ask.toFixed(meta.decimals)}`
                                : undefined
                            }
                          >
                            {hasPrice && q.change !== null
                              ? `${isPos ? "+" : ""}${q.change.toFixed(meta.decimals)}`
                              : hasPrice && q.spreadPips != null
                                ? `${q.spreadPips.toFixed(1)}p`
                                : "—"}
                          </span>
                          <span
                            className="mono"
                            style={{
                              textAlign: "right",
                              color: hasPrice ? (isPos ? "#089981" : "#F23645") : "var(--text-3)",
                            }}
                          >
                            {hasPrice && q.changePct !== null
                              ? `${isPos ? "+" : ""}${q.changePct.toFixed(2)}%`
                              : "—"}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Active Symbol Footer Card */}
              <div
                style={{
                  padding: "10px 12px",
                  borderTop: "1px solid var(--border)",
                  background: "var(--surface-2, #f8fafc)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span className="btl-sym-dot" style={{ background: symMeta.badgeColor }}>
                      {symMeta.badgeCode.slice(0, 2)}
                    </span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 12.5 }}>{activeSymbol}</div>
                      <div style={{ fontSize: 10.5, color: "var(--text-3)" }}>
                        {symMeta.displayName} • {symMeta.assetClass}
                      </div>
                      {quotes[activeSymbol]?.bid != null && quotes[activeSymbol]?.ask != null && (
                        <div className="mono" style={{ fontSize: 10.5, color: "var(--text-2)", marginTop: 2 }}>
                          Bid {quotes[activeSymbol]!.bid!.toFixed(symMeta.decimals)} · Ask{" "}
                          {quotes[activeSymbol]!.ask!.toFixed(symMeta.decimals)}
                          {quotes[activeSymbol]!.spreadPips != null
                            ? ` (${quotes[activeSymbol]!.spreadPips!.toFixed(1)}p)`
                            : ""}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btl-btn-gradient"
                    onClick={() => onSelectTab("trade")}
                  >
                    Order
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ---------------- VIRTUAL EXECUTION & CALCULATOR TAB ---------------- */}
          {activeTab === "trade" && (
            <>
              <div className="btl-watchlist-head">
                <span>Virtual Backtest Execution</span>
                <button
                  type="button"
                  className="btl-tool-btn"
                  onClick={() => onSelectTab(null)}
                >
                  <PanelRightClose size={14} />
                </button>
              </div>

              <div className="btl-panel-scroll">
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--text-3)",
                    padding: "6px 8px",
                    borderRadius: 8,
                    background: "rgba(255, 61, 0, 0.06)",
                    border: "1px solid rgba(255, 61, 0, 0.16)",
                  }}
                >
                  Simulated paper trades on historical prices only — zero real broker orders.
                </div>

                {/* Buy / Sell Direction Toggle */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => onChangeDraftOrder({ ...draftOrder, direction: "BUY" })}
                    style={{
                      padding: "8px",
                      borderRadius: 8,
                      border: "1px solid",
                      fontWeight: 700,
                      fontSize: 12.5,
                      cursor: "pointer",
                      background:
                        draftOrder.direction === "BUY" ? "#089981" : "transparent",
                      color: draftOrder.direction === "BUY" ? "#fff" : "#089981",
                      borderColor: "#089981",
                    }}
                  >
                    BUY / LONG
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDraftOrder({ ...draftOrder, direction: "SELL" })}
                    style={{
                      padding: "8px",
                      borderRadius: 8,
                      border: "1px solid",
                      fontWeight: 700,
                      fontSize: 12.5,
                      cursor: "pointer",
                      background:
                        draftOrder.direction === "SELL" ? "#F23645" : "transparent",
                      color: draftOrder.direction === "SELL" ? "#fff" : "#F23645",
                      borderColor: "#F23645",
                    }}
                  >
                    SELL / SHORT
                  </button>
                </div>

                {/* Order Type */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {(["MARKET", "LIMIT"] as const).map((ot) => (
                    <button
                      key={ot}
                      type="button"
                      className={draftOrder.orderType === ot ? "btl-btn-gradient" : "btl-btn-outline"}
                      style={{ justifyContent: "center" }}
                      onClick={() => {
                        onChangeDraftOrder({
                          ...draftOrder,
                          orderType: ot,
                          entryPrice:
                            ot === "MARKET" && currentPrice
                              ? currentPrice.toFixed(symMeta.decimals)
                              : draftOrder.entryPrice,
                        });
                      }}
                    >
                      {ot}
                    </button>
                  ))}
                </div>

                {/* Account Balance & Risk % */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-3)" }}>
                      Account ($)
                    </label>
                    <input
                      type="number"
                      className="dfx-input mono"
                      value={accountBalance}
                      onChange={(e) => onChangeAccountBalance(Math.max(100, Number(e.target.value) || 10000))}
                      style={{ height: 32, fontSize: 12 }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-3)" }}>
                      Risk (%)
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.1"
                      max="100"
                      className="dfx-input mono"
                      value={riskPct}
                      onChange={(e) => onChangeRiskPct(Math.max(0.1, Number(e.target.value) || 1))}
                      style={{ height: 32, fontSize: 12 }}
                    />
                  </div>
                </div>

                {/* Entry, SL, TP Inputs */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--text-3)" }}>Entry Price</span>
                      {currentPrice !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeDraftOrder({
                              ...draftOrder,
                              entryPrice: currentPrice.toFixed(symMeta.decimals),
                            })
                          }
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "#FF3D00",
                            fontSize: 10.5,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Use Candle ({currentPrice.toFixed(symMeta.decimals)})
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      step="any"
                      className="dfx-input mono"
                      value={draftOrder.entryPrice}
                      onChange={(e) =>
                        onChangeDraftOrder({ ...draftOrder, entryPrice: e.target.value })
                      }
                      style={{ height: 32, fontSize: 12 }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    <div>
                      <label style={{ fontSize: 10.5, fontWeight: 600, color: "#F23645" }}>
                        Stop Loss ({sizing.slPips}p)
                      </label>
                      <input
                        type="number"
                        step="any"
                        className="dfx-input mono"
                        value={draftOrder.stopLoss}
                        onChange={(e) =>
                          onChangeDraftOrder({ ...draftOrder, stopLoss: e.target.value })
                        }
                        style={{ height: 32, fontSize: 12 }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 10.5, fontWeight: 600, color: "#089981" }}>
                        Take Profit ({sizing.tpPips}p)
                      </label>
                      <input
                        type="number"
                        step="any"
                        className="dfx-input mono"
                        value={draftOrder.takeProfit}
                        onChange={(e) =>
                          onChangeDraftOrder({ ...draftOrder, takeProfit: e.target.value })
                        }
                        style={{ height: 32, fontSize: 12 }}
                      />
                    </div>
                  </div>
                </div>

                {/* Live Pip & Position Size Summary */}
                <div className="btl-stat-mini-grid">
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Position Size</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {sizing.lotSize} Lots
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Risk / Reward</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      1 : {sizing.rrRatio}
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Risk Amount</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: "#F23645" }}>
                      -${sizing.riskAmount.toFixed(2)}
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Target Reward</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: "#089981" }}>
                      +${sizing.rewardAmount.toFixed(2)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btl-btn-gradient"
                  style={{ width: "100%", justifyContent: "center", padding: "9px 12px" }}
                  disabled={!currentPrice && !draftOrder.entryPrice}
                  onClick={onPlaceVirtualOrder}
                >
                  <CheckCircle2 size={15} />
                  <span>
                    Execute Virtual {draftOrder.direction} ({draftOrder.orderType})
                  </span>
                </button>

                {/* Active Open / Pending Virtual Positions */}
                {openTrades.length > 0 && (
                  <div style={{ marginTop: 4 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
                      Active Virtual Trades ({openTrades.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {openTrades.map((t) => (
                        <div key={t.id} className="btl-stat-mini">
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <strong style={{ fontSize: 11.5 }}>
                              {t.symbol} · {t.direction} ({t.status})
                            </strong>
                            <span
                              className="mono"
                              style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                color: t.pnl >= 0 ? "#089981" : "#F23645",
                              }}
                            >
                              {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                            </span>
                          </div>
                          <div
                            className="mono"
                            style={{ fontSize: 10, color: "var(--text-3)", margin: "4px 0" }}
                          >
                            E: {t.entryPrice} | SL: {t.stopLoss} | TP: {t.takeProfit}
                          </div>
                          <div style={{ display: "flex", gap: 4 }}>
                            {t.status === "OPEN" && (
                              <button
                                type="button"
                                className="btl-btn-outline"
                                style={{ fontSize: 10.5, padding: "3px 7px" }}
                                onClick={() => onCloseTradeManually(t.id)}
                              >
                                Close Now
                              </button>
                            )}
                            <button
                              type="button"
                              className="btl-tool-btn"
                              style={{ color: "#F23645", padding: "3px 6px" }}
                              onClick={() => onDeleteVirtualTrade(t.id)}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ---------------- BACKTEST STATISTICS & HISTORY TAB ---------------- */}
          {activeTab === "stats" && (
            <>
              <div className="btl-watchlist-head">
                <span>Backtest Performance</span>
                <button
                  type="button"
                  className="btl-tool-btn"
                  onClick={() => onSelectTab(null)}
                >
                  <PanelRightClose size={14} />
                </button>
              </div>

              <div className="btl-panel-scroll">
                <div className="btl-stat-mini-grid">
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Current Balance</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      ${stats.currentBalance.toLocaleString()}
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Total P&amp;L</div>
                    <div
                      className="mono"
                      style={{
                        fontWeight: 700,
                        fontSize: 13,
                        color: stats.totalPnl >= 0 ? "#089981" : "#F23645",
                      }}
                    >
                      {stats.totalPnl >= 0 ? "+" : ""}${stats.totalPnl.toFixed(2)}
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Win Rate</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {stats.winRate}%
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Avg Risk/Reward</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      1 : {stats.avgRR}
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Total Trades</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {stats.totalTrades} ({stats.winningTrades}W / {stats.losingTrades}L)
                    </div>
                  </div>
                  <div className="btl-stat-mini">
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Max Drawdown</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: "#F23645" }}>
                      -${stats.maxDrawdown.toFixed(2)} ({stats.maxDrawdownPct.toFixed(1)}%)
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700 }}>
                    Virtual Trade History ({closedTrades.length})
                  </span>
                  {virtualTrades.length > 0 && (
                    <button
                      type="button"
                      className="btl-tool-btn"
                      style={{ color: "#F23645", fontSize: 11 }}
                      onClick={() => {
                        if (window.confirm("Clear all virtual Backtest Live history and reset balance?")) {
                          onResetVirtualAccount();
                        }
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                {closedTrades.length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-3)", padding: "12px 4px" }}>
                    No closed virtual trades yet. Execute trades during Bar Replay or live market stepping to record performance metrics.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {closedTrades.map((t) => (
                      <div key={t.id} className="btl-stat-mini">
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <strong style={{ fontSize: 11.5 }}>
                            {t.symbol} · {t.direction} ({t.exitReason})
                          </strong>
                          <span
                            className="mono"
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: t.pnl >= 0 ? "#089981" : "#F23645",
                            }}
                          >
                            {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: 10, color: "var(--text-3)" }}>
                          R:R 1:{t.rrRatio} · {new Date((t.closeTime ?? t.openTime) * 1000).toISOString().slice(0, 16).replace("T", " ")}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      )}

      {/* Far-Right Icon Rail */}
      <div className="btl-right-rail" aria-label="Right Workspace Panels">
        <button
          type="button"
          className={`btl-rail-btn ${activeTab === "watchlist" ? "active" : ""}`}
          onClick={() => onSelectTab(activeTab === "watchlist" ? null : "watchlist")}
          title="Watchlist"
        >
          <ListOrdered size={17} />
        </button>
        <button
          type="button"
          className={`btl-rail-btn ${activeTab === "trade" ? "active" : ""}`}
          onClick={() => onSelectTab(activeTab === "trade" ? null : "trade")}
          title="Virtual Order Ticket & Position Calculator"
        >
          <TrendingUp size={17} />
        </button>
        <button
          type="button"
          className={`btl-rail-btn ${activeTab === "stats" ? "active" : ""}`}
          onClick={() => onSelectTab(activeTab === "stats" ? null : "stats")}
          title="Backtest Performance Statistics"
        >
          <BarChart2 size={17} />
        </button>
      </div>
    </>
  );
}
