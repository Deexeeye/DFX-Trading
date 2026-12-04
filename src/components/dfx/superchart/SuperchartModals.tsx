import { useMemo, useState, type ChangeEvent } from "react";
import { Plus, Search, Trash2, Upload, X } from "lucide-react";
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
  type SuperchartAlert,
  type SuperchartIndicatorInstance,
  type SuperchartPreferences,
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

/* ---------------- 4. CHART APPEARANCE & SCALE SETTINGS MODAL ---------------- */
export function ChartSettingsModal(props: {
  prefs: SuperchartPreferences;
  onUpdate: (patch: Partial<SuperchartPreferences>) => void;
  onClose: () => void;
}) {
  return (
    <div className="tvsc-modal-back" onClick={props.onClose}>
      <div className="tvsc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tvsc-modal-head">
          <span>Chart Settings</span>
          <button type="button" className="tvsc-btn" onClick={props.onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="tvsc-modal-body" style={{ fontSize: 12.5 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ display: "grid", gap: 4 }}>
              Theme
              <select
                className="tvsc-input"
                value={props.prefs.theme}
                onChange={(e) => props.onUpdate({ theme: e.target.value as "dark" | "light" })}
              >
                <option value="dark">TradingView Dark (#131722)</option>
                <option value="light">TradingView Light (#FFFFFF)</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4 }}>
              Canvas Background ({props.prefs.theme})
              <input
                type="color"
                value={props.prefs.theme === "dark" ? props.prefs.bgColorDark : props.prefs.bgColorLight}
                onChange={(e) =>
                  props.onUpdate(
                    props.prefs.theme === "dark"
                      ? { bgColorDark: e.target.value }
                      : { bgColorLight: e.target.value },
                  )
                }
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              Bull Candle Body
              <input
                type="color"
                value={props.prefs.bullColor}
                onChange={(e) => props.onUpdate({ bullColor: e.target.value, wickBullColor: e.target.value })}
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              Bear Candle Body
              <input
                type="color"
                value={props.prefs.bearColor}
                onChange={(e) => props.onUpdate({ bearColor: e.target.value, wickBearColor: e.target.value })}
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <CheckOpt label="Grid Lines" checked={props.prefs.showGrid} onChange={(v) => props.onUpdate({ showGrid: v })} />
            <CheckOpt label="Volume Overlay" checked={props.prefs.showVolume} onChange={(v) => props.onUpdate({ showVolume: v })} />
            <CheckOpt label="Session Separators" checked={props.prefs.showSessionSeparators} onChange={(v) => props.onUpdate({ showSessionSeparators: v })} />
            <CheckOpt label="Bar Close Countdown" checked={props.prefs.showCountdown} onChange={(v) => props.onUpdate({ showCountdown: v })} />
            <CheckOpt label="Bid / Ask Horizontal Lines" checked={props.prefs.showBidAsk} onChange={(v) => props.onUpdate({ showBidAsk: v })} />
            <CheckOpt label="DFX SUPERCHARTS Watermark" checked={props.prefs.showWatermark} onChange={(v) => props.onUpdate({ showWatermark: v })} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ display: "grid", gap: 4 }}>
              Price Scale Mode
              <select
                className="tvsc-input"
                value={props.prefs.priceScaleMode}
                onChange={(e) =>
                  props.onUpdate({
                    priceScaleMode: e.target.value as "normal" | "logarithmic" | "percentage",
                  })
                }
              >
                <option value="normal">Regular Linear</option>
                <option value="logarithmic">Logarithmic</option>
                <option value="percentage">Percentage (%)</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4 }}>
              Bar Spacing ({props.prefs.barSpacing}px)
              <input
                type="range"
                min={3}
                max={22}
                value={props.prefs.barSpacing}
                onChange={(e) => props.onUpdate({ barSpacing: Number(e.target.value) })}
              />
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
            <button
              type="button"
              className="tvsc-btn-outline"
              onClick={() => props.onUpdate(DEFAULT_SUPERCHART_PREFS)}
            >
              Reset Defaults
            </button>
            <button type="button" className="tvsc-btn-primary" onClick={props.onClose}>
              Done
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
