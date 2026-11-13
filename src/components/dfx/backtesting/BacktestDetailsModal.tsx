import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Scale,
  Target,
  Trash2,
  X,
} from "lucide-react";
import type { BacktestTrade } from "./types";

interface BacktestDetailsModalProps {
  trade: BacktestTrade | null;
  onClose: () => void;
  onEdit: (trade: BacktestTrade) => void;
  onDelete: (id: string) => void;
}

export function BacktestDetailsModal({
  trade,
  onClose,
  onEdit,
  onDelete,
}: BacktestDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<"5m" | "15m">("5m");

  if (!trade) return null;

  const has5m = Boolean(trade.chart_5min_url);
  const has15m = Boolean(trade.chart_15min_url);
  const currentChartUrl =
    activeTab === "5m" ? trade.chart_5min_url || trade.chart_15min_url : trade.chart_15min_url || trade.chart_5min_url;

  const completedCount = trade.checklist_items.filter((i) => i.completed).length;

  const handleDelete = () => {
    if (window.confirm(`Are you sure you want to delete Backtest #${trade.trade_number} (${trade.symbol})?`)) {
      onDelete(trade.id);
      onClose();
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="dfx-backtest-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        className="new-account-modal backtest-details-modal-card"
        role="dialog"
        aria-labelledby="details-modal-title"
        aria-modal="true"
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="new-account-header backtest-modal-header">
          <div className="new-account-title-group">
            <span
              className={`dfx-card-badge-result ${trade.result.toLowerCase()}`}
              style={{ position: "static" }}
            >
              {trade.result}
            </span>
            <h3 id="details-modal-title" className="new-account-title">
              {trade.symbol} — Trade #{trade.trade_number}
            </h3>
          </div>
          <button
            type="button"
            className="new-account-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="backtest-modal-body">
          {/* Metadata Bar */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: 12,
              background: "var(--bg, #F8FAFC)",
              padding: "14px 16px",
              borderRadius: "12px",
              border: "1px solid var(--border, #E5E7EB)",
            }}
          >
            <div>
              <span className="dfx-metric-label">Direction</span>
              <div style={{ marginTop: 4 }}>
                <span className={`dfx-badge-dir ${trade.direction.toLowerCase()}`}>
                  {trade.direction}
                </span>
              </div>
            </div>

            <div>
              <span className="dfx-metric-label">Scenario</span>
              <div style={{ marginTop: 4 }}>
                <span className="dfx-badge-scenario">{trade.scenario}</span>
              </div>
            </div>

            <div>
              <span className="dfx-metric-label">Date</span>
              <div
                style={{
                  marginTop: 4,
                  fontSize: 13,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Calendar size={13} color="#94A3B8" /> {trade.trade_date}
              </div>
            </div>

            <div>
              <span className="dfx-metric-label">Risk Parameters</span>
              <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700 }} className="mono">
                SL: {trade.sl_pips != null ? `${trade.sl_pips} p` : "—"} | TP:{" "}
                {trade.tp_pips != null ? `${trade.tp_pips} p` : "—"}
              </div>
            </div>

            {(trade.entry_price != null || trade.exit_price != null) && (
              <div>
                <span className="dfx-metric-label">Entry / Exit</span>
                <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700 }} className="mono">
                  {trade.entry_price != null ? trade.entry_price : "—"} →{" "}
                  {trade.exit_price != null ? trade.exit_price : "—"}
                </div>
              </div>
            )}

            <div>
              <span className="dfx-metric-label">Checklist Score</span>
              <div
                style={{
                  marginTop: 4,
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#FF6A00",
                }}
              >
                {completedCount} / {trade.checklist_items.length} (
                {trade.checklist_items.length > 0
                  ? Math.round((completedCount / trade.checklist_items.length) * 100)
                  : 0}
                %)
              </div>
            </div>
          </div>

          {/* Chart Display with Tabs */}
          {(has5m || has15m) && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", gap: 8 }}>
                  {has5m && (
                    <button
                      type="button"
                      className={`dfx-filter-btn ${activeTab === "5m" ? "active" : ""}`}
                      onClick={() => setActiveTab("5m")}
                      style={{ padding: "6px 12px", fontSize: 12 }}
                    >
                      5 Min Chart
                    </button>
                  )}
                  {has15m && (
                    <button
                      type="button"
                      className={`dfx-filter-btn ${activeTab === "15m" ? "active" : ""}`}
                      onClick={() => setActiveTab("15m")}
                      style={{ padding: "6px 12px", fontSize: 12 }}
                    >
                      15 Min Chart
                    </button>
                  )}
                </div>

                {currentChartUrl && (
                  <a
                    href={currentChartUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 12,
                      color: "#FF6A00",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      textDecoration: "none",
                      fontWeight: 600,
                    }}
                  >
                    View Original <ExternalLink size={12} />
                  </a>
                )}
              </div>

              <div
                style={{
                  width: "100%",
                  maxHeight: 440,
                  borderRadius: 12,
                  overflow: "hidden",
                  border: "1px solid var(--border, #E5E7EB)",
                  background: "#0B0F19",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <img
                  src={currentChartUrl}
                  alt={`${trade.symbol} chart`}
                  style={{ width: "100%", height: "auto", maxHeight: 440, objectFit: "contain" }}
                />
              </div>
            </div>
          )}

          {/* Checklist Items Completed */}
          <div className="dfx-form-section">
            <h3 className="dfx-form-section-title">
              Confirmation Checklist ({trade.checklist_name})
            </h3>
            <div className="dfx-checklist-items-list">
              {trade.checklist_items.map((item) => (
                <div
                  key={item.id}
                  className={`dfx-checklist-item-row ${item.completed ? "completed" : ""}`}
                  style={{ cursor: "default" }}
                >
                  <div className="dfx-circular-checkbox">
                    {item.completed && <Check size={14} strokeWidth={3} />}
                  </div>
                  <span className="dfx-checklist-item-text">{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          {trade.notes && (
            <div className="dfx-form-section">
              <h3 className="dfx-form-section-title">Trader Notes</h3>
              <div
                style={{
                  background: "var(--bg, #F8FAFC)",
                  border: "1px solid var(--border, #E5E7EB)",
                  borderRadius: 10,
                  padding: 14,
                  fontSize: 13,
                  lineHeight: 1.6,
                  color: "var(--text, #111827)",
                  whiteSpace: "pre-wrap",
                }}
              >
                {trade.notes}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="backtest-modal-footer" style={{ justifyContent: "space-between" }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: "#EF4444", gap: 6 }}
            onClick={handleDelete}
          >
            <Trash2 size={15} /> Delete Backtest
          </button>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              className="backtest-modal-cancel-btn"
              onClick={() => {
                onClose();
                onEdit(trade);
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 42 }}
            >
              <Edit3 size={14} /> Edit
            </button>
            <button
              type="button"
              className="new-account-submit-btn backtest-modal-save-btn"
              style={{ height: 42 }}
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

