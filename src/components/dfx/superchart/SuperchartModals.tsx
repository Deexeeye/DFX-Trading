import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Check, ChevronDown, Plus, Search, Trash2, Upload, X } from "lucide-react";
import type { CandleBar, DataProviderId, ProviderConfig } from "@/components/dfx/backtest-live/types";
import { parseHistoricalFile } from "@/lib/market-data/csv-importer";
import { INDICATOR_PRESETS } from "@/lib/superchart/indicators-engine";
import {
  DEFAULT_SUPERCHART_PREFS,
  SUPERCHART_CATALOG,
  SUPERCHART_TIMEFRAMES,
  getSuperchartSymbolInfo,
  normalizeCanonicalSymbol,
  type AssetCategory,
  type DiscoveredOandaInstrument,
  type IndicatorTemplate,
  type StatusLineTitleMode,
  type SuperchartAlert,
  type SuperchartIndicatorInstance,
  type SuperchartPrecisionSetting,
  type SuperchartPreferences,
  type SuperchartSettingsTemplate,
  type SuperchartTimeframe,
} from "./types";

/* ---------------- 1. SYMBOL SEARCH / COMPARE OVERLAY MODAL ---------------- */
export function SymbolSearchModal(props: {
  mode: "symbol" | "compare";
  currentSymbol: string;
  recentSymbols: string[];
  compareSymbols: string[];
  discoveredOanda?: DiscoveredOandaInstrument[];
  oandaAuthenticated?: boolean;
  onClose: () => void;
  onSelectSymbol: (sym: string) => void;
  onToggleCompare: (sym: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AssetCategory>("All");

  const mergedCatalog = useMemo(() => {
    const oandaMap = new Map<string, DiscoveredOandaInstrument>();
    for (const d of props.discoveredOanda ?? []) {
      oandaMap.set(d.symbol, d);
    }

    const base = SUPERCHART_CATALOG.map((item) => {
      const oandaMatch = oandaMap.get(item.symbol);
      if (oandaMatch) oandaMap.delete(item.symbol);
      return {
        ...item,
        oandaAvailable: Boolean(oandaMatch),
        exchange: oandaMatch ? "OANDA V20" : item.exchange,
        description: oandaMatch ? `${oandaMatch.displayName} (${item.description})` : item.description,
      };
    });

    for (const extra of oandaMap.values()) {
      base.push({
        symbol: extra.symbol,
        description: `${extra.displayName} • OANDA ${extra.type}`,
        category: extra.category,
        exchange: "OANDA V20",
        decimals: extra.decimals,
        pipSize: extra.pipSize,
        contractSize: extra.category === "Forex" ? 100000 : 1,
        earliestVerifiedDate: "Verify on load",
        earliestNote: "Discovered dynamically from OANDA account.",
        sessionHours: "OANDA Market Hours",
        providers: { oanda: extra.instrument },
        oandaAvailable: true,
      });
    }
    return base;
  }, [props.discoveredOanda]);

  const filtered = useMemo(() => {
    const rawQ = query.trim().toUpperCase();
    const normQ = normalizeCanonicalSymbol(rawQ);
    return mergedCatalog.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (!rawQ) return true;
      return (
        item.symbol.includes(normQ) ||
        item.description.toUpperCase().includes(rawQ) ||
        item.exchange.toUpperCase().includes(rawQ) ||
        (item.providers.oanda && item.providers.oanda.includes(rawQ))
      );
    });
  }, [mergedCatalog, query, category]);

  const cleanCustom = normalizeCanonicalSymbol(query);

  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span>{props.mode === "compare" ? "Compare / Add Overlay Symbol" : "Symbol Search"}</span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body">
          <div style={{ display: "flex", gap: 6 }}>
            <input
              autoFocus
              className="tvsc-input"
              placeholder="Search ticker (e.g. TVC:DXY, XAUUSD, BTCUSD, EURUSD, AAPL)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {cleanCustom && (
              <button
                type="button"
                className="tvsc-btn-primary"
                onClick={() => {
                  if (props.mode === "compare") props.onToggleCompare(cleanCustom);
                  else {
                    props.onSelectSymbol(cleanCustom);
                    props.onClose();
                  }
                }}
              >
                Use {cleanCustom}
              </button>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {(["All", "Forex", "Metals", "Indices", "Crypto", "Stocks", "Futures"] as AssetCategory[]).map((c) => (
              <button
                key={c}
                type="button"
                className={`tvsc-btn ${category === c ? "active" : ""}`}
                style={{ height: 24, fontSize: 11.5 }}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>

          {props.mode === "symbol" && props.recentSymbols.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: "var(--tv-text-muted)" }}>Recent:</span>
              {props.recentSymbols.map((rs) => (
                <button
                  key={rs}
                  type="button"
                  className="tvsc-btn-outline"
                  style={{ height: 22, fontSize: 11 }}
                  onClick={() => {
                    props.onSelectSymbol(rs);
                    props.onClose();
                  }}
                >
                  {rs}
                </button>
              ))}
            </div>
          )}

          {props.mode === "compare" && props.compareSymbols.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: "var(--tv-text-muted)" }}>Active Overlays:</span>
              {props.compareSymbols.map((cs) => (
                <button
                  key={cs}
                  type="button"
                  className="tvsc-btn active"
                  style={{ height: 22, fontSize: 11 }}
                  onClick={() => props.onToggleCompare(cs)}
                >
                  {cs} <X size={11} />
                </button>
              ))}
            </div>
          )}

          <div style={{ display: "grid", gap: 4, maxHeight: 330, overflowY: "auto" }}>
            {filtered.map((item) => {
              const isSelected =
                props.mode === "compare"
                  ? props.compareSymbols.includes(item.symbol)
                  : props.currentSymbol === item.symbol;
              return (
                <button
                  key={item.symbol}
                  type="button"
                  className="tvsc-card"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    textAlign: "left",
                    cursor: "pointer",
                    borderColor: isSelected ? "var(--tv-accent)" : undefined,
                  }}
                  onClick={() => {
                    if (props.mode === "compare") {
                      props.onToggleCompare(item.symbol);
                    } else {
                      props.onSelectSymbol(item.symbol);
                      props.onClose();
                    }
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {item.symbol === "DXY" ? "TVC:DXY" : item.symbol}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--tv-text-muted)" }}>
                      {item.description} • From {item.earliestVerifiedDate}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 11, fontWeight: 600 }}>{item.exchange}</div>
                    <div
                      style={{
                        fontSize: 10.5,
                        color:
                          item.oandaAvailable || item.providers.binance || item.providers.biquote
                            ? "var(--tv-bull)"
                            : "var(--tv-text-muted)",
                      }}
                    >
                      {item.oandaAvailable
                        ? "OANDA Live + History"
                        : item.providers.biquote
                          ? "BiQuote Free + History"
                          : item.providers.binance
                            ? "Free Live + History"
                            : props.oandaAuthenticated && item.providers.oanda
                              ? "Not in OANDA Account"
                              : "API Key / CSV"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 2. QUICK SEARCH PALETTE (Ctrl+K) ---------------- */
export function QuickSearchModal(props: {
  discoveredOanda?: DiscoveredOandaInstrument[];
  onClose: () => void;
  onSelectSymbol: (s: string) => void;
  onSelectTimeframe: (tf: SuperchartTimeframe) => void;
  onAddIndicatorPreset: (presetIdx: number) => void;
}) {
  const [q, setQ] = useState("");
  const uq = q.trim().toLowerCase();
  const normQ = normalizeCanonicalSymbol(q).toLowerCase();

  const matches = useMemo(() => {
    const syms = SUPERCHART_CATALOG.filter(
      (s) =>
        !uq ||
        s.symbol.toLowerCase().includes(normQ) ||
        s.description.toLowerCase().includes(uq) ||
        (s.providers.oanda && s.providers.oanda.toLowerCase().includes(uq)),
    ).slice(0, 6);
    const extraOanda = (props.discoveredOanda ?? [])
      .filter(
        (d) =>
          !syms.some((x) => x.symbol === d.symbol) &&
          (d.symbol.toLowerCase().includes(normQ) ||
            d.displayName.toLowerCase().includes(uq) ||
            d.instrument.toLowerCase().includes(uq)),
      )
      .slice(0, 4)
      .map((d) => ({ symbol: d.symbol, description: `${d.displayName} (OANDA V20)` }));
    const tfs = SUPERCHART_TIMEFRAMES.filter(
      (t) => !uq || t.id.toLowerCase().includes(uq) || t.label.toLowerCase().includes(uq),
    ).slice(0, 5);
    const inds = INDICATOR_PRESETS.map((p, idx) => ({ ...p, idx }))
      .filter((p) => !uq || p.name.toLowerCase().includes(uq) || p.type.toLowerCase().includes(uq))
      .slice(0, 6);
    return { syms: [...syms, ...extraOanda].slice(0, 8), tfs, inds };
  }, [uq, normQ, props.discoveredOanda]);

  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Search size={14} /> Quick Search (Symbols, Timeframes, Indicators)
          </span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body">
          <input
            autoFocus
            className="tvsc-input"
            placeholder="Type e.g. BTCUSD, 15m, RSI, Supertrend, Ichimoku..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div style={{ display: "grid", gap: 6, maxHeight: 340, overflowY: "auto" }}>
            {matches.syms.map((s) => (
              <button
                key={`s-${s.symbol}`}
                type="button"
                className="tvsc-card"
                style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}
                onClick={() => {
                  props.onSelectSymbol(s.symbol);
                  props.onClose();
                }}
              >
                <span><strong>{s.symbol === "DXY" ? "TVC:DXY" : s.symbol}</strong> — {s.description}</span>
                <span style={{ fontSize: 11, color: "var(--tv-accent)" }}>Symbol</span>
              </button>
            ))}
            {matches.tfs.map((tf) => (
              <button
                key={`t-${tf.id}`}
                type="button"
                className="tvsc-card"
                style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}
                onClick={() => {
                  props.onSelectTimeframe(tf.id);
                  props.onClose();
                }}
              >
                <span><strong>{tf.label}</strong> ({tf.id})</span>
                <span style={{ fontSize: 11, color: "var(--tv-bull)" }}>Timeframe</span>
              </button>
            ))}
            {matches.inds.map((ind) => (
              <button
                key={`i-${ind.idx}`}
                type="button"
                className="tvsc-card"
                style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}
                onClick={() => {
                  props.onAddIndicatorPreset(ind.idx);
                  props.onClose();
                }}
              >
                <span><strong>{ind.name}</strong></span>
                <span style={{ fontSize: 11, color: "#FF9800" }}>Add Indicator</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. INDICATORS & TEMPLATES MODAL ---------------- */
export function IndicatorsModal(props: {
  activeIndicators: SuperchartIndicatorInstance[];
  templates: IndicatorTemplate[];
  onClose: () => void;
  onAddIndicator: (presetIdx: number) => void;
  onUpdateIndicator: (ind: SuperchartIndicatorInstance) => void;
  onRemoveIndicator: (id: string) => void;
  onSaveTemplate: (name: string) => void;
  onApplyTemplate: (tpl: IndicatorTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [tplName, setTplName] = useState("");
  const q = search.trim().toLowerCase();

  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span>Indicators, Metrics &amp; Templates ({props.activeIndicators.length} active)</span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body">
          <input
            autoFocus
            className="tvsc-input"
            placeholder="Search 25+ technical indicators (RSI, MACD, Supertrend, Ichimoku, VWAP...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {/* Active Indicators & Parameters */}
          {props.activeIndicators.length > 0 && (
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--tv-text-muted)" }}>
                ACTIVE ON CHART (Adjust Params &amp; Colors)
              </div>
              {props.activeIndicators.map((ind) => (
                <div
                  key={ind.id}
                  className="tvsc-card"
                  style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, justifyContent: "space-between" }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      type="color"
                      value={ind.color}
                      onChange={(e) => props.onUpdateIndicator({ ...ind, color: e.target.value })}
                    />
                    <strong style={{ fontSize: 12 }}>{ind.name}</strong>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    {Object.entries(ind.params).map(([k, val]) => (
                      <label key={k} style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 11 }}>
                        {k}:
                        <input
                          type="number"
                          step="any"
                          className="tvsc-input"
                          style={{ width: 58, height: 24 }}
                          value={val}
                          onChange={(e) =>
                            props.onUpdateIndicator({
                              ...ind,
                              params: { ...ind.params, [k]: Number(e.target.value) || 1 },
                            })
                          }
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      className="tvsc-btn"
                      style={{ height: 24, padding: "0 5px" }}
                      onClick={() => props.onRemoveIndicator(ind.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Save / Apply Indicator Templates */}
          <div className="tvsc-card" style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                className="tvsc-input"
                placeholder="Save current indicators as template..."
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
              />
              <button
                type="button"
                className="tvsc-btn-outline"
                disabled={props.activeIndicators.length === 0 || !tplName.trim()}
                onClick={() => {
                  props.onSaveTemplate(tplName.trim());
                  setTplName("");
                }}
              >
                Save Template
              </button>
            </div>
            {props.templates.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {props.templates.map((t) => (
                  <div key={t.id} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                    <button
                      type="button"
                      className="tvsc-btn-outline"
                      style={{ height: 24, fontSize: 11 }}
                      onClick={() => props.onApplyTemplate(t)}
                    >
                      {t.name} ({t.indicators.length})
                    </button>
                    <button
                      type="button"
                      className="tvsc-btn"
                      style={{ height: 24, padding: "0 4px" }}
                      onClick={() => props.onDeleteTemplate(t.id)}
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Preset Library */}
          <div style={{ display: "grid", gap: 4, maxHeight: 250, overflowY: "auto" }}>
            {INDICATOR_PRESETS.map((preset, idx) => {
              if (q && !preset.name.toLowerCase().includes(q) && !preset.type.toLowerCase().includes(q)) {
                return null;
              }
              return (
                <button
                  key={`${preset.type}-${idx}`}
                  type="button"
                  className="tvsc-card"
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
                  onClick={() => props.onAddIndicator(idx)}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 9, height: 9, borderRadius: "50%", background: preset.color }} />
                    <span style={{ fontWeight: 600, fontSize: 12.5 }}>{preset.name}</span>
                  </div>
                  <span style={{ fontSize: 11, color: "var(--tv-accent)", display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <Plus size={12} /> {preset.pane === "subpane" ? "Sub-pane" : "Overlay"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4. TRADINGVIEW-STYLE CHART SETTINGS MODAL ---------------- */
type SettingsTabId =
  | "symbol"
  | "statusLine"
  | "scalesAndLines"
  | "canvas"
  | "trading"
  | "alerts"
  | "events";

const SETTINGS_TABS: { id: SettingsTabId; label: string }[] = [
  { id: "symbol", label: "Symbol" },
  { id: "statusLine", label: "Status line" },
  { id: "scalesAndLines", label: "Scales and lines" },
  { id: "canvas", label: "Canvas" },
  { id: "trading", label: "Trading" },
  { id: "alerts", label: "Alerts" },
  { id: "events", label: "Events" },
];

const PRECISION_OPTIONS: { value: SuperchartPrecisionSetting; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "1", label: "1/1" },
  { value: "10", label: "1/10" },
  { value: "100", label: "1/100" },
  { value: "1000", label: "1/1000" },
  { value: "10000", label: "1/10000" },
  { value: "100000", label: "1/100000" },
  { value: "1000000", label: "1/1000000" },
  { value: "10000000", label: "1/10000000" },
];

const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: "Africa/Nairobi", label: "(UTC+3) Nairobi" },
  { value: "UTC", label: "(UTC) UTC" },
  { value: "America/New_York", label: "(UTC-5) New York" },
  { value: "Europe/London", label: "(UTC+0) London" },
  { value: "Europe/Berlin", label: "(UTC+1) Berlin" },
  { value: "Asia/Dubai", label: "(UTC+4) Dubai" },
  { value: "Asia/Singapore", label: "(UTC+8) Singapore" },
  { value: "Asia/Tokyo", label: "(UTC+9) Tokyo" },
  { value: "Australia/Sydney", label: "(UTC+10) Sydney" },
];

function SettingsSidebarIcon({ tab }: { tab: SettingsTabId }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (tab) {
    case "symbol":
      return (
        <svg {...common}>
          <path d="M8 4v3M8 15v5" />
          <rect x="6" y="7" width="4" height="8" rx="0.7" />
          <path d="M16 5v4M16 17v3" />
          <rect x="14" y="9" width="4" height="8" rx="0.7" />
        </svg>
      );
    case "statusLine":
      return (
        <svg {...common}>
          <path d="M4 7h16M4 12h11M4 17h7" />
        </svg>
      );
    case "scalesAndLines":
      return (
        <svg {...common}>
          <path d="M6 5v13h13" />
          <path d="M3.5 7.5L6 5l2.5 2.5" />
          <path d="M16.5 15.5L19 18l-2.5 2.5" />
        </svg>
      );
    case "canvas":
      return (
        <svg {...common}>
          <path d="M15.5 4.5l4 4L9 19l-4.5 1 1-4.5z" />
          <path d="M13 7l4 4" />
        </svg>
      );
    case "trading":
      return (
        <svg {...common}>
          <path d="M4 16l4.5-4.5 3.5 3.5 7.5-7.5" />
          <circle cx="19.5" cy="7.5" r="2" fill="#ffffff" />
          <circle cx="4" cy="16" r="1.5" fill="#ffffff" />
        </svg>
      );
    case "alerts":
      return (
        <svg {...common}>
          <circle cx="12" cy="13" r="7" />
          <path d="M5 4L3 6M19 4l2 2" />
          <path d="M12 9.5v3.5l2.5 1.5" />
        </svg>
      );
    case "events":
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      );
  }
}

function TvCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label
      className="tvsc-settings-check"
      onClick={(e) => {
        e.preventDefault();
        onChange(!checked);
      }}
    >
      <span className={`tvsc-tv-box ${checked ? "checked" : ""}`} role="checkbox" aria-checked={checked}>
        {checked && <Check size={13} strokeWidth={2.8} />}
      </span>
      <span>{label}</span>
    </label>
  );
}

function TvColorSwatch({
  value,
  disabled,
  ariaLabel,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  ariaLabel: string;
  onChange: (val: string) => void;
}) {
  return (
    <label
      className={`tvsc-settings-swatch-wrap ${disabled ? "disabled" : ""}`}
      title={ariaLabel}
    >
      <span className="tvsc-settings-swatch-color" style={{ background: value }} />
      <input
        type="color"
        aria-label={ariaLabel}
        className="tvsc-settings-swatch-input"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function BackgroundOpacitySlider({
  value,
  disabled,
  onChange,
}: {
  value: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    onChange(pct);
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Status line background opacity"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="tvsc-opacity-slider-wrap"
      style={{ opacity: disabled ? 0.4 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (disabled || (e.buttons & 1) === 0) return;
        updateFromClientX(e.clientX);
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(Math.max(0, value - 5));
        } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          onChange(Math.min(100, value + 5));
        }
      }}
    >
      <div
        className="tvsc-opacity-slider-fill"
        style={{
          background: "linear-gradient(90deg, rgba(41, 98, 255, 0) 0%, rgba(41, 98, 255, 1) 100%)",
        }}
      />
      <div className="tvsc-opacity-slider-thumb" style={{ left: `${value}%` }} />
    </div>
  );
}

export function ChartSettingsModal(props: {
  prefs: SuperchartPreferences;
  templates?: SuperchartSettingsTemplate[];
  onSaveTemplate?: (name: string, prefs: SuperchartPreferences) => void;
  onDeleteTemplate?: (id: string) => void;
  onUpdate: (patch: Partial<SuperchartPreferences>) => void;
  onCommit: (nextPrefs: SuperchartPreferences) => void;
  onClose: () => void;
}) {
  // Always open on Symbol tab by default
  const [activeTab, setActiveTab] = useState<SettingsTabId>("symbol");
  const initialSnapshotRef = useRef<SuperchartPreferences>(props.prefs);
  const [draft, setDraft] = useState<SuperchartPreferences>(props.prefs);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);
  const [tplName, setTplName] = useState("");

  const applyDraftPatch = (patch: Partial<SuperchartPreferences>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      props.onUpdate(patch);
      return next;
    });
  };

  const handleCancel = () => {
    props.onUpdate(initialSnapshotRef.current);
    props.onClose();
  };

  const handleOk = () => {
    props.onCommit(draft);
    props.onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        props.onUpdate(initialSnapshotRef.current);
        props.onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const normalizedTzValue = draft.timezone === "UTC+3" ? "Africa/Nairobi" : draft.timezone;

  return (
    <div className="tvsc-modal-back" onClick={handleCancel}>
      <div
        className="tvsc-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => {
          e.stopPropagation();
          if (templateMenuOpen) setTemplateMenuOpen(false);
        }}
      >
        {/* Top Header */}
        <div className="tvsc-settings-head">
          <span className="tvsc-settings-title">Settings</span>
          <button
            type="button"
            className="tvsc-settings-close"
            aria-label="Close Settings"
            onClick={handleCancel}
          >
            <X size={19} strokeWidth={1.6} />
          </button>
        </div>

        {/* Left Navigation + Right Tab Content */}
        <div className="tvsc-settings-body">
          <nav className="tvsc-settings-nav" aria-label="Settings sections">
            {SETTINGS_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tvsc-settings-nav-btn ${activeTab === t.id ? "active" : ""}`}
                onClick={() => setActiveTab(t.id)}
              >
                <SettingsSidebarIcon tab={t.id} />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>

          <div className="tvsc-settings-content">
            {/* ---------------- TAB 1: SYMBOL ---------------- */}
            {activeTab === "symbol" && (
              <>
                <div className="tvsc-settings-sec">CANDLES</div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.colorBarsBasedOnPrevClose}
                    onChange={(v) => applyDraftPatch({ colorBarsBasedOnPrevClose: v })}
                    label="Color bars based on previous close"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showCandleBody}
                    onChange={(v) => applyDraftPatch({ showCandleBody: v })}
                    label="Body"
                  />
                  <div style={{ display: "inline-flex", gap: 8 }}>
                    <TvColorSwatch
                      value={draft.bullColor}
                      disabled={!draft.showCandleBody}
                      ariaLabel="Bullish candle body color"
                      onChange={(val) => applyDraftPatch({ bullColor: val })}
                    />
                    <TvColorSwatch
                      value={draft.bearColor}
                      disabled={!draft.showCandleBody}
                      ariaLabel="Bearish candle body color"
                      onChange={(val) => applyDraftPatch({ bearColor: val })}
                    />
                  </div>
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showCandleBorders}
                    onChange={(v) => applyDraftPatch({ showCandleBorders: v })}
                    label="Borders"
                  />
                  <div style={{ display: "inline-flex", gap: 8 }}>
                    <TvColorSwatch
                      value={draft.borderBullColor}
                      disabled={!draft.showCandleBorders}
                      ariaLabel="Bullish candle border color"
                      onChange={(val) => applyDraftPatch({ borderBullColor: val })}
                    />
                    <TvColorSwatch
                      value={draft.borderBearColor}
                      disabled={!draft.showCandleBorders}
                      ariaLabel="Bearish candle border color"
                      onChange={(val) => applyDraftPatch({ borderBearColor: val })}
                    />
                  </div>
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showCandleWick}
                    onChange={(v) => applyDraftPatch({ showCandleWick: v })}
                    label="Wick"
                  />
                  <div style={{ display: "inline-flex", gap: 8 }}>
                    <TvColorSwatch
                      value={draft.wickBullColor}
                      disabled={!draft.showCandleWick}
                      ariaLabel="Bullish candle wick color"
                      onChange={(val) => applyDraftPatch({ wickBullColor: val })}
                    />
                    <TvColorSwatch
                      value={draft.wickBearColor}
                      disabled={!draft.showCandleWick}
                      ariaLabel="Bearish candle wick color"
                      onChange={(val) => applyDraftPatch({ wickBearColor: val })}
                    />
                  </div>
                </div>

                <div className="tvsc-settings-sec">DATA MODIFICATION</div>
                <div className="tvsc-settings-row">
                  <span style={{ minWidth: 112 }}>Precision</span>
                  <select
                    className="tvsc-settings-select"
                    value={draft.precision}
                    onChange={(e) =>
                      applyDraftPatch({ precision: e.target.value as SuperchartPrecisionSetting })
                    }
                  >
                    {PRECISION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="tvsc-settings-row">
                  <span style={{ minWidth: 112 }}>Timezone</span>
                  <select
                    className="tvsc-settings-select"
                    value={normalizedTzValue}
                    onChange={(e) => applyDraftPatch({ timezone: e.target.value })}
                  >
                    {TIMEZONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* ---------------- TAB 2: STATUS LINE ---------------- */}
            {activeTab === "statusLine" && (
              <>
                <div className="tvsc-settings-sec">INSTRUMENT</div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineLogo}
                    onChange={(v) => applyDraftPatch({ statusLineLogo: v })}
                    label="Logo"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineTitle}
                    onChange={(v) => applyDraftPatch({ statusLineTitle: v })}
                    label="Title"
                  />
                  <select
                    className="tvsc-settings-select"
                    disabled={!draft.statusLineTitle}
                    value={draft.statusLineTitleMode}
                    onChange={(e) =>
                      applyDraftPatch({ statusLineTitleMode: e.target.value as StatusLineTitleMode })
                    }
                  >
                    <option value="Name">Name</option>
                    <option value="Ticker">Ticker</option>
                    <option value="Ticker and description">Ticker and description</option>
                  </select>
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineOpenMarketStatus}
                    onChange={(v) => applyDraftPatch({ statusLineOpenMarketStatus: v })}
                    label="Open market status"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineChartValues}
                    onChange={(v) => applyDraftPatch({ statusLineChartValues: v })}
                    label="Chart values"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineBarChange}
                    onChange={(v) => applyDraftPatch({ statusLineBarChange: v })}
                    label="Bar change values"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineVolume}
                    onChange={(v) => applyDraftPatch({ statusLineVolume: v })}
                    label="Volume"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineLastDayChange}
                    onChange={(v) => applyDraftPatch({ statusLineLastDayChange: v })}
                    label="Last day change values"
                  />
                </div>
                <div className="tvsc-settings-row" style={{ marginBottom: 2 }}>
                  <TvCheckbox
                    checked={draft.statusLineBuySell}
                    onChange={(v) => applyDraftPatch({ statusLineBuySell: v })}
                    label="Buy/sell buttons"
                  />
                </div>
                <div style={{ fontSize: 12, color: "#787b86", marginBottom: 14 }}>
                  Displays buy and sell buttons directly on the chart
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineBackground}
                    onChange={(v) => applyDraftPatch({ statusLineBackground: v })}
                    label="Background"
                  />
                  <BackgroundOpacitySlider
                    value={draft.statusLineBgOpacity}
                    disabled={!draft.statusLineBackground}
                    onChange={(val) => applyDraftPatch({ statusLineBgOpacity: val })}
                  />
                </div>
              </>
            )}

            {/* ---------------- TAB 3: SCALES AND LINES ---------------- */}
            {activeTab === "scalesAndLines" && (
              <>
                <div className="tvsc-settings-sec">PRICE SCALE</div>
                <div className="tvsc-settings-row">
                  <span style={{ minWidth: 136 }}>Price scale mode</span>
                  <select
                    className="tvsc-settings-select"
                    value={draft.priceScaleMode}
                    onChange={(e) =>
                      applyDraftPatch({
                        priceScaleMode: e.target.value as "normal" | "logarithmic" | "percentage",
                      })
                    }
                  >
                    <option value="normal">Regular</option>
                    <option value="logarithmic">Logarithmic</option>
                    <option value="percentage">Percentage (%)</option>
                  </select>
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.autoScale}
                    onChange={(v) => applyDraftPatch({ autoScale: v })}
                    label="Auto (fits data to screen)"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showCountdown}
                    onChange={(v) => applyDraftPatch({ showCountdown: v })}
                    label="Countdown to bar close"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showBidAsk}
                    onChange={(v) => applyDraftPatch({ showBidAsk: v })}
                    label="Bid and Ask labels & lines"
                  />
                </div>
                <div className="tvsc-settings-sec">TIME SCALE &amp; CURSOR</div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.lockVerticalCursorByTime}
                    onChange={(v) => applyDraftPatch({ lockVerticalCursorByTime: v })}
                    label="Lock vertical cursor line by time"
                  />
                </div>
              </>
            )}

            {/* ---------------- TAB 4: CANVAS ---------------- */}
            {activeTab === "canvas" && (
              <>
                <div className="tvsc-settings-sec">APPEARANCE</div>
                <div className="tvsc-settings-row">
                  <span style={{ minWidth: 136 }}>Color theme</span>
                  <select
                    className="tvsc-settings-select"
                    value={draft.theme}
                    onChange={(e) => applyDraftPatch({ theme: e.target.value as "dark" | "light" })}
                  >
                    <option value="dark">Dark (#131722)</option>
                    <option value="light">Light (#FFFFFF)</option>
                  </select>
                </div>
                <div className="tvsc-settings-row">
                  <span style={{ minWidth: 136 }}>Background</span>
                  <TvColorSwatch
                    value={draft.theme === "dark" ? draft.bgColorDark : draft.bgColorLight}
                    ariaLabel="Canvas background color"
                    onChange={(val) =>
                      applyDraftPatch(
                        draft.theme === "dark" ? { bgColorDark: val } : { bgColorLight: val },
                      )
                    }
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showGrid}
                    onChange={(v) => applyDraftPatch({ showGrid: v })}
                    label="Grid lines"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showVolume}
                    onChange={(v) => applyDraftPatch({ showVolume: v })}
                    label="Volume histogram"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showWatermark}
                    onChange={(v) => applyDraftPatch({ showWatermark: v })}
                    label="DFX Supercharts watermark"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <span style={{ minWidth: 136 }}>Bar spacing ({draft.barSpacing}px)</span>
                  <input
                    type="range"
                    min={3}
                    max={22}
                    value={draft.barSpacing}
                    onChange={(e) => applyDraftPatch({ barSpacing: Number(e.target.value) })}
                  />
                </div>
              </>
            )}

            {/* ---------------- TAB 5: TRADING ---------------- */}
            {activeTab === "trading" && (
              <>
                <div className="tvsc-settings-sec">GENERAL</div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.statusLineBuySell}
                    onChange={(v) => applyDraftPatch({ statusLineBuySell: v })}
                    label="Buy/sell buttons"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showBidAsk}
                    onChange={(v) => applyDraftPatch({ showBidAsk: v })}
                    label="Show Bid / Ask lines on chart"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showPositionsOnChart}
                    onChange={(v) => applyDraftPatch({ showPositionsOnChart: v })}
                    label="Positions & SL/TP lines on chart"
                  />
                </div>
              </>
            )}

            {/* ---------------- TAB 6: ALERTS ---------------- */}
            {activeTab === "alerts" && (
              <>
                <div className="tvsc-settings-sec">CHART ALERTS</div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showAlertLinesOnChart}
                    onChange={(v) => applyDraftPatch({ showAlertLinesOnChart: v })}
                    label="Alert price lines on chart"
                  />
                </div>
                <div style={{ fontSize: 12, color: "#787b86", lineHeight: 1.45 }}>
                  Right-click anywhere on the chart and choose <strong>Add alert... (Alt + A)</strong> to create real-time price alerts at the hovered level.
                </div>
              </>
            )}

            {/* ---------------- TAB 7: EVENTS ---------------- */}
            {activeTab === "events" && (
              <>
                <div className="tvsc-settings-sec">ECONOMIC &amp; SESSION EVENTS</div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showSessionSeparators}
                    onChange={(v) => applyDraftPatch({ showSessionSeparators: v })}
                    label="Session breaks"
                  />
                </div>
                <div className="tvsc-settings-row">
                  <TvCheckbox
                    checked={draft.showEconomicEvents}
                    onChange={(v) => applyDraftPatch({ showEconomicEvents: v })}
                    label="Economic events marker on chart"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="tvsc-settings-foot">
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="tvsc-settings-btn-outline"
              onClick={(e) => {
                e.stopPropagation();
                setTemplateMenuOpen((v) => !v);
              }}
            >
              <span>Template</span>
              <ChevronDown size={14} />
            </button>

            {templateMenuOpen && (
              <div
                className="tvsc-tv-ctx"
                style={{ position: "absolute", left: 0, bottom: 40, width: 220 }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="tvsc-tv-ctx-item"
                  onClick={() => {
                    applyDraftPatch(DEFAULT_SUPERCHART_PREFS);
                    setTemplateMenuOpen(false);
                  }}
                >
                  <span className="tvsc-tv-ctx-icon" />
                  <span>Apply defaults</span>
                  <span />
                </button>
                <button
                  type="button"
                  className="tvsc-tv-ctx-item"
                  onClick={() => setSavingTpl(true)}
                >
                  <span className="tvsc-tv-ctx-icon" />
                  <span>Save as...</span>
                  <span />
                </button>
                {savingTpl && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = tplName.trim();
                      if (!clean) return;
                      props.onSaveTemplate?.(clean, draft);
                      setTplName("");
                      setSavingTpl(false);
                      setTemplateMenuOpen(false);
                    }}
                    style={{ padding: "6px 10px", display: "flex", gap: 4 }}
                  >
                    <input
                      autoFocus
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      placeholder="Template name"
                      style={{
                        flex: 1,
                        height: 28,
                        padding: "0 8px",
                        border: "1px solid #d1d4dc",
                        borderRadius: 4,
                        fontSize: 12,
                        background: "#ffffff",
                        color: "#131722",
                      }}
                    />
                    <button type="submit" className="tvsc-settings-btn-ok" style={{ height: 28, padding: "0 10px", fontSize: 12 }}>
                      Save
                    </button>
                  </form>
                )}
                {(props.templates ?? []).length > 0 && <div className="tvsc-tv-ctx-sep" />}
                {(props.templates ?? []).map((tpl) => (
                  <div
                    key={tpl.id}
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingRight: 8 }}
                  >
                    <button
                      type="button"
                      className="tvsc-tv-ctx-item"
                      style={{ flex: 1 }}
                      onClick={() => {
                        applyDraftPatch(tpl.prefs);
                        setTemplateMenuOpen(false);
                      }}
                    >
                      <span className="tvsc-tv-ctx-icon" />
                      <span>{tpl.name}</span>
                      <span />
                    </button>
                    {props.onDeleteTemplate && (
                      <button
                        type="button"
                        onClick={() => props.onDeleteTemplate?.(tpl.id)}
                        style={{ border: "none", background: "transparent", color: "#787b86", cursor: "pointer" }}
                        title="Delete template"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="tvsc-settings-btn-outline" onClick={handleCancel}>
              Cancel
            </button>
            <button type="button" className="tvsc-settings-btn-ok" onClick={handleOk}>
              Ok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 5. GO TO DATE MODAL ---------------- */
export function GoToDateModal(props: {
  symbol: string;
  onClose: () => void;
  onGoToDate: (isoDate: string) => void;
}) {
  const symInfo = getSuperchartSymbolInfo(props.symbol);
  const [dateVal, setDateVal] = useState("2024-01-01T00:00");

  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span>Go to Date — {props.symbol}</span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body">
          <div style={{ fontSize: 12, color: "var(--tv-text-muted)" }}>
            Earliest verified history for {props.symbol}: <strong>{symInfo.earliestVerifiedDate}</strong>
          </div>
          <input
            type="datetime-local"
            className="tvsc-input"
            value={dateVal}
            onChange={(e) => setDateVal(e.target.value)}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {["2000-01-01T00:00", "2010-01-01T00:00", "2017-08-17T04:00", "2020-01-01T00:00", "2024-01-01T00:00"].map((d) => (
              <button
                key={d}
                type="button"
                className="tvsc-btn-outline"
                style={{ height: 22, fontSize: 11 }}
                onClick={() => setDateVal(d)}
              >
                {d.slice(0, 10)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="tvsc-btn-primary"
            style={{ justifyContent: "center" }}
            onClick={() => {
              props.onGoToDate(dateVal);
              props.onClose();
            }}
          >
            Jump &amp; Load Candles
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 6. QUICK ALERT MODAL ---------------- */
export function AlertCreateModal(props: {
  symbol: string;
  initialPrice: number | null;
  onCreateAlert: (a: Omit<SuperchartAlert, "id" | "status" | "createdAt">) => void;
  onClose: () => void;
}) {
  const symInfo = getSuperchartSymbolInfo(props.symbol);
  const [cond, setCond] = useState<SuperchartAlert["condition"]>("cross_above");
  const [val, setVal] = useState(
    props.initialPrice !== null ? props.initialPrice.toFixed(symInfo.decimals) : "0",
  );
  const [note, setNote] = useState("");

  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span>Create Price / Indicator Alert — {props.symbol}</span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body">
          <select
            className="tvsc-input"
            value={cond}
            onChange={(e) => setCond(e.target.value as SuperchartAlert["condition"])}
          >
            <option value="cross_above">Price Crossing Up</option>
            <option value="cross_below">Price Crossing Down</option>
            <option value="above">Price Above</option>
            <option value="below">Price Below</option>
            <option value="rsi_overbought">RSI(14) &gt;= Target</option>
            <option value="rsi_oversold">RSI(14) &lt;= Target</option>
          </select>
          <input
            type="number"
            step="any"
            className="tvsc-input"
            value={val}
            onChange={(e) => setVal(e.target.value)}
          />
          <input
            className="tvsc-input"
            placeholder="Optional note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className="tvsc-btn-primary"
            style={{ justifyContent: "center" }}
            onClick={() => {
              const num = Number(val);
              if (!Number.isFinite(num)) return;
              props.onCreateAlert({
                symbol: props.symbol,
                condition: cond,
                targetValue: num,
                ...(note.trim() ? { note: note.trim() } : {}),
              });
              props.onClose();
            }}
          >
            Save Alert
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 7. MARKET DATA PROVIDER KEYS & CSV IMPORT MODAL ---------------- */
export interface OandaClientStatusInfo {
  ok: boolean;
  configured: boolean;
  authenticated: boolean;
  environment: "practice" | "live";
  accountIdMasked: string | null;
  currency?: string;
  balance?: number;
  instrumentCount?: number;
  error?: string;
}

export function DataSettingsModal(props: {
  config: ProviderConfig;
  symbol: string;
  oandaStatus?: OandaClientStatusInfo | null;
  onSaveConfig: (cfg: ProviderConfig) => void;
  onImportCsvCandles: (candles: CandleBar[], fileName: string) => void;
  onClose: () => void;
}) {
  const [preferred, setPreferred] = useState<DataProviderId>(props.config.preferredProvider);
  const [tdKey, setTdKey] = useState(props.config.twelveDataKey ?? "");
  const [polyKey, setPolyKey] = useState(props.config.polygonKey ?? "");
  const [avKey, setAvKey] = useState(props.config.alphaVantageKey ?? "");
  const [eodKey, setEodKey] = useState(props.config.eodhdKey ?? "");
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseHistoricalFile(text);
    if (res.candles.length === 0) {
      setUploadMsg("No valid OHLC rows found in file. Expect timestamp,open,high,low,close columns.");
      return;
    }
    setUploadMsg(`Imported ${res.candles.length} real OHLC bars (${res.earliestIso} to ${res.latestIso}).`);
    props.onImportCsvCandles(res.candles, file.name);
  };

  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span>Market Data Providers &amp; CSV/JSON Upload</span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body" style={{ fontSize: 12 }}>
          <div className="tvsc-card" style={{ color: "var(--tv-text-muted)", lineHeight: 1.45 }}>
            <strong>Zero-Fake-Data Guarantee:</strong> OANDA Practice/Live (FX &amp; Metals) streams securely via backend environment credentials. Crypto pairs stream free via Binance Public API. Optional provider keys or CSV/JSON uploads are also supported.
          </div>

          {props.oandaStatus && (
            <div
              className="tvsc-card"
              style={{
                borderColor: props.oandaStatus.authenticated ? "var(--tv-bull)" : "var(--tv-bear)",
                lineHeight: 1.45,
              }}
            >
              <div style={{ fontWeight: 700, color: props.oandaStatus.authenticated ? "var(--tv-bull)" : "var(--tv-bear)" }}>
                OANDA V20 ({props.oandaStatus.environment.toUpperCase()}):{" "}
                {props.oandaStatus.authenticated
                  ? `Connected • Account ${props.oandaStatus.accountIdMasked}`
                  : "Disconnected"}
              </div>
              {props.oandaStatus.authenticated ? (
                <div style={{ fontSize: 11.5, color: "var(--tv-text-muted)", marginTop: 2 }}>
                  Verified {props.oandaStatus.instrumentCount ?? 0} instruments • Balance: {props.oandaStatus.currency ?? "USD"}{" "}
                  {typeof props.oandaStatus.balance === "number" ? props.oandaStatus.balance.toLocaleString() : "—"}
                </div>
              ) : (
                <div style={{ fontSize: 11.5, color: "var(--tv-text-muted)", marginTop: 2 }}>
                  {props.oandaStatus.error}
                </div>
              )}
            </div>
          )}

          <label style={{ display: "grid", gap: 4 }}>
            Preferred Data Provider
            <select
              className="tvsc-input"
              value={preferred}
              onChange={(e) => setPreferred(e.target.value as DataProviderId)}
            >
              <option value="auto">Auto (OANDA FX/Metals + BiQuote DXY + Binance Crypto)</option>
              <option value="oanda">OANDA V20 API (Practice / Live via Server Env)</option>
              <option value="biquote">BiQuote Free Public API (DXY Live + History)</option>
              <option value="binance">Binance Public Spot API (Crypto 1s..1M free)</option>
              <option value="twelvedata">Twelve Data</option>
              <option value="polygon">Polygon.io</option>
              <option value="alphavantage">Alpha Vantage</option>
              <option value="eodhd">EODHD</option>
            </select>
          </label>

          <input
            className="tvsc-input"
            type="password"
            placeholder="Twelve Data API Key (optional, saved locally in browser)"
            value={tdKey}
            onChange={(e) => setTdKey(e.target.value)}
          />
          <input
            className="tvsc-input"
            type="password"
            placeholder="Polygon.io API Key (optional, also enables live News)"
            value={polyKey}
            onChange={(e) => setPolyKey(e.target.value)}
          />
          <input
            className="tvsc-input"
            type="password"
            placeholder="Alpha Vantage API Key (optional)"
            value={avKey}
            onChange={(e) => setAvKey(e.target.value)}
          />
          <input
            className="tvsc-input"
            type="password"
            placeholder="EODHD API Key (optional)"
            value={eodKey}
            onChange={(e) => setEodKey(e.target.value)}
          />

          <div className="tvsc-card" style={{ display: "grid", gap: 6 }}>
            <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
              <Upload size={13} /> Upload Historical OHLCV CSV or JSON for {props.symbol}
            </div>
            <input type="file" accept=".csv,.txt,.json" onChange={handleFile} />
            {uploadMsg && <div style={{ color: "var(--tv-bull)", fontSize: 11.5 }}>{uploadMsg}</div>}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="tvsc-btn-outline" onClick={props.onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="tvsc-btn-primary"
              onClick={() => {
                props.onSaveConfig({
                  preferredProvider: preferred,
                  ...(tdKey.trim() ? { twelveDataKey: tdKey.trim() } : {}),
                  ...(polyKey.trim() ? { polygonKey: polyKey.trim() } : {}),
                  ...(avKey.trim() ? { alphaVantageKey: avKey.trim() } : {}),
                  ...(eodKey.trim() ? { eodhdKey: eodKey.trim() } : {}),
                });
                props.onClose();
              }}
            >
              Save &amp; Reload Feed
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckOpt(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
    </label>
  );
}
