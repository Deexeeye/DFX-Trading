import React, { useMemo, useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Target,
  CheckCircle2,
  XCircle,
  Calendar,
  Layers,
  ArrowUpDown,
  ListChecks,
  Flame,
  Plus,
  BarChart3,
  Percent,
} from "lucide-react";
import "./backtesting.css";
import type { BacktestTrade } from "./types";
import { loadStoredBacktests } from "./backtesting-storage";
import { useUser } from "@/lib/data";

interface SymbolStat {
  symbol: string;
  total: number;
  wins: number;
  losses: number;
  winRate: number;
}

export function StatsCenterPage() {
  const navigate = useNavigate();
  const { data: userProfile } = useUser();
  const userId = userProfile?.user?.id;

  const [trades, setTrades] = useState<BacktestTrade[]>(() => loadStoredBacktests(userId));

  useEffect(() => {
    setTrades(loadStoredBacktests(userId));
    const handleUpdate = () => setTrades(loadStoredBacktests(userId));
    window.addEventListener("dfx-backtest-updated", handleUpdate);
    return () => window.removeEventListener("dfx-backtest-updated", handleUpdate);
  }, [userId]);

  // Session Date formatting
  const sessionDateFormatted = useMemo(() => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, []);

  // Compute all 8 statistics
  const stats = useMemo(() => {
    const totalBacktests = trades.length;
    const wins = trades.filter((t) => t.result === "WIN").length;
    const losses = trades.filter((t) => t.result === "LOSS").length;
    const winRate = totalBacktests > 0 ? Math.round((wins / totalBacktests) * 100) : 0;

    // 5. Planned R:R & Average SL/TP
    const tradesWithPips = trades.filter(
      (t) => t.sl_pips != null && t.sl_pips > 0 && t.tp_pips != null && t.tp_pips > 0,
    );
    const avgRRNum =
      tradesWithPips.length > 0
        ? tradesWithPips.reduce((acc, t) => acc + (t.tp_pips! / t.sl_pips!), 0) /
          tradesWithPips.length
        : 2.0;
    const avgSL =
      tradesWithPips.length > 0
        ? (tradesWithPips.reduce((acc, t) => acc + t.sl_pips!, 0) / tradesWithPips.length).toFixed(1)
        : "15.0";
    const avgTP =
      tradesWithPips.length > 0
        ? (tradesWithPips.reduce((acc, t) => acc + t.tp_pips!, 0) / tradesWithPips.length).toFixed(1)
        : "30.0";
    const avgPlannedRR = `1:${avgRRNum.toFixed(1)}`;

    // 6. Checklist Adherence
    const totalChecklistItems = trades.reduce(
      (acc, t) => acc + (t.checklist_items ? t.checklist_items.length : 0),
      0,
    );
    const completedChecklistItems = trades.reduce(
      (acc, t) =>
        acc + (t.checklist_items ? t.checklist_items.filter((i) => i.completed).length : 0),
      0,
    );
    const checklistAdherence =
      totalChecklistItems > 0
        ? Math.round((completedChecklistItems / totalChecklistItems) * 100)
        : totalBacktests > 0
          ? 100
          : 0;

    // 7. Current Streak
    const sortedTrades = [...trades].sort((a, b) => a.trade_number - b.trade_number);
    let streakCount = 0;
    let streakType: "WIN" | "LOSS" | null = null;

    if (sortedTrades.length > 0) {
      const latest = sortedTrades[sortedTrades.length - 1];
      if (latest) {
        streakType = latest.result;
        for (let i = sortedTrades.length - 1; i >= 0; i--) {
          const item = sortedTrades[i];
          if (item && item.result === streakType) {
            streakCount++;
          } else {
            break;
          }
        }
      }
    }

    const currentStreakDisplay =
      streakCount === 0
        ? "0"
        : `${streakCount} ${
            streakType === "WIN"
              ? streakCount === 1
                ? "Win"
                : "Wins"
              : streakCount === 1
                ? "Loss"
                : "Losses"
          }`;

    // 8. Symbols Tested
    const uniqueSymbols = new Set(trades.map((t) => t.symbol.toUpperCase()));
    const symbolsTested = uniqueSymbols.size;

    // By symbol stats
    const symbolMap: Record<string, { wins: number; losses: number }> = {};
    trades.forEach((t) => {
      const entry = (symbolMap[t.symbol] ??= { wins: 0, losses: 0 });
      if (t.result === "WIN") entry.wins++;
      else entry.losses++;
    });
    const bySymbol: SymbolStat[] = Object.entries(symbolMap)
      .map(([symbol, { wins, losses }]) => ({
        symbol,
        total: wins + losses,
        wins,
        losses,
        winRate: wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    // Direction breakdown
    const buyTrades = trades.filter((t) => t.direction === "Buy");
    const sellTrades = trades.filter((t) => t.direction === "Sell");
    const buyWins = buyTrades.filter((t) => t.result === "WIN").length;
    const sellWins = sellTrades.filter((t) => t.result === "WIN").length;
    const buyWinRate = buyTrades.length > 0 ? Math.round((buyWins / buyTrades.length) * 100) : 0;
    const sellWinRate = sellTrades.length > 0 ? Math.round((sellWins / sellTrades.length) * 100) : 0;

    return {
      totalBacktests,
      wins,
      losses,
      winRate,
      avgPlannedRR,
      avgSL,
      avgTP,
      checklistAdherence,
      currentStreakDisplay,
      streakType,
      symbolsTested,
      bySymbol,
      buyTrades: buyTrades.length,
      sellTrades: sellTrades.length,
      buyWins,
      sellWins,
      buyWinRate,
      sellWinRate,
    };
  }, [trades]);

  return (
    <div className="dfx-backtest-page">
      {/* 1. Page Header with Session Date Card on the right */}
      <div className="dfx-statscenter-header-row">
        <div className="dfx-statscenter-header-info">
          <h1 className="dfx-backtest-title">Statistics Center</h1>
          <p className="dfx-backtest-desc">
            Dive into your backtesting performance metrics and analytics.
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

      {/* 2. Exactly Eight Statistic Cards in a 4-Column Grid on Desktop */}
      <div className="dfx-stats-eight-grid">
        {/* ROW 1 — Card 1: TOTAL BACKTESTS */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div className="dfx-stat-icon-wrap" style={{ background: "rgba(59, 130, 246, 0.12)", color: "#3B82F6" }}>
              <Activity size={18} />
            </div>
            <span className="dfx-stat-label">TOTAL BACKTESTS</span>
          </div>
          <div className="dfx-stat-value mono">{stats.totalBacktests}</div>
          <div className="dfx-stat-subtext">Total simulated trades</div>
        </div>

        {/* ROW 1 — Card 2: WINS */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div className="dfx-stat-icon-wrap" style={{ background: "rgba(16, 185, 129, 0.12)", color: "#10B981" }}>
              <TrendingUp size={18} />
            </div>
            <span className="dfx-stat-label">WINS</span>
          </div>
          <div className="dfx-stat-value mono" style={{ color: "#10B981" }}>
            {stats.wins}
          </div>
          <div className="dfx-stat-subtext">Profitable executions</div>
        </div>

        {/* ROW 1 — Card 3: LOSSES */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div className="dfx-stat-icon-wrap" style={{ background: "rgba(239, 68, 68, 0.12)", color: "#EF4444" }}>
              <TrendingDown size={18} />
            </div>
            <span className="dfx-stat-label">LOSSES</span>
          </div>
          <div className="dfx-stat-value mono" style={{ color: "#EF4444" }}>
            {stats.losses}
          </div>
          <div className="dfx-stat-subtext">Stopped out trades</div>
        </div>

        {/* ROW 1 — Card 4: WIN RATE */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div
              className="dfx-stat-icon-wrap"
              style={{
                background: stats.winRate >= 50 ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)",
                color: stats.winRate >= 50 ? "#10B981" : "#EF4444",
              }}
            >
              <Target size={18} />
            </div>
            <span className="dfx-stat-label">WIN RATE</span>
          </div>
          <div
            className="dfx-stat-value mono"
            style={{ color: stats.winRate >= 50 ? "#10B981" : "#EF4444" }}
          >
            {stats.winRate}%
          </div>
          <div className="dfx-stat-subtext">Win / loss accuracy</div>
        </div>

        {/* ROW 2 — Card 5: AVG PLANNED R:R */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div className="dfx-stat-icon-wrap" style={{ background: "rgba(6, 182, 212, 0.12)", color: "#06B6D4" }}>
              <ArrowUpDown size={18} />
            </div>
            <span className="dfx-stat-label">AVG PLANNED R:R</span>
          </div>
          <div className="dfx-stat-value mono">{stats.avgPlannedRR}</div>
          <div className="dfx-stat-subtext">
            Avg SL: {stats.avgSL}p | TP: {stats.avgTP}p
          </div>
        </div>

        {/* ROW 2 — Card 6: CHECKLIST ADHERENCE */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div className="dfx-stat-icon-wrap" style={{ background: "rgba(245, 158, 11, 0.12)", color: "#F59E0B" }}>
              <ListChecks size={18} />
            </div>
            <span className="dfx-stat-label">CHECKLIST ADHERENCE</span>
          </div>
          <div className="dfx-stat-value mono">{stats.checklistAdherence}%</div>
          <div className="dfx-stat-subtext">Discipline execution rate</div>
        </div>

        {/* ROW 2 — Card 7: CURRENT STREAK */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div
              className="dfx-stat-icon-wrap"
              style={{
                background:
                  stats.streakType === "WIN"
                    ? "rgba(16, 185, 129, 0.12)"
                    : stats.streakType === "LOSS"
                      ? "rgba(239, 68, 68, 0.12)"
                      : "rgba(148, 163, 184, 0.12)",
                color:
                  stats.streakType === "WIN"
                    ? "#10B981"
                    : stats.streakType === "LOSS"
                      ? "#EF4444"
                      : "#94A3B8",
              }}
            >
              <Flame size={18} />
            </div>
            <span className="dfx-stat-label">CURRENT STREAK</span>
          </div>
          <div
            className="dfx-stat-value mono"
            style={{
              color:
                stats.streakType === "WIN"
                  ? "#10B981"
                  : stats.streakType === "LOSS"
                    ? "#EF4444"
                    : "inherit",
            }}
          >
            {stats.currentStreakDisplay}
          </div>
          <div className="dfx-stat-subtext">Active consecutive streak</div>
        </div>

        {/* ROW 2 — Card 8: SYMBOLS TESTED */}
        <div className="dfx-stat-box">
          <div className="dfx-stat-box-top">
            <div className="dfx-stat-icon-wrap" style={{ background: "rgba(236, 72, 153, 0.12)", color: "#EC4899" }}>
              <Layers size={18} />
            </div>
            <span className="dfx-stat-label">SYMBOLS TESTED</span>
          </div>
          <div className="dfx-stat-value mono">{stats.symbolsTested}</div>
          <div className="dfx-stat-subtext">Unique market pairs</div>
        </div>
      </div>

      {/* 3. Full-Width Card: Win / Loss Distribution */}
      <div className="dfx-statscenter-chart-card">
        <div className="dfx-statscenter-card-header">
          <div className="dfx-statscenter-title-wrap">
            <BarChart3 size={18} className="dfx-statscenter-title-icon" />
            <h2 className="dfx-statscenter-heading">Win / Loss Distribution</h2>
          </div>
          {stats.totalBacktests > 0 && (
            <div className="dfx-statscenter-pill-badge mono">
              {stats.totalBacktests} Total Executions
            </div>
          )}
        </div>

        {stats.totalBacktests === 0 ? (
          <div className="dfx-statscenter-empty-chart">
            <p className="dfx-statscenter-empty-msg">
              No backtests yet. Add your first one to see statistics.
            </p>
          </div>
        ) : (
          <div className="dfx-statscenter-chart-content">
            {/* Main Distribution Bar */}
            <div className="dfx-distribution-bar-wrapper">
              <div className="dfx-distribution-legend">
                <div className="dfx-legend-item">
                  <span className="dfx-legend-dot win" />
                  <span className="dfx-legend-text">
                    Wins: <strong>{stats.wins}</strong> ({stats.winRate}%)
                  </span>
                </div>
                <div className="dfx-legend-item">
                  <span className="dfx-legend-dot loss" />
                  <span className="dfx-legend-text">
                    Losses: <strong>{stats.losses}</strong> (
                    {stats.totalBacktests > 0
                      ? Math.round((stats.losses / stats.totalBacktests) * 100)
                      : 0}
                    %)
                  </span>
                </div>
              </div>

              <div className="dfx-wl-progress-track">
                <div
                  className="dfx-wl-progress-bar win"
                  style={{ width: `${stats.winRate}%` }}
                  title={`Wins: ${stats.winRate}%`}
                />
                <div
                  className="dfx-wl-progress-bar loss"
                  style={{ width: `${100 - stats.winRate}%` }}
                  title={`Losses: ${100 - stats.winRate}%`}
                />
              </div>
            </div>

            {/* Direction Sub-grid */}
            <div className="dfx-statscenter-breakdown-grid">
              <div className="dfx-breakdown-subcard">
                <div className="dfx-breakdown-head">
                  <span className="dfx-badge-dir buy">Buy Setups</span>
                  <span className="dfx-breakdown-rate mono">{stats.buyWinRate}% WR</span>
                </div>
                <div className="dfx-breakdown-counts mono">
                  <span className="text-win">{stats.buyWins} Wins</span>
                  <span className="text-dim">/</span>
                  <span className="text-loss">{stats.buyTrades - stats.buyWins} Losses</span>
                  <span className="text-dim">({stats.buyTrades} total)</span>
                </div>
                <div className="dfx-mini-track">
                  <div className="dfx-mini-fill win" style={{ width: `${stats.buyWinRate}%` }} />
                </div>
              </div>

              <div className="dfx-breakdown-subcard">
                <div className="dfx-breakdown-head">
                  <span className="dfx-badge-dir sell">Sell Setups</span>
                  <span className="dfx-breakdown-rate mono">{stats.sellWinRate}% WR</span>
                </div>
                <div className="dfx-breakdown-counts mono">
                  <span className="text-win">{stats.sellWins} Wins</span>
                  <span className="text-dim">/</span>
                  <span className="text-loss">{stats.sellTrades - stats.sellWins} Losses</span>
                  <span className="text-dim">({stats.sellTrades} total)</span>
                </div>
                <div className="dfx-mini-track">
                  <div className="dfx-mini-fill loss" style={{ width: `${stats.sellWinRate}%` }} />
                </div>
              </div>
            </div>

            {/* Performance by Symbol Table if symbols exist */}
            {stats.bySymbol.length > 0 && (
              <div className="dfx-symbols-breakdown-wrap">
                <h3 className="dfx-symbols-breakdown-title">Tested Pairs Breakdown</h3>
                <div className="dfx-symbols-chips-row">
                  {stats.bySymbol.map((s) => (
                    <div key={s.symbol} className="dfx-symbol-chip-box">
                      <div className="dfx-symbol-chip-head">
                        <span className="dfx-symbol-pill">{s.symbol}</span>
                        <span
                          className="dfx-symbol-wr mono"
                          style={{ color: s.winRate >= 50 ? "#10B981" : "#EF4444" }}
                        >
                          {s.winRate}% WR
                        </span>
                      </div>
                      <div className="dfx-symbol-chip-body mono">
                        <span className="text-win">{s.wins}W</span> -{" "}
                        <span className="text-loss">{s.losses}L</span>{" "}
                        <span className="text-dim">({s.total} trades)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Bottom Action Section */}
      <div className="dfx-statscenter-bottom-card">
        <div className="dfx-statscenter-bottom-left">
          <h3 className="dfx-statscenter-bottom-title">Want to log a new backtest?</h3>
          <p className="dfx-statscenter-bottom-desc">
            Tag isticmaal Backtested Trades page-ka si aad u darto.
          </p>
        </div>

        <button
          type="button"
          className="dfx-btn-add-backtest"
          onClick={() => navigate({ to: "/backtesting" })}
        >
          <Plus size={15} /> Go to Backtested Trades
        </button>
      </div>
    </div>
  );
}
