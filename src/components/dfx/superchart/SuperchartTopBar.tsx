import { useState } from "react";
import {
  Search,
  Plus,
  Undo2,
  Redo2,
  Settings,
  Maximize2,
  Minimize2,
  Camera,
  Download,
  Sun,
  Moon,
  ChevronDown,
  Copy,
  Trash2,
  Loader2,
  AlertCircle,
  X,
} from "lucide-react";
import type { StreamConnectionStatus } from "@/lib/superchart/streaming";
import { validateCustomTimeframeInput } from "@/lib/superchart/timeframes";
import {
  SUPERCHART_CHART_TYPES,
  SUPERCHART_TIMEFRAMES,
  type SuperchartChartType,
  type SuperchartThemeMode,
  type SuperchartTimeframe,
  type SuperchartWorkspaceLayout,
} from "./types";
import { TvIconBell, TvIconCandles, TvIconIndicators, TvIconReplay, TvIconSave } from "./SuperchartIcons";

interface SuperchartTopBarProps {
  symbol: string;
  onSelectSymbol?: (sym: string) => void;
  onOpenSymbolSearch: () => void;
  onOpenCompare: () => void;
  onOpenQuickSearch: () => void;
  timeframe: SuperchartTimeframe;
  onSelectTimeframe: (tf: SuperchartTimeframe) => void;
  chartType: SuperchartChartType;
  onSelectChartType: (t: SuperchartChartType) => void;
  activeIndicatorsCount: number;
  onOpenIndicators: () => void;
  onOpenAlertModal: () => void;
  replayActive: boolean;
  onToggleReplay: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  layouts: SuperchartWorkspaceLayout[];
  activeLayoutId: string;
  onSelectLayout: (id: string) => void;
  onSaveLayout: () => void;
  onRenameLayout: (name: string) => void;
  onDuplicateLayout: () => void;
  onDeleteLayout: (id: string) => void;
  scTheme: SuperchartThemeMode;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onTakeSnapshot: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenDataSettings: () => void;
  providerLabel: string;
  streamStatus: StreamConnectionStatus;
  streamError?: string | null;
  loadingCandles?: boolean;
  tradeable?: boolean;
  stale?: boolean;
  marketState?: "open" | "closed";
  customTimeframes?: string[];
  onAddCustomTimeframe?: (tf: string) => void;
  onRemoveCustomTimeframe?: (tf: string) => void;
}

const PINNED_TFS: SuperchartTimeframe[] = ["1m", "5m", "15m", "30m", "1h", "4h", "1D", "1W", "1M"];

const QUICK_SWITCH_MARKETS: { symbol: string; label: string; tag: string }[] = [
  { symbol: "BTCUSD", label: "BTC/USD", tag: "Binance" },
  { symbol: "XAUUSD", label: "XAU/USD", tag: "OANDA" },
  { symbol: "EURUSD", label: "EUR/USD", tag: "OANDA FX" },
  { symbol: "GBPUSD", label: "GBP/USD", tag: "OANDA FX" },
  { symbol: "USDCHF", label: "USD/CHF", tag: "OANDA FX" },
  { symbol: "USDJPY", label: "USD/JPY", tag: "OANDA FX" },
  { symbol: "AUDUSD", label: "AUD/USD", tag: "OANDA FX" },
  { symbol: "USDCAD", label: "USD/CAD", tag: "OANDA FX" },
  { symbol: "NZDUSD", label: "NZD/USD", tag: "OANDA FX" },
  { symbol: "DXY", label: "TVC:DXY · US Dollar Index", tag: "BiQuote" },
];

export function SuperchartTopBar(props: SuperchartTopBarProps) {
  const [symMenuPos, setSymMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [tfMenuPos, setTfMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [ctMenuPos, setCtMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [layoutMenuPos, setLayoutMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [exportMenuPos, setExportMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [customTfDraft, setCustomTfDraft] = useState("");
  const [customTfError, setCustomTfError] = useState<string | null>(null);

  const activeLayout = props.layouts.find((l) => l.id === props.activeLayoutId);
  const closeAllMenus = () => {
    setSymMenuPos(null);
    setTfMenuPos(null);
    setCtMenuPos(null);
    setLayoutMenuPos(null);
    setExportMenuPos(null);
  };

  const connBadge = (() => {
    if (props.replayActive) return { color: "#2962FF", text: "Replay" };
    if (props.streamStatus === "connected") {
      if (props.tradeable === false || props.marketState === "closed") return { color: "#F59E0B", text: "Market Closed" };
      if (props.stale) return { color: "#F59E0B", text: "Stale Quote" };
      return { color: "#089981", text: "Live" };
    }
    if (props.streamStatus === "connecting") return { color: "#F59E0B", text: "Connecting" };
    if (props.streamStatus === "reconnecting") return { color: "#F59E0B", text: "Reconnecting" };
    if (props.streamStatus === "error") return { color: "#F23645", text: "Feed Error" };
    if (props.streamStatus === "rest-polling") {
      if (props.marketState === "closed" || props.tradeable === false) {
        return { color: "#F59E0B", text: "Market Closed" };
      }
      return { color: "#F59E0B", text: props.stale ? "Stale Snapshot" : "REST Snapshot" };
    }
    return { color: "#787B86", text: "Offline" };
  })();

  return (
    <header className="tvsc-topbar">
      {/* LEFT GROUP: Symbol + Compare + Timeframes + Chart Type + Indicators + Alerts + Replay + Undo/Redo */}
      <div className="tvsc-top-group">
        <button
          type="button"
          className="tvsc-btn"
          style={{ fontWeight: 700, fontSize: 13 }}
          onClick={props.onOpenSymbolSearch}
          title="Symbol Search"
        >
          <Search size={14} />
          <span>{props.symbol}</span>
        </button>

        {props.onSelectSymbol && (
          <button
            type="button"
            className="tvsc-btn"
            style={{ padding: "0 4px" }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              closeAllMenus();
              setSymMenuPos({ top: r.bottom + 4, left: r.left });
            }}
            title="Quick Switch BTC/USD & Forex Pairs"
          >
            <ChevronDown size={13} />
          </button>
        )}

        <button
          type="button"
          className="tvsc-btn"
          onClick={props.onOpenCompare}
          title="Compare or Add Symbol"
        >
          <Plus size={15} />
        </button>

        <div className="tvsc-sep" />

        {/* Pinned Timeframes + Full Resolution Dropdown */}
        {PINNED_TFS.map((tf) => (
          <button
            key={tf}
            type="button"
            className={`tvsc-btn ${props.timeframe === tf ? "active" : ""}`}
            style={{ padding: "0 6px", fontSize: 12 }}
            onClick={() => props.onSelectTimeframe(tf)}
          >
            {tf}
          </button>
        ))}

        <button
          type="button"
          className={`tvsc-btn ${!PINNED_TFS.includes(props.timeframe) ? "active" : ""}`}
          style={{ padding: "0 5px" }}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            closeAllMenus();
            setTfMenuPos({ top: r.bottom + 4, left: r.left });
          }}
          title="All Timeframes (1s to 1M)"
        >
          {!PINNED_TFS.includes(props.timeframe) && <span style={{ fontSize: 12 }}>{props.timeframe}</span>}
          <ChevronDown size={13} />
        </button>

        <div className="tvsc-sep" />

        {/* Chart Type Menu (12 types) */}
        <button
          type="button"
          className="tvsc-btn"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            closeAllMenus();
            setCtMenuPos({ top: r.bottom + 4, left: r.left });
          }}
          title="Chart Types (Candles, Heikin Ashi, Renko, Kagi, Line Break, P&F, Range)"
        >
          <TvIconCandles size={17} />
          <ChevronDown size={12} />
        </button>

        <div className="tvsc-sep" />

        {/* Indicators */}
        <button
          type="button"
          className={`tvsc-btn ${props.activeIndicatorsCount > 0 ? "active" : ""}`}
          onClick={props.onOpenIndicators}
          title="Indicators, Metrics & Strategies"
        >
          <TvIconIndicators size={16} />
          <span>Indicators{props.activeIndicatorsCount > 0 ? ` (${props.activeIndicatorsCount})` : ""}</span>
        </button>

        {/* Alert */}
        <button
          type="button"
          className="tvsc-btn"
          onClick={props.onOpenAlertModal}
          title="Create Price / Indicator Alert"
        >
          <TvIconBell size={15} />
          <span>Alert</span>
        </button>

        {/* Replay */}
        <button
          type="button"
          className={props.replayActive ? "tvsc-btn-primary" : "tvsc-btn"}
          onClick={props.onToggleReplay}
          title="Bar Replay Mode"
        >
          <TvIconReplay size={16} />
          <span>Replay</span>
        </button>

        <div className="tvsc-sep" />

        <button type="button" className="tvsc-btn" disabled={!props.canUndo} onClick={props.onUndo} title="Undo">
          <Undo2 size={15} />
        </button>
        <button type="button" className="tvsc-btn" disabled={!props.canRedo} onClick={props.onRedo} title="Redo">
          <Redo2 size={15} />
        </button>
      </div>

      {/* RIGHT GROUP: Layout Manager + Quick Search + Data Provider + Theme + Settings + Export + Fullscreen */}
      <div className="tvsc-top-group">
        <button
          type="button"
          className="tvsc-btn"
          onClick={props.onSaveLayout}
          title="Save Chart Layout"
        >
          <TvIconSave size={15} />
          <span>Save</span>
        </button>

        <button
          type="button"
          className="tvsc-btn"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            closeAllMenus();
            setLayoutMenuPos({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
          }}
          title="Manage Chart Layouts"
        >
          <span>{activeLayout?.name || "Layout"}</span>
          <ChevronDown size={12} />
        </button>

        <div className="tvsc-sep" />

        <button
          type="button"
          className="tvsc-btn"
          onClick={props.onOpenQuickSearch}
          title="Quick Search (Ctrl+K)"
        >
          <Search size={14} />
        </button>

        <button
          type="button"
          className="tvsc-btn-outline"
          onClick={props.onOpenDataSettings}
          title={props.streamError || "Historical Data Provider & Live Connection Status"}
          style={{ gap: 6 }}
        >
          {props.loadingCandles ? (
            <Loader2 size={12} className="animate-spin" style={{ color: "var(--tv-accent)" }} />
          ) : props.streamStatus === "error" ? (
            <AlertCircle size={12} style={{ color: connBadge.color }} />
          ) : (
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: connBadge.color,
                display: "inline-block",
              }}
            />
          )}
          <span>{connBadge.text}</span>
          <span style={{ opacity: 0.55 }}>·</span>
          <span>{props.providerLabel}</span>
        </button>

        <button
          type="button"
          className="tvsc-btn"
          onClick={props.onToggleTheme}
          title={props.scTheme === "dark" ? "Switch Superchart to Light Theme" : "Switch Superchart to Dark Theme"}
        >
          {props.scTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button type="button" className="tvsc-btn" onClick={props.onOpenSettings} title="Chart Settings">
          <Settings size={15} />
        </button>

        <button type="button" className="tvsc-btn" onClick={props.onToggleFullscreen} title="Fullscreen Mode">
          {props.isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        <button
          type="button"
          className="tvsc-btn"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            closeAllMenus();
            setExportMenuPos({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
          }}
          title="Snapshot & Data Export"
        >
          <Camera size={15} />
        </button>
      </div>

      {/* BACKDROP + FLOATING MENUS */}
      {(symMenuPos || tfMenuPos || ctMenuPos || layoutMenuPos || exportMenuPos) && (
        <div
          onClick={closeAllMenus}
          style={{ position: "fixed", inset: 0, zIndex: 9998 }}
        />
      )}

      {symMenuPos && props.onSelectSymbol && (
        <div className="tvsc-flyout" style={{ top: symMenuPos.top, left: symMenuPos.left, width: 225 }}>
          <div style={{ fontSize: 10, color: "var(--tv-text-muted)", padding: "3px 8px", textTransform: "uppercase" }}>
            Quick Switch Markets
          </div>
          {QUICK_SWITCH_MARKETS.map((m) => (
            <button
              key={m.symbol}
              type="button"
              className={`tvsc-btn ${props.symbol === m.symbol ? "active" : ""}`}
              style={{ width: "100%", justifyContent: "space-between" }}
              onClick={() => {
                props.onSelectSymbol?.(m.symbol);
                closeAllMenus();
              }}
            >
              <span style={{ fontWeight: 700 }}>{m.label}</span>
              <span style={{ opacity: 0.65, fontSize: 10.5 }}>{m.tag}</span>
            </button>
          ))}
          <div style={{ height: 1, background: "var(--tv-border)", margin: "4px 0" }} />
          <button
            type="button"
            className="tvsc-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => {
              closeAllMenus();
              props.onOpenSymbolSearch();
            }}
          >
            <Search size={13} />
            <span>Search All Symbols...</span>
          </button>
        </div>
      )}

      {tfMenuPos && (
        <div
          className="tvsc-flyout"
          style={{ top: tfMenuPos.top, left: tfMenuPos.left, width: 250, maxHeight: "74vh", overflowY: "auto" }}
        >
          {(["Seconds", "Minutes", "Hours", "Days+"] as const).map((grp) => (
            <div key={grp} style={{ marginBottom: 4 }}>
              <div style={{ fontSize: 10, color: "var(--tv-text-muted)", padding: "3px 8px", textTransform: "uppercase" }}>
                {grp}
              </div>
              {SUPERCHART_TIMEFRAMES.filter((t) => t.group === grp).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  className={`tvsc-btn ${props.timeframe === tf.id ? "active" : ""}`}
                  style={{ width: "100%", justifyContent: "space-between" }}
                  onClick={() => {
                    props.onSelectTimeframe(tf.id);
                    closeAllMenus();
                  }}
                >
                  <span>{tf.label}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>{tf.shortLabel}</span>
                </button>
              ))}
            </div>
          ))}

          {/* Custom Timeframe Engine */}
          <div style={{ borderTop: "1px solid var(--tv-border)", marginTop: 6, paddingTop: 6 }}>
            <div style={{ fontSize: 10, color: "var(--tv-text-muted)", padding: "3px 8px", textTransform: "uppercase" }}>
              Custom Timeframes
            </div>
            {(props.customTimeframes ?? []).length > 0 && (
              <div style={{ display: "grid", gap: 2, marginBottom: 6 }}>
                {(props.customTimeframes ?? []).map((ctf) => (
                  <div key={ctf} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <button
                      type="button"
                      className={`tvsc-btn ${props.timeframe === ctf ? "active" : ""}`}
                      style={{ flex: 1, justifyContent: "space-between" }}
                      onClick={() => {
                        props.onSelectTimeframe(ctf);
                        closeAllMenus();
                      }}
                    >
                      <span>Custom {ctf}</span>
                      <span style={{ opacity: 0.65, fontSize: 11 }}>{ctf}</span>
                    </button>
                    {props.onRemoveCustomTimeframe && (
                      <button
                        type="button"
                        className="tvsc-btn"
                        style={{ padding: "0 5px", color: "var(--tv-text-muted)" }}
                        title={`Remove ${ctf}`}
                        onClick={() => props.onRemoveCustomTimeframe?.(ctf)}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {props.onAddCustomTimeframe && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = validateCustomTimeframeInput(customTfDraft);
                  if (!v.ok || !v.spec) {
                    setCustomTfError(v.error || "Invalid custom timeframe");
                    return;
                  }
                  setCustomTfError(null);
                  setCustomTfDraft("");
                  props.onAddCustomTimeframe?.(v.spec.id);
                  props.onSelectTimeframe(v.spec.id);
                  closeAllMenus();
                }}
                style={{ display: "grid", gap: 4, padding: "4px 6px 2px" }}
              >
                <div style={{ display: "flex", gap: 4 }}>
                  <input
                    className="tvsc-input"
                    value={customTfDraft}
                    onChange={(e) => {
                      setCustomTfDraft(e.target.value);
                      if (customTfError) setCustomTfError(null);
                    }}
                    placeholder="e.g. 7m, 20m, 90m, 2D"
                    style={{ height: 28, fontSize: 12, flex: 1 }}
                  />
                  <button
                    type="submit"
                    className="tvsc-btn-primary"
                    style={{
                      height: 28,
                      padding: "0 10px",
                      fontSize: 11.5,
                      fontWeight: 600,
                      border: "none",
                      background: "linear-gradient(135deg, #FF3D00 0%, #FF006E 100%)",
                      color: "#fff",
                    }}
                  >
                    Add
                  </button>
                </div>
                {customTfError && (
                  <div style={{ fontSize: 10.5, color: "#F23645", lineHeight: 1.3 }}>{customTfError}</div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {ctMenuPos && (
        <div className="tvsc-flyout" style={{ top: ctMenuPos.top, left: ctMenuPos.left, width: 225 }}>
          {SUPERCHART_CHART_TYPES.map((ct) => (
            <button
              key={ct.id}
              type="button"
              className={`tvsc-btn ${props.chartType === ct.id ? "active" : ""}`}
              style={{ width: "100%", justifyContent: "space-between" }}
              onClick={() => {
                props.onSelectChartType(ct.id);
                closeAllMenus();
              }}
            >
              <span>{ct.label}</span>
              {ct.customEngine && (
                <span style={{ fontSize: 10, color: "var(--tv-text-muted)" }}>{ct.customEngine}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {layoutMenuPos && (
        <div className="tvsc-flyout" style={{ top: layoutMenuPos.top, right: layoutMenuPos.right, width: 240 }}>
          <div style={{ padding: "4px 8px", fontSize: 11, color: "var(--tv-text-muted)" }}>Saved Layouts</div>
          {props.layouts.map((l) => (
            <div
              key={l.id}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}
            >
              <button
                type="button"
                className={`tvsc-btn ${l.id === props.activeLayoutId ? "active" : ""}`}
                style={{ flex: 1, justifyContent: "flex-start" }}
                onClick={() => {
                  props.onSelectLayout(l.id);
                  closeAllMenus();
                }}
              >
                {l.name}
              </button>
              {props.layouts.length > 1 && (
                <button
                  type="button"
                  className="tvsc-btn"
                  style={{ color: "#f23645" }}
                  onClick={() => props.onDeleteLayout(l.id)}
                  title="Delete Layout"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}

          <div style={{ height: 1, background: "var(--tv-border)", margin: "4px 0" }} />

          {renaming ? (
            <div style={{ display: "flex", gap: 4, padding: 4 }}>
              <input
                autoFocus
                className="tvsc-input"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && renameDraft.trim()) {
                    props.onRenameLayout(renameDraft.trim());
                    setRenaming(false);
                    closeAllMenus();
                  }
                }}
              />
              <button
                type="button"
                className="tvsc-btn-primary"
                onClick={() => {
                  if (renameDraft.trim()) {
                    props.onRenameLayout(renameDraft.trim());
                    setRenaming(false);
                    closeAllMenus();
                  }
                }}
              >
                OK
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="tvsc-btn"
              style={{ width: "100%", justifyContent: "flex-start" }}
              onClick={() => {
                setRenameDraft(activeLayout?.name || "");
                setRenaming(true);
              }}
            >
              Rename Current Layout
            </button>
          )}

          <button
            type="button"
            className="tvsc-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => {
              props.onDuplicateLayout();
              closeAllMenus();
            }}
          >
            <Copy size={13} />
            <span>Duplicate Layout (Make a Copy)</span>
          </button>
        </div>
      )}

      {exportMenuPos && (
        <div className="tvsc-flyout" style={{ top: exportMenuPos.top, right: exportMenuPos.right, width: 205 }}>
          <button
            type="button"
            className="tvsc-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => {
              props.onTakeSnapshot();
              closeAllMenus();
            }}
          >
            <Camera size={14} />
            <span>Download Chart Snapshot (PNG)</span>
          </button>
          <button
            type="button"
            className="tvsc-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => {
              props.onExportCsv();
              closeAllMenus();
            }}
          >
            <Download size={14} />
            <span>Export Chart Data (.CSV)</span>
          </button>
          <button
            type="button"
            className="tvsc-btn"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={() => {
              props.onExportJson();
              closeAllMenus();
            }}
          >
            <Download size={14} />
            <span>Export Chart Data (.JSON)</span>
          </button>
        </div>
      )}
    </header>
  );
}
