import React, { useMemo, useState, useEffect } from "react";
import {
  Activity,
  Calendar,
  CheckCircle2,
  LineChart,
  Plus,
  Search,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import "./backtesting.css";
import type { BacktestFilter, BacktestSummaryStats, BacktestTrade } from "./types";
import {
  deleteBacktestTrade,
  getNextTradeNumber,
  loadStoredBacktests,
  saveBacktestTrade,
} from "./backtesting-storage";
import { BacktestFormModal } from "./BacktestFormModal";
import { BacktestDetailsModal } from "./BacktestDetailsModal";
import { useUser } from "@/lib/data";

export function BacktestingPage() {
  const { data: userProfile } = useUser();
  const userId = userProfile?.user?.id;

  // Local state for trades
  const [trades, setTrades] = useState<BacktestTrade[]>(() => loadStoredBacktests(userId));
  const [filter, setFilter] = useState<BacktestFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<BacktestTrade | null>(null);
  const [selectedTrade, setSelectedTrade] = useState<BacktestTrade | null>(null);

  // Reload trades when storage updates or userId changes
  useEffect(() => {
    setTrades(loadStoredBacktests(userId));

    const handleUpdate = () => {
      setTrades(loadStoredBacktests(userId));
    };

    window.addEventListener("dfx-backtest-updated", handleUpdate);
    return () => window.removeEventListener("dfx-backtest-updated", handleUpdate);
  }, [userId]);

  // Statistics Calculation
  const stats: BacktestSummaryStats = useMemo(() => {
    const totalTrades = trades.length;
    const winningTrades = trades.filter((t) => t.result === "WIN").length;
    const losingTrades = trades.filter((t) => t.result === "LOSS").length;
    const winRate = totalTrades > 0 ? Math.round((winningTrades / totalTrades) * 100) : 0;

    return {
      totalTrades,
      winningTrades,
      losingTrades,
      winRate,
    };
  }, [trades]);

  // Filtered & Searched Trades
  const filteredTrades = useMemo(() => {
    return trades.filter((t) => {
      // Result filter
      if (filter === "wins" && t.result !== "WIN") return false;
      if (filter === "losses" && t.result !== "LOSS") return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesSymbol = t.symbol.toLowerCase().includes(q);
        const matchesNumber = `#${t.trade_number}`.includes(q) || String(t.trade_number) === q;
        const matchesScenario = t.scenario.toLowerCase().includes(q);
        const matchesNotes = t.notes?.toLowerCase().includes(q);
        return matchesSymbol || matchesNumber || matchesScenario || matchesNotes;
      }

      return true;
    });
  }, [trades, filter, searchQuery]);

  // Next trade number
  const nextTradeNum = useMemo(() => getNextTradeNumber(trades), [trades]);

  // Handlers
  const handleOpenAddForm = () => {
    setEditingTrade(null);
    setIsFormOpen(true);
  };

  const handleEditTrade = (trade: BacktestTrade) => {
    setEditingTrade(trade);
    setIsFormOpen(true);
  };

  const handleSaveTrade = async (trade: BacktestTrade) => {
    await saveBacktestTrade(trade, userId);
    setTrades(loadStoredBacktests(userId));
  };

  const handleDeleteTrade = async (id: string) => {
    await deleteBacktestTrade(id, userId);
    setTrades(loadStoredBacktests(userId));
  };

  return (
    <div className="dfx-backtest-page">
      {/* 1. Page Header */}
      <div className="dfx-backtest-header">
        <h1 className="dfx-backtest-title">Backtested Trades</h1>
        <p className="dfx-backtest-desc">
          Review every backtested trade with full execution context.
        </p>
      </div>

      {/* 2. Backtesting Summary Card (Screenshot 1) */}
      <div className="dfx-backtest-summary-card">
        <div className="dfx-summary-left">
          <div className="dfx-summary-title-group">
            <div className="dfx-summary-icon">
              <Target size={18} />
            </div>
            <h2 className="dfx-summary-heading">Backtested Trades</h2>
          </div>

          <div className="dfx-summary-metrics">
            <div className="dfx-metric-item">
              <span className="dfx-metric-label">Total Trades</span>
              <span className="dfx-metric-val mono">{stats.totalTrades}</span>
            </div>

            <div className="dfx-metric-item">
              <span className="dfx-metric-label-win">Wins</span>
              <span className="dfx-metric-val win mono">{stats.winningTrades}</span>
            </div>

            <div className="dfx-metric-item">
              <span className="dfx-metric-label-loss">Losses</span>
              <span className="dfx-metric-val loss mono">{stats.losingTrades}</span>
            </div>

            <div className="dfx-metric-item">
              <span className="dfx-metric-label">Win Rate</span>
              <span className="dfx-metric-val rate mono">{stats.winRate}%</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="dfx-btn-add-backtest"
          onClick={handleOpenAddForm}
        >
          <Plus size={14} /> Add Backtest
        </button>
      </div>

      {/* 3. Filter and Search Row */}
      <div className="dfx-backtest-filters-row">
        <div className="dfx-filter-pills">
          <button
            type="button"
            className={`dfx-filter-btn ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            All <span className="dfx-filter-badge">{stats.totalTrades}</span>
          </button>
          <button
            type="button"
            className={`dfx-filter-btn ${filter === "wins" ? "active-win" : ""}`}
            onClick={() => setFilter("wins")}
          >
            Wins <span className="dfx-filter-badge">{stats.winningTrades}</span>
          </button>
          <button
            type="button"
            className={`dfx-filter-btn ${filter === "losses" ? "active-loss" : ""}`}
            onClick={() => setFilter("losses")}
          >
            Losses <span className="dfx-filter-badge">{stats.losingTrades}</span>
          </button>
        </div>

        <div className="dfx-backtest-search-box">
          <Search size={16} color="var(--text-2, #6B7280)" />
          <input
            type="text"
            placeholder="Search symbol, trade number, notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 4. Trade Cards Grid (Screenshot 1) */}
      {filteredTrades.length === 0 ? (
        <div
          className="panel"
          style={{
            textAlign: "center",
            padding: "54px 24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: "50%",
              background: "rgba(255, 106, 0, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FF6A00",
            }}
          >
            <LineChart size={28} />
          </div>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
            {searchQuery ? "No matching backtests found" : "No backtested trades yet"}
          </h3>
          <p style={{ margin: 0, color: "var(--text-2, #6B7280)", fontSize: 14, maxWidth: 380 }}>
            {searchQuery
              ? "Try adjusting your search query or switching filters to see more trades."
              : "Start recording your simulation sessions to build edge and track rule discipline."}
          </p>
          {!searchQuery && (
            <button
              type="button"
              className="dfx-btn-add-backtest"
              onClick={handleOpenAddForm}
              style={{ marginTop: 8 }}
            >
              <Plus size={16} /> Add First Backtest
            </button>
          )}
        </div>
      ) : (
        <div className="dfx-backtest-cards-grid">
          {filteredTrades.map((t) => {
            const thumbnail = t.chart_5min_url || t.chart_15min_url;
            const completedCount = t.checklist_items.filter((i) => i.completed).length;

            return (
              <div
                key={t.id}
                className={`dfx-trade-card ${t.result === "WIN" ? "card-win" : "card-loss"}`}
                onClick={() => setSelectedTrade(t)}
              >
                {/* Media with Badges */}
                <div className="dfx-trade-card-media">
                  {thumbnail ? (
                    <img
                      src={thumbnail}
                      alt={`${t.symbol} chart`}
                      className="dfx-trade-card-img"
                      loading="lazy"
                    />
                  ) : (
                    <div className="dfx-trade-card-no-img">
                      <LineChart size={24} />
                      <span>No chart preview</span>
                    </div>
                  )}

                  {/* Badges on image */}
                  <span className={`dfx-card-badge-result ${t.result.toLowerCase()}`}>
                    {t.result}
                  </span>
                  <span className="dfx-card-badge-number mono">#{t.trade_number}</span>
                </div>

                {/* Card Content */}
                <div className="dfx-trade-card-content">
                  <div className="dfx-trade-card-top-row">
                    <span className="dfx-trade-symbol">{t.symbol}</span>
                    <div className="dfx-trade-badges">
                      <span className={`dfx-badge-dir ${t.direction.toLowerCase()}`}>
                        {t.direction}
                      </span>
                      <span className="dfx-badge-scenario">{t.scenario}</span>
                    </div>
                  </div>

                  <div className="dfx-trade-card-meta">
                    <span className="dfx-trade-card-date mono">
                      <Calendar size={12} /> {t.trade_date}
                    </span>
                    <span className="dfx-trade-card-checklist-pill">
                      {completedCount}/{t.checklist_items.length} Confirmations
                    </span>
                  </div>

                  {t.notes && <p className="dfx-trade-card-notes">{t.notes}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Add / Edit Form Modal (Screenshot 2) */}
      <BacktestFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSaveTrade}
        nextTradeNumber={nextTradeNum}
        initialTrade={editingTrade}
        userId={userId}
      />

      {/* 6. Complete Trade Details Modal */}
      <BacktestDetailsModal
        trade={selectedTrade}
        onClose={() => setSelectedTrade(null)}
        onEdit={handleEditTrade}
        onDelete={handleDeleteTrade}
      />
    </div>
  );
}

