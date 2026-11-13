import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Plus, Target, Trash2, TrendingDown, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import type { BacktestResult, BacktestTrade, ChecklistItem, CustomChecklist, TradeDirection } from "./types";
import {
  DEFAULT_CHECKLISTS,
  DEFAULT_SCENARIOS,
  DEFAULT_SYMBOLS,
  loadStoredChecklists,
  persistChecklists,
} from "./backtesting-storage";
import { getLocalDateString } from "@/lib/trading";

interface BacktestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (trade: BacktestTrade) => Promise<void> | void;
  nextTradeNumber: number;
  initialTrade?: BacktestTrade | null;
  userId?: string;
}

export function BacktestFormModal({
  isOpen,
  onClose,
  onSave,
  nextTradeNumber,
  initialTrade,
  userId,
}: BacktestFormModalProps) {
  // Checklists
  const [availableChecklists, setAvailableChecklists] = useState<CustomChecklist[]>(() =>
    loadStoredChecklists(userId),
  );
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>(
    initialTrade?.checklist_id || availableChecklists[0]?.id || DEFAULT_CHECKLISTS[0]?.id || "",
  );

  // Symbols & Scenarios
  const [symbols, setSymbols] = useState<string[]>(DEFAULT_SYMBOLS);
  const [scenarios, setScenarios] = useState<string[]>(DEFAULT_SCENARIOS);
  const [newSymbolInput, setNewSymbolInput] = useState("");
  const [showAddSymbolModal, setShowAddSymbolModal] = useState(false);

  // Form Fields
  const [tradeNumber, setTradeNumber] = useState<number>(
    initialTrade?.trade_number ?? nextTradeNumber,
  );
  const [tradeDate, setTradeDate] = useState<string>(
    initialTrade?.trade_date || getLocalDateString(),
  );
  const [symbol, setSymbol] = useState<string>(initialTrade?.symbol || "EURUSD");
  const [direction, setDirection] = useState<TradeDirection>(initialTrade?.direction || "Buy");
  const [scenario, setScenario] = useState<string>(initialTrade?.scenario || "S1");
  const [slPips, setSlPips] = useState<string>(
    initialTrade?.sl_pips != null ? String(initialTrade.sl_pips) : "15",
  );
  const [tpPips, setTpPips] = useState<string>(
    initialTrade?.tp_pips != null ? String(initialTrade.tp_pips) : "30",
  );
  const [entryPrice, setEntryPrice] = useState<string>(
    initialTrade?.entry_price != null ? String(initialTrade.entry_price) : "",
  );
  const [exitPrice, setExitPrice] = useState<string>(
    initialTrade?.exit_price != null ? String(initialTrade.exit_price) : "",
  );

  // Checklist items
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>(() => {
    if (initialTrade?.checklist_items && initialTrade.checklist_items.length > 0) {
      return initialTrade.checklist_items;
    }
    const ch = availableChecklists.find((c) => c.id === selectedChecklistId) || availableChecklists[0];
    return (ch?.items || []).map((text, idx) => ({
      id: `item-${idx}-${Date.now()}`,
      text,
      completed: false,
    }));
  });

  const [newChecklistItemText, setNewChecklistItemText] = useState("");

  // Chart URLs & Previews
  const [chart5UrlInput, setChart5UrlInput] = useState(initialTrade?.chart_5min_url || "");
  const [chart5Preview, setChart5Preview] = useState(initialTrade?.chart_5min_url || "");

  const [chart15UrlInput, setChart15UrlInput] = useState(initialTrade?.chart_15min_url || "");
  const [chart15Preview, setChart15Preview] = useState(initialTrade?.chart_15min_url || "");

  // Notes & Result
  const [notes, setNotes] = useState(initialTrade?.notes || "");
  const [result, setResult] = useState<BacktestResult | null>(initialTrade?.result || null);

  // Is saving
  const [isSaving, setIsSaving] = useState(false);

  // Sync state if initialTrade changes or on open
  useEffect(() => {
    if (isOpen) {
      if (initialTrade) {
        setTradeNumber(initialTrade.trade_number);
        setTradeDate(initialTrade.trade_date);
        setSymbol(initialTrade.symbol);
        setDirection(initialTrade.direction);
        setScenario(initialTrade.scenario);
        setSlPips(initialTrade.sl_pips != null ? String(initialTrade.sl_pips) : "");
        setTpPips(initialTrade.tp_pips != null ? String(initialTrade.tp_pips) : "");
        setEntryPrice(initialTrade.entry_price != null ? String(initialTrade.entry_price) : "");
        setExitPrice(initialTrade.exit_price != null ? String(initialTrade.exit_price) : "");
        setChecklistItems(initialTrade.checklist_items);
        setSelectedChecklistId(initialTrade.checklist_id);
        setChart5UrlInput(initialTrade.chart_5min_url || "");
        setChart5Preview(initialTrade.chart_5min_url || "");
        setChart15UrlInput(initialTrade.chart_15min_url || "");
        setChart15Preview(initialTrade.chart_15min_url || "");
        setNotes(initialTrade.notes || "");
        setResult(initialTrade.result);
      } else {
        setTradeNumber(nextTradeNumber);
        setTradeDate(getLocalDateString());
        setSymbol("EURUSD");
        setDirection("Buy");
        setScenario("S1");
        setSlPips("15");
        setTpPips("30");
        setEntryPrice("");
        setExitPrice("");
        const ch = availableChecklists[0] || DEFAULT_CHECKLISTS[0];
        const checklistId = ch?.id || "default";
        const checklistItemsList = ch?.items || [];
        setSelectedChecklistId(checklistId);
        setChecklistItems(
          checklistItemsList.map((text, idx) => ({
            id: `item-${idx}-${Date.now()}`,
            text,
            completed: false,
          })),
        );
        setChart5UrlInput("");
        setChart5Preview("");
        setChart15UrlInput("");
        setChart15Preview("");
        setNotes("");
        setResult(null);
      }
    }
  }, [isOpen, initialTrade, nextTradeNumber, availableChecklists]);

  // Handle Checklist Switching
  const handleSelectChecklist = (id: string) => {
    setSelectedChecklistId(id);
    const matched = availableChecklists.find((c) => c.id === id);
    if (matched) {
      setChecklistItems(
        matched.items.map((text, idx) => ({
          id: `item-${idx}-${Date.now()}`,
          text,
          completed: false,
        })),
      );
    }
  };

  // Toggle item completed
  const handleToggleItem = (id: string) => {
    setChecklistItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item)),
    );
  };

  // Add custom checklist item
  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistItemText.trim()) return;
    setChecklistItems((prev) => [
      ...prev,
      {
        id: `custom-item-${Date.now()}`,
        text: newChecklistItemText.trim(),
        completed: false,
      },
    ]);
    setNewChecklistItemText("");
  };

  // Delete checklist item
  const handleDeleteChecklistItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChecklistItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Create custom checklist template
  const handleCreateNewChecklist = () => {
    const name = window.prompt("Enter a name for your new custom checklist:");
    if (!name || !name.trim()) return;

    const newId = `custom-ch-${Date.now()}`;
    const newChecklist: CustomChecklist = {
      id: newId,
      name: name.trim(),
      items: [
        "Higher Timeframe Trend Alignment",
        "Key Liquidity Confirmation",
        "Entry Signal Triggered",
      ],
    };

    const updated = [...availableChecklists, newChecklist];
    setAvailableChecklists(updated);
    persistChecklists(updated, userId);
    setSelectedChecklistId(newId);
    setChecklistItems(
      newChecklist.items.map((text, idx) => ({
        id: `item-${idx}-${Date.now()}`,
        text,
        completed: false,
      })),
    );
    toast.success(`Checklist "${name}" created!`);
  };

  // Add custom symbol
  const handleAddCustomSymbol = () => {
    if (!newSymbolInput.trim()) return;
    const clean = newSymbolInput.trim().toUpperCase();
    if (!symbols.includes(clean)) {
      setSymbols((prev) => [...prev, clean]);
    }
    setSymbol(clean);
    setNewSymbolInput("");
    setShowAddSymbolModal(false);
    toast.success(`Symbol ${clean} added!`);
  };

  // Completed count
  const completedCount = checklistItems.filter((i) => i.completed).length;

  // Handle Cancel
  const handleCancel = () => {
    onClose();
  };

  // Handle Save
  const handleSave = async () => {
    if (!result) {
      toast.error("Please select a backtest result: WIN or LOSS.");
      return;
    }

    if (!symbol.trim()) {
      toast.error("Please specify a trading symbol.");
      return;
    }

    setIsSaving(true);

    try {
      const activeChecklist = availableChecklists.find((c) => c.id === selectedChecklistId);

      const record: BacktestTrade = {
        id: initialTrade?.id || `bt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        ...(userId ? { user_id: userId } : {}),
        trade_number: Number(tradeNumber) || nextTradeNumber,
        trade_date: tradeDate || getLocalDateString(),
        symbol: symbol.toUpperCase(),
        direction,
        scenario,
        entry_price: entryPrice ? parseFloat(entryPrice) : null,
        exit_price: exitPrice ? parseFloat(exitPrice) : null,
        sl_pips: slPips ? parseFloat(slPips) : null,
        tp_pips: tpPips ? parseFloat(tpPips) : null,
        checklist_id: selectedChecklistId,
        checklist_name: activeChecklist?.name || "Execution Checklist",
        checklist_items: checklistItems,
        chart_5min_url: chart5Preview.trim(),
        chart_15min_url: chart15Preview.trim(),
        notes: notes.trim(),
        result,
        created_at: initialTrade?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      await onSave(record);
      toast.success(`Backtest #${record.trade_number} (${record.symbol}) saved successfully!`);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save backtest trade.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="dfx-backtest-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving) handleCancel();
      }}
      role="presentation"
    >
      <div
        className="new-account-modal backtest-modal-card"
        role="dialog"
        aria-labelledby="modal-title"
        aria-modal="true"
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
      >
        {/* Modal Header (Fixed at top) */}
        <div className="new-account-header backtest-modal-header">
          <div className="new-account-title-group">
            <Target className="new-account-wallet-icon" />
            <h3 id="modal-title" className="new-account-title">
              {initialTrade ? `Edit Backtest #${initialTrade.trade_number}` : "New Backtest Trade"}
            </h3>
          </div>
          <button
            type="button"
            className="new-account-close-btn"
            onClick={handleCancel}
            disabled={isSaving}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body (Independently scrollable) */}
        <div className="backtest-modal-body">
          {/* Row 1: Trade Number & Date */}
          <div className="new-account-row">
            <div className="new-account-field">
              <label className="new-account-label">Trade No.</label>
              <input
                type="number"
                className="new-account-input mono"
                value={tradeNumber}
                onChange={(e) => setTradeNumber(Number(e.target.value))}
              />
            </div>

            <div className="new-account-field">
              <label className="new-account-label">Date</label>
              <input
                type="date"
                className="new-account-input"
                value={tradeDate}
                onChange={(e) => setTradeDate(e.target.value)}
              />
            </div>
          </div>

          {/* Row 2: Symbol & Direction */}
          <div className="new-account-row">
            <div className="new-account-field">
              <label className="new-account-label">Symbol / Instrument</label>
              <div className="backtest-symbol-select-wrap">
                <select
                  className="new-account-select"
                  style={{ flex: 1 }}
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                >
                  {symbols.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="backtest-symbol-add-btn"
                  onClick={() => setShowAddSymbolModal(true)}
                  title="Add custom symbol"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div className="new-account-field">
              <label className="new-account-label">Direction</label>
              <select
                className="new-account-select"
                value={direction}
                onChange={(e) => setDirection(e.target.value as TradeDirection)}
              >
                <option value="Buy">Buy (Long)</option>
                <option value="Sell">Sell (Short)</option>
              </select>
            </div>
          </div>

          {/* Row 3: Scenario & Risk (SL / TP pips) */}
          <div className="new-account-row">
            <div className="new-account-field">
              <label className="new-account-label">Scenario</label>
              <select
                className="new-account-select"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
              >
                {scenarios.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>

            <div className="new-account-field">
              <label className="new-account-label">SL / TP (Pips)</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <input
                  type="number"
                  step="0.1"
                  className="new-account-input mono"
                  placeholder="SL: 15"
                  value={slPips}
                  onChange={(e) => setSlPips(e.target.value)}
                />
                <input
                  type="number"
                  step="0.1"
                  className="new-account-input mono"
                  placeholder="TP: 30"
                  value={tpPips}
                  onChange={(e) => setTpPips(e.target.value)}
                />
              </div>
            </div>

            <div className="new-account-field">
              <label className="new-account-label">Entry / Exit Price (Optional)</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <input
                  type="number"
                  step="any"
                  className="new-account-input mono"
                  placeholder="Entry Price"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                />
                <input
                  type="number"
                  step="any"
                  className="new-account-input mono"
                  placeholder="Exit Price"
                  value={exitPrice}
                  onChange={(e) => setExitPrice(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* SECTION: Confirmation Checklist */}
          <div className="new-account-field">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 2,
              }}
            >
              <label className="new-account-label">Confirmation Checklist</label>
              <span className="backtest-checklist-badge">
                {completedCount}/{checklistItems.length} Checked
              </span>
            </div>

            <div className="backtest-checklist-controls">
              <select
                className="new-account-select"
                style={{ flex: 1, height: 38, fontSize: 13 }}
                value={selectedChecklistId}
                onChange={(e) => handleSelectChecklist(e.target.value)}
              >
                {availableChecklists.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="backtest-checklist-add-btn"
                onClick={handleCreateNewChecklist}
              >
                <Plus size={14} /> Custom
              </button>
            </div>

            <div className="backtest-checklist-items">
              {checklistItems.map((item) => (
                <div
                  key={item.id}
                  className={`backtest-checklist-row ${item.completed ? "completed" : ""}`}
                  onClick={() => handleToggleItem(item.id)}
                >
                  <div className="backtest-checkbox">
                    {item.completed && <Check size={13} strokeWidth={3} />}
                  </div>
                  <span className="backtest-checklist-text">{item.text}</span>
                  <button
                    type="button"
                    className="backtest-checklist-del-btn"
                    onClick={(e: React.MouseEvent) => handleDeleteChecklistItem(item.id, e)}
                    title="Remove item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddChecklistItem} className="backtest-add-item-form">
              <input
                type="text"
                className="new-account-input"
                style={{ height: 38, fontSize: 13 }}
                placeholder="+ Add another rule..."
                value={newChecklistItemText}
                onChange={(e) => setNewChecklistItemText(e.target.value)}
              />
              <button type="submit" className="backtest-btn-add-rule">
                Add
              </button>
            </form>
          </div>

          {/* SECTION: Chart Snapshots */}
          <div className="new-account-field">
            <label className="new-account-label">Chart Snapshots</label>

            {/* 5m Chart */}
            <div className="backtest-chart-box">
              <span className="backtest-chart-label">5 Min Chart</span>
              <div className="backtest-chart-input-row">
                <input
                  type="url"
                  className="new-account-input"
                  style={{ height: 38, fontSize: 13 }}
                  placeholder="Paste 5m TradingView chart URL..."
                  value={chart5UrlInput}
                  onChange={(e) => setChart5UrlInput(e.target.value)}
                />
                <button
                  type="button"
                  className="backtest-btn-apply"
                  onClick={() => setChart5Preview(chart5UrlInput)}
                >
                  Apply
                </button>
              </div>

              {chart5Preview && (
                <div className="backtest-chart-preview">
                  <img
                    src={chart5Preview}
                    alt="5m Preview"
                    onError={() => toast.error("Could not load 5m image. Verify the URL.")}
                  />
                  <button
                    type="button"
                    className="backtest-chart-remove-btn"
                    onClick={() => {
                      setChart5Preview("");
                      setChart5UrlInput("");
                    }}
                    title="Remove 5m chart"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>

            {/* 15m Chart */}
            <div className="backtest-chart-box" style={{ marginTop: 8 }}>
              <span className="backtest-chart-label">15 Min Chart</span>
              <div className="backtest-chart-input-row">
                <input
                  type="url"
                  className="new-account-input"
                  style={{ height: 38, fontSize: 13 }}
                  placeholder="Paste 15m TradingView chart URL..."
                  value={chart15UrlInput}
                  onChange={(e) => setChart15UrlInput(e.target.value)}
                />
                <button
                  type="button"
                  className="backtest-btn-apply"
                  onClick={() => setChart15Preview(chart15UrlInput)}
                >
                  Apply
                </button>
              </div>

              {chart15Preview && (
                <div className="backtest-chart-preview">
                  <img
                    src={chart15Preview}
                    alt="15m Preview"
                    onError={() => toast.error("Could not load 15m image. Verify the URL.")}
                  />
                  <button
                    type="button"
                    className="backtest-chart-remove-btn"
                    onClick={() => {
                      setChart15Preview("");
                      setChart15UrlInput("");
                    }}
                    title="Remove 15m chart"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* SECTION: Notes / Execution Context */}
          <div className="new-account-field">
            <label className="new-account-label">Notes & Execution Context (Optional)</label>
            <textarea
              className="new-account-input backtest-notes-textarea"
              placeholder="Key observations, psychological factors, reasons for entry or exit..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* SECTION: Result (WIN / LOSS) */}
          <div className="new-account-field">
            <label className="new-account-label">Backtest Result *</label>
            <div className="backtest-result-grid">
              <button
                type="button"
                className={`backtest-result-btn win ${result === "WIN" ? "active" : ""}`}
                onClick={() => setResult("WIN")}
              >
                <TrendingUp size={16} /> WIN
              </button>
              <button
                type="button"
                className={`backtest-result-btn loss ${result === "LOSS" ? "active" : ""}`}
                onClick={() => setResult("LOSS")}
              >
                <TrendingDown size={16} /> LOSS
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer (Fixed at bottom) */}
        <div className="backtest-modal-footer">
          <button
            type="button"
            className="backtest-modal-cancel-btn"
            onClick={handleCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="new-account-submit-btn backtest-modal-save-btn"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : initialTrade ? "Update Backtest" : "Save Backtest"}
          </button>
        </div>
      </div>

      {/* Add Custom Symbol Sub-Modal */}
      {showAddSymbolModal && (
        <div
          className="dfx-backtest-modal-backdrop"
          style={{ zIndex: 10001 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowAddSymbolModal(false);
          }}
          role="presentation"
        >
          <div
            className="new-account-modal"
            style={{ maxWidth: 360, padding: "22px 24px" }}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            <div className="new-account-header" style={{ marginBottom: 16 }}>
              <h3 className="new-account-title" style={{ fontSize: 17 }}>
                Add Custom Symbol
              </h3>
              <button
                type="button"
                className="new-account-close-btn"
                onClick={() => setShowAddSymbolModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="new-account-field">
              <label className="new-account-label">Symbol / Instrument</label>
              <input
                type="text"
                className="new-account-input"
                style={{ textTransform: "uppercase" }}
                placeholder="e.g. BTCUSD, US500, XAUUSD"
                value={newSymbolInput}
                onChange={(e) => setNewSymbolInput(e.target.value)}
                autoFocus
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
              <button
                type="button"
                className="backtest-modal-cancel-btn"
                style={{ height: 40, padding: "0 16px" }}
                onClick={() => setShowAddSymbolModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="new-account-submit-btn backtest-modal-save-btn"
                style={{ height: 40, padding: "0 18px", marginTop: 0 }}
                onClick={handleAddCustomSymbol}
              >
                Add Symbol
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
