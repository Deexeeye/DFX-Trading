import { useEffect, useMemo, useState } from "react";
import { Calendar, Copy, Download, Trash2, Upload, X } from "lucide-react";
import { REPLAY_SPEEDS, type CandleBar, type ReplaySpeed, type VirtualTrade } from "@/components/dfx/backtest-live/types";
import { computeBacktestStats } from "@/components/dfx/backtest-live/storage";
import { evaluateCustomStudyExpression } from "@/lib/superchart/indicators-engine";
import { runHistoricalStrategyTest, type StrategyPresetId } from "@/lib/superchart/strategy-tester";
import {
  getSuperchartSymbolInfo,
  type SuperchartBottomTab,
  type SuperchartDrawing,
  type SuperchartPreferences,
  type SuperchartTimeframe,
} from "./types";

interface SuperchartBottomPanelProps {
  activeTab: SuperchartBottomTab | null;
  onSelectTab: (tab: SuperchartBottomTab | null) => void;
  symbol: string;
  timeframe: SuperchartTimeframe;
  allCandles: CandleBar[];
  visibleCandles: CandleBar[];
  providerLabel: string;
  earliestAvailableDate: string | null;
  loadingHistory: boolean;
  onLoadEarlierHistory: () => void;
  onSelectRangePreset: (preset: "1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "All") => void;
  onOpenGoToDate: () => void;
  prefs: SuperchartPreferences;
  onUpdatePrefs: (patch: Partial<SuperchartPreferences>) => void;
  onScrollToTime: (sec: number) => void;
  // Replay controls
  replayActive: boolean;
  replaySelecting: boolean;
  replayPlaying: boolean;
  replaySpeed: ReplaySpeed;
  replayIndex: number;
  onToggleReplay: () => void;
  onToggleReplaySelecting: () => void;
  onToggleReplayPlay: () => void;
  onStepReplay: (delta: number) => void;
  onScrubReplay: (idx: number) => void;
  onChangeReplaySpeed: (spd: ReplaySpeed) => void;
  onJumpReplayDate: (isoDate: string) => void;
  onSaveReplayState: () => void;
  // Paper trading
  virtualTrades: VirtualTrade[];
  accountBalance: number;
  onClosePaperTrade: (id: string) => void;
  onDeletePaperTrade: (id: string) => void;
  onResetPaperAccount: () => void;
  // Script Formula Expression Engine
  customStudyExpr: string | null;
  onApplyCustomStudy: (expr: string | null) => void;
  // Selected Drawing
  selectedDrawing: SuperchartDrawing | null;
  onUpdateDrawing: (d: SuperchartDrawing) => void;
  onDeleteDrawing: (id: string) => void;
  onDuplicateDrawing: (d: SuperchartDrawing) => void;
  // Export / Import
  onExportCsv: () => void;
  onExportJson: () => void;
  onOpenImportModal: () => void;
}

const RANGE_BUTTONS: ("1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "All")[] = [
  "1D",
  "5D",
  "1M",
  "3M",
  "6M",
  "YTD",
  "1Y",
  "5Y",
  "All",
];

const BOTTOM_TABS: { id: SuperchartBottomTab; label: string }[] = [
  { id: "strategyTester", label: "Strategy Tester" },
  { id: "tradingPanel", label: "Paper Trading" },
  { id: "scriptEditor", label: "Formula Study Engine" },
  { id: "replayConsole", label: "Bar Replay" },
  { id: "objectInfo", label: "Object Inspector" },
  { id: "dataExport", label: "Data Table & Export" },
];

export function SuperchartBottomPanel(props: SuperchartBottomPanelProps) {
  const symInfo = useMemo(() => getSuperchartSymbolInfo(props.symbol), [props.symbol]);
  const [clockText, setClockText] = useState("");
  const [activeRange, setActiveRange] = useState<string>("");

  // Strategy Tester state
  const [strategyId, setStrategyId] = useState<StrategyPresetId>("ema_cross");
  const [stratCap, setStratCap] = useState("10000");
  const [stratPosPct, setStratPosPct] = useState("10");

  // Formula Study state
  const [formulaDraft, setFormulaDraft] = useState(props.customStudyExpr || "ema(close, 21)");

  // Replay jump date input
  const [replayDateDraft, setReplayDateDraft] = useState("2024-01-01");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      try {
        if (props.prefs.timezone === "UTC") {
          setClockText(now.toISOString().slice(11, 19) + " UTC");
        } else if (props.prefs.timezone === "UTC+3") {
          const d3 = new Date(now.getTime() + 3 * 3600 * 1000);
          setClockText(d3.toISOString().slice(11, 19) + " UTC+3");
        } else {
          const fmt = new Intl.DateTimeFormat("en-GB", {
            timeZone: props.prefs.timezone,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          }).format(now);
          setClockText(`${fmt} ${props.prefs.timezone.split("/").pop()}`);
        }
      } catch {
        setClockText(now.toISOString().slice(11, 19) + " UTC");
      }
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, [props.prefs.timezone]);

  const stratReport = useMemo(
    () =>
      runHistoricalStrategyTest({
        candles: props.visibleCandles,
        strategyId,
        initialCapital: Math.max(100, Number(stratCap) || 10000),
        positionPct: Math.min(100, Math.max(1, Number(stratPosPct) || 10)),
      }),
    [props.visibleCandles, strategyId, stratCap, stratPosPct],
  );

  const paperStats = useMemo(
    () => computeBacktestStats(props.virtualTrades, props.accountBalance),
    [props.virtualTrades, props.accountBalance],
  );

  const formulaValidation = useMemo(
    () => evaluateCustomStudyExpression(formulaDraft, props.visibleCandles),
    [formulaDraft, props.visibleCandles],
  );

  const currentReplayBar = props.allCandles[props.replayIndex] ?? null;

  return (
    <div className="tvsc-bottom-panel">
      {/* TRADINGVIEW-STYLE BOTTOM RANGE STRIP & SCALE CONTROLS */}
      <div className="tvsc-range-strip">
        <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
          {RANGE_BUTTONS.map((r) => (
            <button
              key={r}
              type="button"
              className={`tvsc-btn ${activeRange === r ? "active" : ""}`}
              style={{ height: 22, padding: "0 7px", fontSize: 11.5 }}
              onClick={() => {
                setActiveRange(r);
                props.onSelectRangePreset(r);
              }}
            >
              {r}
            </button>
          ))}
          <div className="tvsc-sep" style={{ height: 14 }} />
          <button
            type="button"
            className="tvsc-btn"
            style={{ height: 22, padding: "0 6px" }}
            title="Go to specific date"
            onClick={props.onOpenGoToDate}
          >
            <Calendar size={13} />
          </button>
          <button
            type="button"
            className="tvsc-btn"
            style={{ height: 22, padding: "0 8px", fontSize: 11 }}
            disabled={props.loadingHistory}
            onClick={props.onLoadEarlierHistory}
            title="Fetch earlier historical chunk backwards toward earliest verified date"
          >
            {props.loadingHistory ? "Loading..." : "Load Earlier Bars"}
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 11, color: "var(--tv-text-muted)", fontFamily: "monospace" }}>
            {clockText}
          </span>
          <select
            className="tvsc-btn"
            style={{
              height: 22,
              fontSize: 11,
              background: "var(--tv-bg)",
              border: "1px solid var(--tv-border)",
              padding: "0 4px",
            }}
            value={props.prefs.timezone === "UTC+3" ? "Africa/Nairobi" : props.prefs.timezone}
            onChange={(e) => props.onUpdatePrefs({ timezone: e.target.value })}
            aria-label="Chart Timezone"
          >
            <option value="Africa/Nairobi">(UTC+3) Nairobi</option>
            <option value="UTC">(UTC) UTC</option>
            <option value="America/New_York">(UTC-5) New York</option>
            <option value="Europe/London">(UTC+0) London</option>
            <option value="Europe/Berlin">(UTC+1) Berlin</option>
            <option value="Asia/Dubai">(UTC+4) Dubai</option>
            <option value="Asia/Singapore">(UTC+8) Singapore</option>
            <option value="Asia/Tokyo">(UTC+9) Tokyo</option>
            <option value="Australia/Sydney">(UTC+10) Sydney</option>
          </select>
          <div className="tvsc-sep" style={{ height: 14 }} />
          <button
            type="button"
            className={`tvsc-btn ${props.prefs.priceScaleMode === "percentage" ? "active" : ""}`}
            style={{ height: 22, padding: "0 6px", fontSize: 11 }}
            onClick={() =>
              props.onUpdatePrefs({
                priceScaleMode: props.prefs.priceScaleMode === "percentage" ? "normal" : "percentage",
              })
            }
            title="Toggle Percentage Scale"
          >
            %
          </button>
          <button
            type="button"
            className={`tvsc-btn ${props.prefs.priceScaleMode === "logarithmic" ? "active" : ""}`}
            style={{ height: 22, padding: "0 6px", fontSize: 11 }}
            onClick={() =>
              props.onUpdatePrefs({
                priceScaleMode: props.prefs.priceScaleMode === "logarithmic" ? "normal" : "logarithmic",
              })
            }
            title="Toggle Logarithmic Scale"
          >
            log
          </button>
          <button
            type="button"
            className={`tvsc-btn ${props.prefs.autoScale ? "active" : ""}`}
            style={{ height: 22, padding: "0 6px", fontSize: 11 }}
            onClick={() => props.onUpdatePrefs({ autoScale: !props.prefs.autoScale })}
            title="Toggle Auto Price Scale"
          >
            auto
          </button>
        </div>
      </div>

      {/* BOTTOM TABS HEADER BAR */}
      <div className="tvsc-bottom-tabs">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {BOTTOM_TABS.map((t) => {
            const active = props.activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`tvsc-btn ${active ? "active" : ""}`}
                style={{ height: 26, fontSize: 12 }}
                onClick={() => props.onSelectTab(active ? null : t.id)}
              >
                {t.label}
                {t.id === "replayConsole" && props.replayActive && (
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: "var(--tv-accent)",
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {props.activeTab !== null && (
          <button
            type="button"
            className="tvsc-btn"
            style={{ height: 24, padding: "0 6px" }}
            onClick={() => props.onSelectTab(null)}
            title="Collapse bottom panel"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* EXPANDED DRAWER BODY */}
      {props.activeTab !== null && (
        <div className="tvsc-bottom-content">
          {/* ---------------- STRATEGY TESTER ---------------- */}
          {props.activeTab === "strategyTester" && (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <select
                  className="tvsc-input"
                  style={{ width: 240 }}
                  value={strategyId}
                  onChange={(e) => setStrategyId(e.target.value as StrategyPresetId)}
                >
                  <option value="ema_cross">EMA (9 / 21) Trend Crossover</option>
                  <option value="rsi_mean_reversion">RSI (14) 30/70 Mean Reversion</option>
                  <option value="supertrend_trend">ATR Supertrend Breakout</option>
                  <option value="bb_breakout">Bollinger (20, 2) Mean Cross</option>
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5 }}>
                  Capital ($)
                  <input
                    type="number"
                    className="tvsc-input"
                    style={{ width: 90 }}
                    value={stratCap}
                    onChange={(e) => setStratCap(e.target.value)}
                  />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5 }}>
                  Size (%)
                  <input
                    type="number"
                    className="tvsc-input"
                    style={{ width: 65 }}
                    value={stratPosPct}
                    onChange={(e) => setStratPosPct(e.target.value)}
                  />
                </label>
                <span style={{ fontSize: 11, color: "var(--tv-text-muted)" }}>
                  Evaluated deterministically over {props.visibleCandles.length} visible bars{props.replayActive ? " (Replay-safe: zero future lookahead)" : ""}.
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: 8 }}>
                <MetricBox
                  label="Net Profit"
                  value={`${stratReport.netProfit >= 0 ? "+" : ""}$${stratReport.netProfit.toFixed(2)} (${stratReport.netProfitPct.toFixed(2)}%)`}
                  tone={stratReport.netProfit >= 0 ? "bull" : "bear"}
                />
                <MetricBox label="Total Closed Trades" value={String(stratReport.totalTrades)} />
                <MetricBox
                  label="Percent Profitable"
                  value={`${stratReport.winRate.toFixed(1)}% (${stratReport.winningTrades}W / ${stratReport.losingTrades}L)`}
                />
                <MetricBox label="Profit Factor" value={String(stratReport.profitFactor)} />
                <MetricBox
                  label="Max Drawdown"
                  value={`$${stratReport.maxDrawdown.toFixed(2)} (${stratReport.maxDrawdownPct.toFixed(2)}%)`}
                  tone="bear"
                />
              </div>

              {stratReport.trades.length > 0 && (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "var(--tv-text-muted)", borderBottom: "1px solid var(--tv-border)" }}>
                      <th style={{ padding: "4px 6px" }}>Side</th>
                      <th>Entry Time</th>
                      <th>Entry</th>
                      <th>Exit</th>
                      <th style={{ textAlign: "right" }}>P&amp;L ($)</th>
                      <th style={{ textAlign: "right" }}>%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stratReport.trades.slice(0, 40).map((t) => (
                      <tr
                        key={t.id}
                        style={{ borderBottom: "1px solid rgba(128,134,149,0.12)", cursor: "pointer" }}
                        onClick={() => props.onScrollToTime(t.entryTime)}
                      >
                        <td style={{ padding: "4px 6px", fontWeight: 700, color: t.side === "LONG" ? "var(--tv-bull)" : "var(--tv-bear)" }}>
                          {t.side}
                        </td>
                        <td>{new Date(t.entryTime * 1000).toISOString().replace("T", " ").slice(0, 16)}</td>
                        <td style={{ fontFamily: "monospace" }}>{t.entryPrice.toFixed(symInfo.decimals)}</td>
                        <td style={{ fontFamily: "monospace" }}>{t.exitPrice.toFixed(symInfo.decimals)}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace", color: t.pnlUsd >= 0 ? "var(--tv-bull)" : "var(--tv-bear)" }}>
                          {t.pnlUsd >= 0 ? "+" : ""}${t.pnlUsd.toFixed(2)}
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{t.pnlPct.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* ---------------- PAPER TRADING PANEL ---------------- */}
          {props.activeTab === "tradingPanel" && (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", gap: 12, fontSize: 12 }}>
                  <span>Balance: <strong>${paperStats.currentBalance.toLocaleString()}</strong></span>
                  <span>
                    Realized P&amp;L:{" "}
                    <strong style={{ color: paperStats.totalPnl >= 0 ? "var(--tv-bull)" : "var(--tv-bear)" }}>
                      {paperStats.totalPnl >= 0 ? "+" : ""}${paperStats.totalPnl.toFixed(2)}
                    </strong>
                  </span>
                  <span>Win Rate: <strong>{paperStats.winRate}%</strong></span>
                </div>
                <button type="button" className="tvsc-btn-outline" onClick={props.onResetPaperAccount}>
                  Reset Paper Account
                </button>
              </div>

              {props.virtualTrades.length === 0 ? (
                <div style={{ color: "var(--tv-text-muted)" }}>
                  No paper positions yet. Open the Trading panel on the right sidebar to place Market or Limit paper orders.
                </div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "var(--tv-text-muted)", borderBottom: "1px solid var(--tv-border)" }}>
                      <th style={{ padding: "4px 6px" }}>Symbol</th>
                      <th>Side</th>
                      <th>Status</th>
                      <th>Entry</th>
                      <th>SL</th>
                      <th>TP</th>
                      <th style={{ textAlign: "right" }}>P&amp;L</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {props.virtualTrades.map((vt) => (
                      <tr key={vt.id} style={{ borderBottom: "1px solid rgba(128,134,149,0.12)" }}>
                        <td style={{ padding: "4px 6px", fontWeight: 700 }}>{vt.symbol}</td>
                        <td style={{ color: vt.direction === "BUY" ? "var(--tv-bull)" : "var(--tv-bear)", fontWeight: 600 }}>
                          {vt.direction} ({vt.lotSize})
                        </td>
                        <td>{vt.status}</td>
                        <td style={{ fontFamily: "monospace" }}>{vt.entryPrice}</td>
                        <td style={{ fontFamily: "monospace" }}>{vt.stopLoss}</td>
                        <td style={{ fontFamily: "monospace" }}>{vt.takeProfit}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace", color: vt.pnl >= 0 ? "var(--tv-bull)" : "var(--tv-bear)" }}>
                          {vt.pnl >= 0 ? "+" : ""}${vt.pnl.toFixed(2)}
                        </td>
                        <td style={{ textAlign: "right", display: "flex", justifyContent: "flex-end", gap: 4, padding: 3 }}>
                          {vt.status !== "CLOSED" && (
                            <button
                              type="button"
                              className="tvsc-btn-outline"
                              style={{ height: 21, fontSize: 11 }}
                              onClick={() => props.onClosePaperTrade(vt.id)}
                            >
                              Close
                            </button>
                          )}
                          <button
                            type="button"
                            className="tvsc-btn"
                            style={{ height: 21, padding: "0 5px" }}
                            onClick={() => props.onDeletePaperTrade(vt.id)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* ---------------- DFX FORMULA STUDY ENGINE ---------------- */}
          {props.activeTab === "scriptEditor" && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <div>
                  <strong>DFX Study Formula Engine</strong>{" "}
                  <span style={{ fontSize: 11, color: "var(--tv-text-muted)" }}>
                    (Independent math expression evaluator — not TradingView Pine Script)
                  </span>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {["ema(close, 21)", "(high + low) / 2", "sma(close, 50) - sma(close, 200)", "highest(high, 20)"].map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="tvsc-btn-outline"
                        style={{ height: 22, fontSize: 10.5 }}
                        onClick={() => setFormulaDraft(preset)}
                      >
                        {preset}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  className="tvsc-input"
                  style={{ fontFamily: "monospace" }}
                  value={formulaDraft}
                  onChange={(e) => setFormulaDraft(e.target.value)}
                  placeholder="Example: ema(close, 21) + sma(close, 50)"
                />
                <button
                  type="button"
                  className="tvsc-btn-primary"
                  disabled={!formulaValidation.ok}
                  onClick={() => props.onApplyCustomStudy(formulaDraft.trim())}
                >
                  Plot Formula on Chart
                </button>
                {props.customStudyExpr && (
                  <button
                    type="button"
                    className="tvsc-btn-outline"
                    onClick={() => props.onApplyCustomStudy(null)}
                  >
                    Clear Plot
                  </button>
                )}
              </div>

              <div style={{ fontSize: 11.5, color: formulaValidation.ok ? "var(--tv-bull)" : "var(--tv-bear)" }}>
                {formulaValidation.ok
                  ? `Valid formula: computed ${formulaValidation.values.length} non-null plot points. Functions: sma, ema, wma, rsi, highest, lowest. Series: open, high, low, close, volume.`
                  : `Syntax check: ${formulaValidation.error}`}
              </div>
            </div>
          )}

          {/* ---------------- BAR REPLAY CONSOLE ---------------- */}
          {props.activeTab === "replayConsole" && (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={props.replayActive ? "tvsc-btn-primary" : "tvsc-btn-outline"}
                    onClick={props.onToggleReplay}
                  >
                    {props.replayActive ? "Exit Replay" : "Activate Replay"}
                  </button>
                  <button
                    type="button"
                    className={props.replaySelecting ? "tvsc-btn active" : "tvsc-btn-outline"}
                    onClick={props.onToggleReplaySelecting}
                  >
                    {props.replaySelecting ? "Click Any Candle on Chart..." : "Pick Start Candle"}
                  </button>
                  <button
                    type="button"
                    className="tvsc-btn-outline"
                    disabled={!props.replayActive || props.replayIndex <= 1}
                    onClick={() => props.onStepReplay(-1)}
                    title="Step Back 1 Candle"
                  >
                    Step -1
                  </button>
                  <button
                    type="button"
                    className="tvsc-btn-primary"
                    disabled={!props.replayActive}
                    onClick={props.onToggleReplayPlay}
                  >
                    {props.replayPlaying ? "Pause" : "Play"}
                  </button>
                  <button
                    type="button"
                    className="tvsc-btn-outline"
                    disabled={!props.replayActive || props.replayIndex >= props.allCandles.length - 1}
                    onClick={() => props.onStepReplay(1)}
                    title="Step Forward 1 Candle"
                  >
                    Step +1
                  </button>
                  <select
                    className="tvsc-input"
                    style={{ width: 82 }}
                    value={props.replaySpeed}
                    onChange={(e) => props.onChangeReplaySpeed(Number(e.target.value) as ReplaySpeed)}
                  >
                    {REPLAY_SPEEDS.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}x
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="date"
                    className="tvsc-input"
                    style={{ width: 140 }}
                    value={replayDateDraft}
                    onChange={(e) => setReplayDateDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    className="tvsc-btn-outline"
                    onClick={() => props.onJumpReplayDate(replayDateDraft)}
                  >
                    Start From Date
                  </button>
                  <button type="button" className="tvsc-btn-outline" onClick={props.onSaveReplayState}>
                    Save Replay Position
                  </button>
                </div>
              </div>

              {props.allCandles.length > 0 && (
                <div style={{ display: "grid", gap: 4 }}>
                  <input
                    type="range"
                    min={Math.min(5, props.allCandles.length - 1)}
                    max={Math.max(0, props.allCandles.length - 1)}
                    value={Math.min(props.replayIndex, props.allCandles.length - 1)}
                    disabled={!props.replayActive}
                    onChange={(e) => props.onScrubReplay(Number(e.target.value))}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--tv-text-muted)" }}>
                    <span>
                      Current Bar: {currentReplayBar ? new Date(currentReplayBar.time * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "—"}
                    </span>
                    <span>
                      {props.replayActive
                        ? `Revealed ${props.replayIndex + 1} / ${props.allCandles.length} bars (future bars strictly hidden)`
                        : "Replay inactive — live mode"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------------- OBJECT INSPECTOR ---------------- */}
          {props.activeTab === "objectInfo" && (
            <div>
              {!props.selectedDrawing ? (
                <div style={{ color: "var(--tv-text-muted)" }}>
                  Select any drawing on the chart to customize color, line thickness, style, opacity, label text, or lock status.
                </div>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                  <strong style={{ textTransform: "uppercase" }}>{props.selectedDrawing.toolType}</strong>
                  <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    Color
                    <input
                      type="color"
                      value={props.selectedDrawing.style.color}
                      onChange={(e) =>
                        props.onUpdateDrawing({
                          ...props.selectedDrawing!,
                          style: { ...props.selectedDrawing!.style, color: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    Width
                    <select
                      className="tvsc-input"
                      style={{ width: 65 }}
                      value={props.selectedDrawing.style.lineWidth}
                      onChange={(e) =>
                        props.onUpdateDrawing({
                          ...props.selectedDrawing!,
                          style: { ...props.selectedDrawing!.style, lineWidth: Number(e.target.value) },
                        })
                      }
                    >
                      {[1, 2, 3, 4].map((w) => (
                        <option key={w} value={w}>
                          {w}px
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    Style
                    <select
                      className="tvsc-input"
                      style={{ width: 92 }}
                      value={props.selectedDrawing.style.lineStyle}
                      onChange={(e) =>
                        props.onUpdateDrawing({
                          ...props.selectedDrawing!,
                          style: {
                            ...props.selectedDrawing!.style,
                            lineStyle: e.target.value as "solid" | "dashed" | "dotted",
                          },
                        })
                      }
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                    </select>
                  </label>
                  <input
                    className="tvsc-input"
                    style={{ width: 170 }}
                    placeholder="Annotation / label text"
                    value={props.selectedDrawing.style.text ?? ""}
                    onChange={(e) =>
                      props.onUpdateDrawing({
                        ...props.selectedDrawing!,
                        style: { ...props.selectedDrawing!.style, text: e.target.value },
                      })
                    }
                  />
                  <button
                    type="button"
                    className="tvsc-btn-outline"
                    onClick={() => props.onDuplicateDrawing(props.selectedDrawing!)}
                  >
                    <Copy size={12} /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="tvsc-btn-outline"
                    onClick={() => props.onDeleteDrawing(props.selectedDrawing!.id)}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ---------------- DATA TABLE & EXPORT ---------------- */}
          {props.activeTab === "dataExport" && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div style={{ fontSize: 11.5, color: "var(--tv-text-muted)" }}>
                  Provider: <strong>{props.providerLabel}</strong> • Loaded Bars: <strong>{props.visibleCandles.length}</strong> • Earliest Verified:{" "}
                  <strong>{props.earliestAvailableDate ?? symInfo.earliestVerifiedDate}</strong>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="tvsc-btn-outline" onClick={props.onOpenImportModal}>
                    <Upload size={12} /> Upload CSV / JSON
                  </button>
                  <button type="button" className="tvsc-btn-outline" onClick={props.onExportCsv}>
                    <Download size={12} /> Export CSV
                  </button>
                  <button type="button" className="tvsc-btn-outline" onClick={props.onExportJson}>
                    <Download size={12} /> Export JSON
                  </button>
                </div>
              </div>

              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                <thead>
                  <tr style={{ textAlign: "left", color: "var(--tv-text-muted)", borderBottom: "1px solid var(--tv-border)" }}>
                    <th style={{ padding: "3px 6px" }}>Timestamp (UTC)</th>
                    <th style={{ textAlign: "right" }}>Open</th>
                    <th style={{ textAlign: "right" }}>High</th>
                    <th style={{ textAlign: "right" }}>Low</th>
                    <th style={{ textAlign: "right" }}>Close</th>
                    <th style={{ textAlign: "right" }}>Volume</th>
                  </tr>
                </thead>
                <tbody>
                  {props.visibleCandles
                    .slice(-25)
                    .reverse()
                    .map((b) => (
                      <tr key={b.time} style={{ borderBottom: "1px solid rgba(128,134,149,0.1)" }}>
                        <td style={{ padding: "3px 6px", fontFamily: "monospace" }}>
                          {new Date(b.time * 1000).toISOString().replace("T", " ").slice(0, 19)}
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.open.toFixed(symInfo.decimals)}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.high.toFixed(symInfo.decimals)}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.low.toFixed(symInfo.decimals)}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.close.toFixed(symInfo.decimals)}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.volume?.toLocaleString() ?? "—"}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MetricBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "bull" | "bear";
}) {
  return (
    <div className="tvsc-card">
      <div style={{ fontSize: 10.5, color: "var(--tv-text-muted)" }}>{label}</div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          marginTop: 2,
          color: tone === "bull" ? "var(--tv-bull)" : tone === "bear" ? "var(--tv-bear)" : "var(--tv-text)",
        }}
      >
        {value}
      </div>
    </div>
  );
}
