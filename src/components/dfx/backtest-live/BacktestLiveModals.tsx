import { useState, type ChangeEvent } from "react";
import { X, Search, Plus, Upload, Check, Database, ShieldCheck } from "lucide-react";
import {
  DEFAULT_INDICATORS,
  DEFAULT_WATCHLIST_CATALOG,
  type CandleBar,
  type ChartSettings,
  type DataProviderId,
  type IndicatorId,
  type ProviderConfig,
  type Timeframe,
} from "./types";
import { parseHistoricalFile } from "@/lib/market-data/csv-importer";
import { getActiveRollingWindow } from "@/lib/market-data/rolling-retention";

/* -------------------- 1. SYMBOL SEARCH / ADD MODAL -------------------- */
export function SymbolSearchModal({
  mode,
  watchlist,
  onSelectSymbol,
  onAddToWatchlist,
  onClose,
}: {
  mode: "switch" | "add";
  watchlist: string[];
  onSelectSymbol: (sym: string) => void;
  onAddToWatchlist: (sym: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const cleanQ = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  const matches = DEFAULT_WATCHLIST_CATALOG.filter(
    (s) =>
      !query.trim() ||
      s.symbol.includes(cleanQ) ||
      s.displayName.toUpperCase().includes(query.trim().toUpperCase()),
  );

  const exactInCatalog = DEFAULT_WATCHLIST_CATALOG.some((s) => s.symbol === cleanQ);

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 500 }}>
        <div className="modal-head">
          <h3>{mode === "add" ? "Add Symbol to Watchlist" : "Symbol Search"}</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ position: "relative", marginBottom: 12 }}>
          <Search
            size={15}
            style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-3)" }}
          />
          <input
            autoFocus
            className="dfx-input"
            placeholder="Search symbol (e.g. XAUUSD, EURUSD, NAS100, BTCUSD)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ paddingLeft: 34 }}
          />
        </div>

        <div style={{ maxHeight: 320, overflowY: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
          {matches.map((s) => {
            const inList = watchlist.includes(s.symbol);
            return (
              <div
                key={s.symbol}
                className="btl-stat-mini"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  padding: "8px 10px",
                }}
                onClick={() => {
                  if (mode === "add") {
                    onAddToWatchlist(s.symbol);
                  } else {
                    onSelectSymbol(s.symbol);
                  }
                  onClose();
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span className="btl-sym-dot" style={{ background: s.badgeColor }}>
                    {s.badgeCode.slice(0, 2)}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{s.symbol}</div>
                    <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                      {s.displayName} • {s.assetClass}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: 10.5, color: "var(--text-3)" }}>
                  {inList ? <span style={{ color: "#089981", fontWeight: 600 }}>In Watchlist</span> : <span>Add +</span>}
                </div>
              </div>
            );
          })}

          {cleanQ.length >= 3 && !exactInCatalog && (
            <button
              type="button"
              className="btl-btn-gradient"
              style={{ justifyContent: "center", padding: 10, marginTop: 4 }}
              onClick={() => {
                onAddToWatchlist(cleanQ);
                onSelectSymbol(cleanQ);
                onClose();
              }}
            >
              <Plus size={14} />
              <span>Use Custom Ticker "{cleanQ}"</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------- 2. INDICATORS MODAL -------------------- */
export function IndicatorsModal({
  active,
  onToggle,
  onClose,
}: {
  active: IndicatorId[];
  onToggle: (id: IndicatorId) => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 440 }}>
        <div className="modal-head">
          <h3>Technical Indicators</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12 }}>
          Calculated live directly over loaded &amp; replayed candles without future leak.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 360, overflowY: "auto" }}>
          {DEFAULT_INDICATORS.map((ind) => {
            const on = active.includes(ind.id);
            return (
              <button
                key={ind.id}
                type="button"
                onClick={() => onToggle(ind.id)}
                className="btl-stat-mini"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  padding: "9px 12px",
                  borderColor: on ? "#FF3D00" : undefined,
                  background: on ? "rgba(255, 61, 0, 0.08)" : undefined,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: "50%", background: ind.color }} />
                  <div style={{ textAlign: "left" }}>
                    <div style={{ fontWeight: 700, fontSize: 12.5 }}>{ind.name}</div>
                    <div style={{ fontSize: 10.5, color: "var(--text-3)" }}>
                      {ind.pane === "overlay" ? "Main Chart Overlay" : "Lower Oscillator Pane"}
                    </div>
                  </div>
                </div>
                {on && <Check size={16} style={{ color: "#FF3D00" }} />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------- 3. CHART SETTINGS MODAL -------------------- */
export function ChartSettingsModal({
  settings,
  onUpdate,
  onClose,
}: {
  settings: ChartSettings;
  onUpdate: (s: ChartSettings) => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-head">
          <h3>Chart Appearance &amp; Scale Settings</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 600 }}>Bullish Candle</label>
              <input
                type="color"
                value={settings.bullColor}
                onChange={(e) => onUpdate({ ...settings, bullColor: e.target.value })}
                style={{ width: "100%", height: 36, borderRadius: 8, cursor: "pointer" }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 600 }}>Bearish Candle</label>
              <input
                type="color"
                value={settings.bearColor}
                onChange={(e) => onUpdate({ ...settings, bearColor: e.target.value })}
                style={{ width: "100%", height: 36, borderRadius: 8, cursor: "pointer" }}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
              <span>Show Gridlines</span>
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => onUpdate({ ...settings, showGrid: e.target.checked })}
              />
            </label>
            <label style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
              <span>Show Volume Histogram</span>
              <input
                type="checkbox"
                checked={settings.showVolume}
                onChange={(e) => onUpdate({ ...settings, showVolume: e.target.checked })}
              />
            </label>
            <label style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
              <span>Show DFX TRADING Watermark</span>
              <input
                type="checkbox"
                checked={settings.showWatermark}
                onChange={(e) => onUpdate({ ...settings, showWatermark: e.target.checked })}
              />
            </label>
            <label style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
              <span>Auto Fit Price Scale</span>
              <input
                type="checkbox"
                checked={settings.autoScale}
                onChange={(e) => onUpdate({ ...settings, autoScale: e.target.checked })}
              />
            </label>
          </div>

          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600 }}>Price Scale Mode</label>
            <select
              className="dfx-input"
              value={settings.priceScaleMode}
              onChange={(e) =>
                onUpdate({
                  ...settings,
                  priceScaleMode: e.target.value as ChartSettings["priceScaleMode"],
                })
              }
            >
              <option value="normal">Regular (Linear)</option>
              <option value="logarithmic">Logarithmic</option>
              <option value="percentage">Percentage (%)</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 4. DATA FEED & HISTORICAL CSV MODAL -------------------- */
export function DataFeedModal({
  symbol,
  timeframe,
  config,
  onSaveConfig,
  onImportHistoricalCandles,
  earliestDateLoaded,
  loadedCount,
  onClose,
}: {
  symbol: string;
  timeframe: Timeframe;
  config: ProviderConfig;
  onSaveConfig: (cfg: ProviderConfig) => void;
  onImportHistoricalCandles: (candles: CandleBar[], label: string) => Promise<void>;
  earliestDateLoaded: string | null;
  loadedCount: number;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ProviderConfig>(config);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const rolling = getActiveRollingWindow();

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseHistoricalFile(text);
      if (parsed.candles.length === 0) {
        setImportError("Could not locate valid OHLCV rows in file (expected time/date, open, high, low, close).");
      } else {
        await onImportHistoricalCandles(parsed.candles, file.name);
        onClose();
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to parse historical data file.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 540 }}>
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Database size={18} style={{ color: "#FF3D00" }} />
            <h3>Market Data Feed &amp; Historical Manager</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: "76vh", overflowY: "auto" }}>
          {/* Automatic Yearly Rolling Window Policy Info */}
          <div
            className="btl-stat-mini"
            style={{
              background: "rgba(16, 185, 129, 0.08)",
              borderColor: "rgba(16, 185, 129, 0.25)",
              padding: "10px 12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 12 }}>
              <ShieldCheck size={15} style={{ color: "#10b981" }} />
              <span>Rolling Window Active: {rolling.startYear} → {rolling.endYear} (Present)</span>
            </div>
            <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 4 }}>
              Loaded for {symbol} ({timeframe}): <strong>{loadedCount.toLocaleString()}</strong> real bars
              {earliestDateLoaded ? ` starting from ${earliestDateLoaded}` : ""}. Drawings kept for current &amp; prior year automatically.
            </div>
          </div>

          {/* Preferred Provider & API Keys */}
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, display: "block", marginBottom: 4 }}>
              Preferred Historical Market Data Provider
            </label>
            <select
              className="dfx-input"
              value={draft.preferredProvider}
              onChange={(e) => setDraft({ ...draft, preferredProvider: e.target.value as DataProviderId })}
            >
              <option value="auto">Auto (OANDA FX/Metals → BiQuote DXY → Binance Crypto)</option>
              <option value="oanda">OANDA V20 API (Practice / Live via Server Env)</option>
              <option value="biquote">BiQuote Free Public API (DXY Live + History)</option>
              <option value="binance">Binance Public Spot API (BTCUSD, 2017–Present, No Key Required)</option>
              <option value="twelvedata">Twelve Data (FX / XAUUSD / Indices / Crypto)</option>
              <option value="polygon">Polygon.io / Massive (45s &amp; Intraday Multi-Asset)</option>
              <option value="alphavantage">Alpha Vantage FX (Daily/Intraday FX)</option>
              <option value="eodhd">EODHD (Daily/Weekly/Monthly since 2000)</option>
            </select>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600 }}>Twelve Data API Key</label>
              <input
                type="password"
                className="dfx-input"
                placeholder="TWELVE_DATA_API_KEY"
                value={draft.twelveDataKey || ""}
                onChange={(e) => setDraft({ ...draft, twelveDataKey: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600 }}>Polygon.io API Key (45s+)</label>
              <input
                type="password"
                className="dfx-input"
                placeholder="POLYGON_API_KEY"
                value={draft.polygonKey || ""}
                onChange={(e) => setDraft({ ...draft, polygonKey: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600 }}>Alpha Vantage Key</label>
              <input
                type="password"
                className="dfx-input"
                placeholder="ALPHA_VANTAGE_API_KEY"
                value={draft.alphaVantageKey || ""}
                onChange={(e) => setDraft({ ...draft, alphaVantageKey: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600 }}>EODHD API Key</label>
              <input
                type="password"
                className="dfx-input"
                placeholder="EODHD_API_KEY"
                value={draft.eodhdKey || ""}
                onChange={(e) => setDraft({ ...draft, eodhdKey: e.target.value })}
              />
            </div>
          </div>

          {/* Historical CSV / JSON Import */}
          <div
            className="btl-stat-mini"
            style={{ padding: "12px", borderStyle: "dashed", borderWidth: 1.5 }}
          >
            <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>
              Import Real Historical CSV / JSON (2000–Present)
            </div>
            <p style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 8 }}>
              Supports MetaTrader (MT4/MT5), TradingView, Dukascopy, and generic OHLCV CSV/JSON exports. Imported data is cached locally in IndexedDB by year and resampled cleanly across timeframes.
            </p>
            <label className="btl-btn-outline" style={{ display: "inline-flex", cursor: "pointer" }}>
              <Upload size={13} />
              <span>{importing ? "Parsing file..." : `Upload CSV / JSON for ${symbol}`}</span>
              <input
                type="file"
                accept=".csv,.txt,.json"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
            </label>
            {importError && (
              <div style={{ color: "#F23645", fontSize: 11, marginTop: 6 }}>{importError}</div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btl-btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btl-btn-gradient"
              onClick={() => {
                onSaveConfig(draft);
                onClose();
              }}
            >
              Save &amp; Connect Feed
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
