import { useState } from "react";
import {
  Search,
  Plus,
  CandlestickChart,
  Activity,
  Rewind,
  Undo2,
  Redo2,
  Settings,
  Columns2,
  Maximize2,
  Minimize2,
  Save,
  Database,
  TrendingUp,
  ChevronDown,
  Camera,
  Loader2,
  AlertCircle,
} from "lucide-react";
import type { StreamConnectionStatus } from "@/lib/superchart/streaming";
import {
  ALL_TIMEFRAMES,
  resolveSymbolMeta,
  type ChartSeriesType,
  type Timeframe,
} from "./types";

interface TopToolbarProps {
  symbol: string;
  onOpenSymbolSearch: () => void;
  onOpenAddSymbol: () => void;
  timeframe: Timeframe;
  onSelectTimeframe: (tf: Timeframe) => void;
  seriesType: ChartSeriesType;
  onSelectSeriesType: (t: ChartSeriesType) => void;
  activeIndicatorsCount: number;
  onOpenIndicators: () => void;
  replayActive: boolean;
  onToggleReplay: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  splitLayout: "single" | "dual";
  onToggleSplitLayout: () => void;
  secondaryTimeframe: Timeframe;
  onSelectSecondaryTimeframe: (tf: Timeframe) => void;
  layoutName: string;
  onSaveLayout: () => void;
  onOpenSettings: () => void;
  onOpenDataFeed: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onCaptureSnapshot: () => void;
  rightPanelTab: "watchlist" | "trade" | "stats" | null;
  onToggleTradePanel: () => void;
  providerStatusLabel: string;
  streamStatus?: StreamConnectionStatus;
  streamError?: string | null;
  loadingCandles?: boolean;
  tradeable?: boolean;
}

const SERIES_TYPES: { id: ChartSeriesType; label: string }[] = [
  { id: "candlestick", label: "Candles" },
  { id: "hollow", label: "Hollow Candles" },
  { id: "bar", label: "Bars (OHLC)" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "baseline", label: "Baseline" },
];

export function TopToolbar({
  symbol,
  onOpenSymbolSearch,
  onOpenAddSymbol,
  timeframe,
  onSelectTimeframe,
  seriesType,
  onSelectSeriesType,
  activeIndicatorsCount,
  onOpenIndicators,
  replayActive,
  onToggleReplay,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  splitLayout,
  onToggleSplitLayout,
  secondaryTimeframe,
  onSelectSecondaryTimeframe,
  layoutName,
  onSaveLayout,
  onOpenSettings,
  onOpenDataFeed,
  isFullscreen,
  onToggleFullscreen,
  onCaptureSnapshot,
  rightPanelTab,
  onToggleTradePanel,
  providerStatusLabel,
  streamStatus = "disconnected",
  streamError,
  loadingCandles,
  tradeable,
}: TopToolbarProps) {
  const [chartTypeMenuPos, setChartTypeMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [moreMenuPos, setMoreMenuPos] = useState<{ top: number; right: number } | null>(null);
  const symMeta = resolveSymbolMeta(symbol);
  const statusColor = replayActive
    ? "#2962FF"
    : streamStatus === "connected"
      ? tradeable === false
        ? "#F59E0B"
        : "#089981"
      : streamStatus === "connecting" || streamStatus === "reconnecting"
        ? "#F59E0B"
        : streamStatus === "error"
          ? "#F23645"
          : "#94a3b8";
  const statusText = replayActive
    ? "Replay"
    : streamStatus === "connected"
      ? tradeable === false
        ? "Closed"
        : "Live"
      : streamStatus === "connecting"
        ? "Connecting"
        : streamStatus === "reconnecting"
          ? "Reconnecting"
          : streamStatus === "error"
            ? "Error"
            : "Offline";

  return (
    <header className="btl-topbar">
      {/* Left Cluster: Symbol + Timeframes + Candle Type + Indicators + Replay */}
      <div className="btl-top-group">
        <button
          type="button"
          className="btl-symbol-btn"
          onClick={onOpenSymbolSearch}
          title="Search & switch market symbol"
        >
          <span className="btl-sym-dot" style={{ background: symMeta.badgeColor }}>
            {symMeta.badgeCode.slice(0, 2)}
          </span>
          <span>{symbol}</span>
          <Search size={13} style={{ color: "var(--text-3)" }} />
        </button>

        <button
          type="button"
          className="btl-tool-btn"
          onClick={onOpenAddSymbol}
          title="Add symbol to watchlist"
          aria-label="Add symbol"
        >
          <Plus size={15} />
        </button>

        <div className="btl-divider-v" />

        {/* All 14 exact timeframes (45s to M) */}
        <div className="btl-tf-strip" role="group" aria-label="Chart timeframes">
          {ALL_TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              className={`btl-tf-btn ${timeframe === tf.id ? "active" : ""}`}
              onClick={() => onSelectTimeframe(tf.id)}
              title={tf.label}
            >
              {tf.shortLabel}
            </button>
          ))}
        </div>

        <div className="btl-divider-v" />

        {/* Chart Type Selector */}
        <div style={{ position: "relative" }}>
          <button
            type="button"
            className={`btl-tool-btn ${chartTypeMenuPos ? "active" : ""}`}
            onClick={(e) => {
              setMoreMenuPos(null);
              if (chartTypeMenuPos) {
                setChartTypeMenuPos(null);
              } else {
                const r = e.currentTarget.getBoundingClientRect();
                setChartTypeMenuPos({ top: r.bottom + 4, left: r.left });
              }
            }}
            title="Chart Style"
          >
            <CandlestickChart size={16} />
            <ChevronDown size={12} />
          </button>
          {chartTypeMenuPos && (
            <>
              <div
                onClick={() => setChartTypeMenuPos(null)}
                style={{ position: "fixed", inset: 0, zIndex: 55 }}
              />
              <div
                style={{
                  position: "fixed",
                  top: chartTypeMenuPos.top,
                  left: chartTypeMenuPos.left,
                  zIndex: 60,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: 5,
                  boxShadow: "0 10px 28px rgba(0,0,0,0.16)",
                  minWidth: 155,
                }}
              >
                {SERIES_TYPES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`btl-tool-btn ${seriesType === st.id ? "active" : ""}`}
                    style={{ width: "100%", justifyContent: "flex-start" }}
                    onClick={() => {
                      onSelectSeriesType(st.id);
                      setChartTypeMenuPos(null);
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Indicators */}
        <button
          type="button"
          className={`btl-tool-btn ${activeIndicatorsCount > 0 ? "active" : ""}`}
          onClick={onOpenIndicators}
          title="Technical Indicators"
        >
          <Activity size={15} />
          <span>Indicators{activeIndicatorsCount > 0 ? ` (${activeIndicatorsCount})` : ""}</span>
        </button>

        <div className="btl-divider-v" />

        {/* Bar Replay (100% Free) */}
        <button
          type="button"
          className={replayActive ? "btl-btn-gradient" : "btl-tool-btn"}
          onClick={onToggleReplay}
          title="Bar Replay (100% Free)"
        >
          <Rewind size={15} />
          <span>Replay</span>
        </button>

        {/* Undo / Redo */}
        <button
          type="button"
          className="btl-tool-btn"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo Drawing (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className="btl-tool-btn"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo Drawing (Ctrl+Y)"
          aria-label="Redo"
        >
          <Redo2 size={15} />
        </button>
      </div>

      {/* Right Cluster: Layout + Save + Data Feed + Settings + Fullscreen + Trade */}
      <div className="btl-top-group">
        <button
          type="button"
          className={`btl-tool-btn ${splitLayout === "dual" ? "active" : ""}`}
          onClick={onToggleSplitLayout}
          title={splitLayout === "dual" ? "Switch to Single Chart Layout" : "Switch to 2-Pane Split Layout"}
        >
          <Columns2 size={15} />
        </button>

        {splitLayout === "dual" && (
          <select
            value={secondaryTimeframe}
            onChange={(e) => onSelectSecondaryTimeframe(e.target.value as Timeframe)}
            className="dfx-input"
            style={{ width: "auto", height: 28, padding: "2px 6px", fontSize: 11.5 }}
            title="Second Pane Timeframe"
          >
            {ALL_TIMEFRAMES.map((tf) => (
              <option key={tf.id} value={tf.id}>
                Pane 2: {tf.shortLabel}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          className="btl-btn-outline"
          onClick={onSaveLayout}
          title="Save Chart Layout & Drawings"
        >
          <Save size={13} />
          <span>{layoutName}</span>
        </button>

        <button
          type="button"
          className="btl-btn-outline"
          onClick={onOpenDataFeed}
          title={streamError || "Historical Market Data Feed & Live Status"}
        >
          {loadingCandles ? (
            <Loader2 size={12} className="animate-spin" style={{ color: "#FF3D00" }} />
          ) : streamStatus === "error" ? (
            <AlertCircle size={12} style={{ color: statusColor }} />
          ) : (
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: statusColor,
                display: "inline-block",
              }}
            />
          )}
          <span>{statusText}</span>
          <span style={{ opacity: 0.45 }}>·</span>
          <span>{providerStatusLabel}</span>
        </button>

        <button
          type="button"
          className="btl-tool-btn"
          onClick={onOpenSettings}
          title="Chart Settings"
          aria-label="Chart settings"
        >
          <Settings size={15} />
        </button>

        <button
          type="button"
          className="btl-tool-btn"
          onClick={onToggleFullscreen}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Chart"}
          aria-label="Toggle fullscreen"
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        <div style={{ position: "relative" }}>
          <button
            type="button"
            className={`btl-tool-btn ${moreMenuPos ? "active" : ""}`}
            onClick={(e) => {
              setChartTypeMenuPos(null);
              if (moreMenuPos) {
                setMoreMenuPos(null);
              } else {
                const r = e.currentTarget.getBoundingClientRect();
                setMoreMenuPos({
                  top: r.bottom + 4,
                  right: Math.max(8, window.innerWidth - r.right),
                });
              }
            }}
            title="Additional chart options"
          >
            <Camera size={15} />
          </button>
          {moreMenuPos && (
            <>
              <div
                onClick={() => setMoreMenuPos(null)}
                style={{ position: "fixed", inset: 0, zIndex: 55 }}
              />
              <div
                style={{
                  position: "fixed",
                  top: moreMenuPos.top,
                  right: moreMenuPos.right,
                  zIndex: 60,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: 5,
                  boxShadow: "0 10px 28px rgba(0,0,0,0.16)",
                  minWidth: 165,
                }}
              >
                <button
                  type="button"
                  className="btl-tool-btn"
                  style={{ width: "100%", justifyContent: "flex-start" }}
                  onClick={() => {
                    onCaptureSnapshot();
                    setMoreMenuPos(null);
                  }}
                >
                  <Camera size={14} />
                  <span>Download Snapshot</span>
                </button>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          className={rightPanelTab === "trade" ? "btl-btn-gradient" : "btl-btn-outline"}
          onClick={onToggleTradePanel}
          title="Open Virtual Execution & Risk Calculator"
        >
          <TrendingUp size={13} />
          <span>Trade</span>
        </button>
      </div>
    </header>
  );
}
