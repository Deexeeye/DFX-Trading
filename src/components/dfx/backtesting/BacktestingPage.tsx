import React, { useMemo, useState, useEffect } from "react";
import {
  LayoutGrid,
  Calendar,
  CheckCircle2,
  LineChart,
  Plus,
  Search,
  BookOpen,
  Trash2,
  Edit2,
  Eye,
  TrendingUp,
  TrendingDown,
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

  // Dynamic session date
  const sessionDateFormatted = useMemo(() => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, []);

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
        const matchesScenario = t.scenario ? t.scenario.toLowerCase().includes(q) : false;
        const matchesNotes = t.notes ? t.notes.toLowerCase().includes(q) : false;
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
    if (window.confirm("Are you sure you want to delete this backtest record?")) {
      await deleteBacktestTrade(id, userId);
      setTrades(loadStoredBacktests(userId));
      if (selectedTrade?.id === id) {
        setSelectedTrade(null);
      }
    }
  };

  return (
    <div className="dfx-backtest-page">
      {/* 1. Header Section with Session Date Card */}
      <div className="dfx-statscenter-header-row">
        <div className="dfx-statscenter-header-info">
          <h1 className="dfx-backtest-title">Backtested Trades</h1>
          <p className="dfx-backtest-desc">
            Review every backtested trade with full execution context.
          </p>
        </div>

        <div className="dfx-session-date-card">
          <Calendar size={16} className="dfx-session-date-icon" />
          <div className="dfx-session-date-text">
            <span className="dfx-session-date-label">Session Date</span>
            <span className="dfx-session-date-val">{sessionDateFormatted}</span>
          </div>
        </div>
      </div>

      {/* 2. Horizontal Backtested Trades Summary Card */}
      <div className="dfx-backtest-summary-card">
        <div className="dfx-summary-left">
          <div className="dfx-summary-title-group">
            <div className="dfx-summary-icon">
              <LayoutGrid size={18} />
            </div>
            <h2 className="dfx-summary-heading">Backtested Trades</h2>
          </div>

          <div className="dfx-summary-metrics">
            <div className="dfx-metric-item">
              <span className="dfx-metric-label">Total Trades</span>
              <span className="dfx-metric-val mono">{stats.totalTrades}</span>
            </div>

            <div className="dfx-metric-item">
              <span className="dfx-metric-label-win">Total Wins</span>
              <span className="dfx-metric-val win mono">{stats.winningTrades}</span>
            </div>

            <div className="dfx-metric-item">
              <span className="dfx-metric-label-loss">Total Losses</span>
              <span className="dfx-metric-val loss mono">{stats.losingTrades}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="dfx-btn-add-backtest"
          onClick={handleOpenAddForm}
        >
          <Plus size={15} /> Add Backtest
        </button>
      </div>

      {/* 3. Filter and Search Section */}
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
          <Search size={16} color="var(--text-3, #94A3B8)" />
          <input
            type="text"
            placeholder="Search symbol, trade #, notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 4. Records or Empty State */}
      {filteredTrades.length === 0 ? (
        <div className="dfx-backtest-empty-card">
          <div className="dfx-empty-icon-gradient-wrap">
            <BookOpen size={28} className="dfx-empty-book-icon" />
          </div>

          <h3 className="dfx-empty-heading">
            {trades.length === 0 ? "No backtests yet." : "No matching backtests found."}
          </h3>

          <p className="dfx-empty-desc">
            {trades.length === 0
              ? "Diwaan geli backtest-yadaada — kor u qaad win/loss-kaaga oo aragti horumar-ka."
              : "Try adjusting your search query or switching filters to see more trades."}
          </p>

          <button
            type="button"
            className="dfx-btn-add-backtest"
            onClick={handleOpenAddForm}
            style={{ marginTop: 6 }}
          >
            <Plus size={15} /> Add your first backtest
          </button>
        </div>
      ) : (
        <div className="dfx-backtest-cards-grid">
          {filteredTrades.map((t) => {
            const thumbnail = t.chart_5min_url || t.chart_15min_url;
            const completedCount = t.checklist_items
              ? t.checklist_items.filter((i) => i.completed).length
              : 0;
            const totalCount = t.checklist_items ? t.checklist_items.length : 0;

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
                      {t.scenario && (
                        <span className="dfx-badge-scenario">{t.scenario}</span>
                      )}
                    </div>
                  </div>

                  {/* Prices & Parameters Row */}
                  <div className="dfx-trade-card-prices-row mono">
                    {t.entry_price != null && (
                      <span className="dfx-price-tag">
                        Entry: <strong>{t.entry_price}</strong>
                      </span>
                    )}
                    {t.exit_price != null && (
                      <span className="dfx-price-tag">
                        Exit: <strong>{t.exit_price}</strong>
                      </span>
                    )}
                    <span className="dfx-price-tag">
                      SL: {t.sl_pips != null ? `${t.sl_pips}p` : "—"} | TP:{" "}
                      {t.tp_pips != null ? `${t.tp_pips}p` : "—"}
                    </span>
                  </div>

                  <div className="dfx-trade-card-meta">
                    <span className="dfx-trade-card-date mono">
                      <Calendar size={12} /> {t.trade_date}
                    </span>
                    {totalCount > 0 && (
                      <span className="dfx-trade-card-checklist-pill">
                        {completedCount}/{totalCount} Confirmations
                      </span>
                    )}
                  </div>

                  {t.notes && <p className="dfx-trade-card-notes">{t.notes}</p>}

                  {/* Card Actions Footer */}
                  <div className="dfx-trade-card-footer" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="dfx-card-action-btn view"
                      onClick={() => setSelectedTrade(t)}
                      title="View Details"
                    >
                      <Eye size={13} /> View
                    </button>
                    <button
                      type="button"
                      className="dfx-card-action-btn edit"
                      onClick={() => handleEditTrade(t)}
                      title="Edit Backtest"
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      className="dfx-card-action-btn delete"
                      onClick={() => handleDeleteTrade(t.id)}
                      title="Delete Backtest"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Add / Edit Form Modal */}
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
