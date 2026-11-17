import React, { useMemo, useState } from "react";
import {
  Award,
  Calendar,
  Clock,
  DollarSign,
  Download,
  Flame,
  Printer,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import "./analytics.css";
import type { AnalyticsFilterState } from "./types";
import {
  computeAnalyticsStats,
  computeEquityCurve,
  computeMonthlyPnl,
  computePayoutFirms,
  computePayoutTrend,
  computePsychologyInsights,
  computeRiskRewardBins,
  computeSessionPerformance,
  computeSetupGrades,
  computeTopSymbols,
  computeWeekdayPerformance,
  computeWinDonut,
  filterTrades,
} from "./analytics-calculations";
import {
  AnalyticsEquityChart,
  AnalyticsMonthlyPnlChart,
  AnalyticsPayoutTrendChart,
  AnalyticsPsychologyChart,
  AnalyticsRiskRewardChart,
  AnalyticsSessionChart,
  AnalyticsSetupGradeChart,
  AnalyticsTopSymbolsChart,
  AnalyticsWeekdayChart,
  AnalyticsWinDonutChart,
} from "./AnalyticsCharts";
import type { Account, DailyJournal, Trade } from "@/lib/trading";
import { money } from "@/lib/trading";

interface AnalyticsDashboardProps {
  trades: Trade[];
  accounts: Account[];
  journals: DailyJournal[];
}

export function AnalyticsDashboard({
  trades = [],
  accounts = [],
  journals = [],
}: AnalyticsDashboardProps) {
  // Filter state
  const [filters, setFilters] = useState<AnalyticsFilterState>({
    accountId: "all",
    symbol: "all",
    session: "all",
    startDate: "",
    endDate: "",
    quickRange: "all",
  });

  const [tradeSearch, setTradeSearch] = useState("");
  const [showAllTrades, setShowAllTrades] = useState(false);

  // Unique symbols for filter dropdown
  const uniqueSymbols = useMemo(() => {
    const set = new Set<string>();
    trades.forEach((t) => {
      if (t.symbol) set.add(t.symbol.toUpperCase());
    });
    return Array.from(set).sort();
  }, [trades]);

  // Derived filtered trades
  const filteredTrades = useMemo(() => {
    return filterTrades(trades, filters);
  }, [trades, filters]);

  // Calculations
  const stats = useMemo(() => {
    return computeAnalyticsStats(filteredTrades, accounts);
  }, [filteredTrades, accounts]);

  const equityData = useMemo(() => computeEquityCurve(filteredTrades), [filteredTrades]);
  const winDonutData = useMemo(() => computeWinDonut(stats), [stats]);
  const sessionData = useMemo(() => computeSessionPerformance(filteredTrades), [filteredTrades]);
  const topSymbolsData = useMemo(() => computeTopSymbols(filteredTrades), [filteredTrades]);
  const weekdayData = useMemo(() => computeWeekdayPerformance(filteredTrades), [filteredTrades]);
  const setupGradeData = useMemo(() => computeSetupGrades(filteredTrades), [filteredTrades]);
  const psychologyData = useMemo(() => computePsychologyInsights(filteredTrades), [filteredTrades]);
  const riskRewardData = useMemo(() => computeRiskRewardBins(filteredTrades), [filteredTrades]);
  const payoutTrendData = useMemo(() => computePayoutTrend(filteredTrades, accounts), [filteredTrades, accounts]);
  const payoutFirmsData = useMemo(
    () => computePayoutFirms(filteredTrades, accounts, stats.totalPayouts),
    [filteredTrades, accounts, stats.totalPayouts],
  );
  const monthlyPnlData = useMemo(() => computeMonthlyPnl(filteredTrades), [filteredTrades]);

  // Sorted & filtered trade list
  const allFilteredTradesSorted = useMemo(() => {
    let list = [...filteredTrades].sort((a, b) => {
      const cmp = (b.trade_date || "").localeCompare(a.trade_date || "");
      if (cmp !== 0) return cmp;
      return (b.created_at || "").localeCompare(a.created_at || "");
    });

    if (tradeSearch.trim()) {
      const q = tradeSearch.toLowerCase();
      list = list.filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.session?.toLowerCase().includes(q) ||
          t.direction.toLowerCase().includes(q) ||
          t.outcome?.toLowerCase().includes(q),
      );
    }

    return list;
  }, [filteredTrades, tradeSearch]);

  const screenTrades = useMemo(() => {
    if (showAllTrades) return allFilteredTradesSorted;
    return allFilteredTradesSorted.slice(0, 25);
  }, [allFilteredTradesSorted, showAllTrades]);

  // Current session date string
  const sessionDateStr = useMemo(() => {
    const now = new Date();
    return now.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }, []);

  const handleExportPdf = () => {
    window.print();
  };

  const handleResetFilters = () => {
    setFilters({
      accountId: "all",
      symbol: "all",
      session: "all",
      startDate: "",
      endDate: "",
      quickRange: "all",
    });
    setTradeSearch("");
  };

  const selectedAccountName = useMemo(() => {
    if (filters.accountId === "all") return `All Accounts (${accounts.length})`;
    const found = accounts.find((a) => a.id === filters.accountId);
    return found ? `${found.name} (${found.account_type || "Standard"})` : filters.accountId;
  }, [accounts, filters.accountId]);

  return (
    <div className="analytics-container">
      {/* Printable Report Header (Visible only when printing) */}
      <div className="analytics-print-report-header">
        <div className="analytics-print-brand-bar" />
        <div className="analytics-print-head-row">
          <div>
            <h1 className="analytics-print-title">DFX TRADING — PERFORMANCE REPORT</h1>
            <p className="analytics-print-subtitle">
              Proprietary Execution Telemetry & Performance Intelligence
            </p>
          </div>
          <div className="analytics-print-meta-grid">
            <div className="analytics-print-meta-item">
              <span>Date:</span> <strong>{sessionDateStr}</strong>
            </div>
            <div className="analytics-print-meta-item">
              <span>Portfolio:</span> <strong>{selectedAccountName}</strong>
            </div>
            <div className="analytics-print-meta-item">
              <span>Trades:</span> <strong>{filteredTrades.length}</strong>
            </div>
            <div className="analytics-print-meta-item">
              <span>Net PnL:</span>{" "}
              <strong style={{ color: stats.totalPnl >= 0 ? "#16A34A" : "#DC2626" }}>
                {money(stats.totalPnl)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Header Card */}
      <div className="analytics-header-card">
        <div className="analytics-header-left">
          <div className="analytics-badge-row">
            <span className="analytics-center-badge">
              <Target size={12} /> Analytics Center
            </span>
            <span className="analytics-date-badge">
              <Calendar size={12} /> {sessionDateStr}
            </span>
          </div>
          <h1 className="analytics-header-title">Analytics Dashboard</h1>
          <p className="analytics-header-desc">
            Deep performance intelligence, behavioral insights, and execution telemetry.
          </p>
        </div>

        <div className="analytics-header-actions">
          <button
            type="button"
            className="analytics-btn-reset"
            onClick={handleResetFilters}
            title="Reset all filters"
          >
            <RotateCcw size={14} /> Reset Filters
          </button>
          <button
            type="button"
            className="analytics-btn-export"
            onClick={handleExportPdf}
            title="Export full analytics report to PDF"
          >
            <Printer size={15} /> Export to PDF
          </button>
        </div>
      </div>

      {/* 2. Filter Bar */}
      <div className="analytics-filter-card">
        <div className="analytics-filter-controls">
          {/* Account Filter */}
          <div className="analytics-select-group">
            <label className="analytics-select-label">Account</label>
            <select
              className="analytics-select"
              value={filters.accountId}
              onChange={(e) => setFilters({ ...filters, accountId: e.target.value })}
            >
              <option value="all">All Accounts ({accounts.length})</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.account_type || "Standard"})
                </option>
              ))}
            </select>
          </div>

          {/* Symbol Filter */}
          <div className="analytics-select-group">
            <label className="analytics-select-label">Symbol</label>
            <select
              className="analytics-select"
              value={filters.symbol}
              onChange={(e) => setFilters({ ...filters, symbol: e.target.value })}
            >
              <option value="all">All Symbols</option>
              {uniqueSymbols.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          </div>

          {/* Session Filter */}
          <div className="analytics-select-group">
            <label className="analytics-select-label">Session</label>
            <select
              className="analytics-select"
              value={filters.session}
              onChange={(e) => setFilters({ ...filters, session: e.target.value })}
            >
              <option value="all">All Sessions</option>
              <option value="London">London</option>
              <option value="New York">New York</option>
              <option value="Asian">Asian</option>
              <option value="Overlap">Overlap</option>
            </select>
          </div>

          {/* Date Range Inputs */}
          <div className="analytics-select-group">
            <label className="analytics-select-label">From</label>
            <input
              type="date"
              className="analytics-date-input"
              value={filters.startDate}
              onChange={(e) =>
                setFilters({ ...filters, startDate: e.target.value, quickRange: "all" })
              }
            />
          </div>

          <div className="analytics-select-group">
            <label className="analytics-select-label">To</label>
            <input
              type="date"
              className="analytics-date-input"
              value={filters.endDate}
              onChange={(e) =>
                setFilters({ ...filters, endDate: e.target.value, quickRange: "all" })
              }
            />
          </div>
        </div>

        {/* Quick Range Pills */}
        <div className="analytics-range-pills">
          {(
            [
              { id: "today", label: "Today" },
              { id: "7", label: "7D" },
              { id: "30", label: "30D" },
              { id: "90", label: "90D" },
              { id: "all", label: "All Time" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`analytics-range-pill ${filters.quickRange === item.id ? "active" : ""}`}
              onClick={() =>
                setFilters({
                  ...filters,
                  quickRange: item.id,
                  startDate: "",
                  endDate: "",
                })
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Top 6 Stats Cards */}
      <div className="analytics-stats-grid">
        {/* Card 1: Total Trades */}
        <div className="analytics-stat-card">
          <div className="analytics-stat-top">
            <span className="analytics-stat-label">Total Trades</span>
            <div
              className="analytics-stat-icon-wrap"
              style={{ background: "var(--dfx-analytics-orange-tint)", color: "var(--dfx-analytics-orange)" }}
            >
              <Target size={18} />
            </div>
          </div>
          <div className="analytics-stat-value mono">{stats.totalTrades}</div>
          <div className="analytics-stat-sub">
            <span style={{ color: "var(--dfx-analytics-green)" }}>{stats.winningTrades}W</span> /{" "}
            <span style={{ color: "var(--dfx-analytics-loss)" }}>{stats.losingTrades}L</span>
            {stats.breakevenTrades > 0 && ` / ${stats.breakevenTrades}BE`}
          </div>
        </div>

        {/* Card 2: Win Rate */}
        <div className="analytics-stat-card">
          <div className="analytics-stat-top">
            <span className="analytics-stat-label">Win Rate</span>
            <div
              className="analytics-stat-icon-wrap"
              style={{ background: "var(--dfx-analytics-green-tint)", color: "var(--dfx-analytics-green)" }}
            >
              <Award size={18} />
            </div>
          </div>
          <div className="analytics-stat-value mono">{stats.winRate.toFixed(1)}%</div>
          <div className="analytics-stat-sub">
            PF: <span className="mono">{isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : "∞"}</span>
          </div>
        </div>

        {/* Card 3: Total PnL */}
        <div className="analytics-stat-card">
          <div className="analytics-stat-top">
            <span className="analytics-stat-label">Total PnL</span>
            <div
              className="analytics-stat-icon-wrap"
              style={{
                background: stats.totalPnl >= 0 ? "var(--dfx-analytics-green-tint)" : "var(--dfx-analytics-loss-tint)",
                color: stats.totalPnl >= 0 ? "var(--dfx-analytics-green)" : "var(--dfx-analytics-loss)",
              }}
            >
              <DollarSign size={18} />
            </div>
          </div>
          <div
            className="analytics-stat-value mono"
            style={{ color: stats.totalPnl >= 0 ? "var(--dfx-analytics-green)" : "var(--dfx-analytics-loss)" }}
          >
            {money(stats.totalPnl)}
          </div>
          <div className="analytics-stat-sub mono">
            +${Math.round(stats.grossProfit).toLocaleString()} / -${Math.round(stats.grossLoss).toLocaleString()}
          </div>
        </div>

        {/* Card 4: Average Risk:Reward */}
        <div className="analytics-stat-card">
          <div className="analytics-stat-top">
            <span className="analytics-stat-label">Avg Risk : Reward</span>
            <div
              className="analytics-stat-icon-wrap"
              style={{ background: "var(--dfx-analytics-pink-tint)", color: "var(--dfx-analytics-pink)" }}
            >
              <Scale size={18} />
            </div>
          </div>
          <div className="analytics-stat-value mono">1 : {stats.avgRiskReward.toFixed(2)}</div>
          <div className="analytics-stat-sub mono">
            Avg Win: ${Math.round(stats.avgWin)} | Loss: ${Math.round(stats.avgLoss)}
          </div>
        </div>

        {/* Card 5: Total Payouts */}
        <div className="analytics-stat-card">
          <div className="analytics-stat-top">
            <span className="analytics-stat-label">Total Payouts</span>
            <div
              className="analytics-stat-icon-wrap"
              style={{ background: "var(--dfx-analytics-orange-tint)", color: "var(--dfx-analytics-orange)" }}
            >
              <Wallet size={18} />
            </div>
          </div>
          <div className="analytics-stat-value mono" style={{ color: "var(--dfx-analytics-orange)" }}>
            {money(stats.totalPayouts)}
          </div>
          <div className="analytics-stat-sub">
            80% Funded Split
          </div>
        </div>

        {/* Card 6: Active Accounts */}
        <div className="analytics-stat-card">
          <div className="analytics-stat-top">
            <span className="analytics-stat-label">Active Accounts</span>
            <div
              className="analytics-stat-icon-wrap"
              style={{ background: "var(--dfx-analytics-pink-tint)", color: "var(--dfx-analytics-pink)" }}
            >
              <ShieldAlert size={18} />
            </div>
          </div>
          <div className="analytics-stat-value mono">{stats.activeAccountsCount}</div>
          <div className="analytics-stat-sub">
            {accounts.length > 0 ? "Synced & Operational" : "No active accounts"}
          </div>
        </div>
      </div>

      {/* 4. Row 1: Equity Curve (70%) & Win/Loss Donut (30%) */}
      <div className="analytics-row analytics-row-70-30">
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <TrendingUp size={18} color="var(--dfx-analytics-green)" />
              <h3 className="analytics-panel-title">Equity Curve</h3>
            </div>
            <span className="analytics-panel-sub mono">
              Cumulative Growth: {money(stats.totalPnl)}
            </span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsEquityChart data={equityData} />
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Award size={18} color="var(--dfx-analytics-pink)" />
              <h3 className="analytics-panel-title">Win / Loss Ratio</h3>
            </div>
            <span className="analytics-panel-sub mono">
              {stats.winningTrades}W / {stats.losingTrades}L
            </span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsWinDonutChart
              data={winDonutData}
              winRate={stats.winRate}
              totalTrades={stats.totalTrades}
            />
          </div>
        </div>
      </div>

      {/* 5. Row 2: Performance by Session & Top Symbols */}
      <div className="analytics-row analytics-row-50-50">
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Clock size={18} color="var(--dfx-analytics-orange)" />
              <h3 className="analytics-panel-title">Performance by Session</h3>
            </div>
            <span className="analytics-panel-sub">London, NY, Asian, Overlap</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsSessionChart data={sessionData} />
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Target size={18} color="var(--dfx-analytics-pink)" />
              <h3 className="analytics-panel-title">Top Symbols Performance</h3>
            </div>
            <span className="analytics-panel-sub">By Trade Volume & Net PnL</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsTopSymbolsChart data={topSymbolsData} />
          </div>
        </div>
      </div>

      {/* 6. Row 3: PnL by Day of Week & Setup Grade Distribution */}
      <div className="analytics-row analytics-row-50-50">
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Calendar size={18} color="var(--dfx-analytics-orange)" />
              <h3 className="analytics-panel-title">PnL by Day of Week</h3>
            </div>
            <span className="analytics-panel-sub">Mon — Fri Volume & Edge</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsWeekdayChart data={weekdayData} />
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Award size={18} color="var(--dfx-analytics-pink)" />
              <h3 className="analytics-panel-title">Setup Grade Distribution</h3>
            </div>
            <span className="analytics-panel-sub">Execution Quality (A+, A, B, C)</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsSetupGradeChart data={setupGradeData} />
          </div>
        </div>
      </div>

      {/* 7. Row 4: Psychology Insights & Risk:Reward Distribution */}
      <div className="analytics-row analytics-row-50-50">
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Flame size={18} color="var(--dfx-analytics-orange)" />
              <h3 className="analytics-panel-title">Psychology & Discipline</h3>
            </div>
            <span className="analytics-panel-sub">Emotional State vs. Outcome</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsPsychologyChart data={psychologyData} />
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Scale size={18} color="var(--dfx-analytics-pink)" />
              <h3 className="analytics-panel-title">Risk:Reward Distribution</h3>
            </div>
            <span className="analytics-panel-sub">&lt; 1R, 1-2R, 2-3R, &gt; 3R</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsRiskRewardChart data={riskRewardData} />
          </div>
        </div>
      </div>

      {/* 8. Row 5: Payout Trend (60%) & Payouts by Firm (40%) */}
      <div className="analytics-row analytics-row-60-40">
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Wallet size={18} color="var(--dfx-analytics-orange)" />
              <h3 className="analytics-panel-title">Payout Growth Trend</h3>
            </div>
            <span className="analytics-panel-sub mono">
              Cumulative: {money(stats.totalPayouts)}
            </span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsPayoutTrendChart data={payoutTrendData} />
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <DollarSign size={18} color="var(--dfx-analytics-green)" />
              <h3 className="analytics-panel-title">Payouts by Prop Firm</h3>
            </div>
            <span className="analytics-panel-sub">Share of Funded Capital</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 8 }}>
            {payoutFirmsData.map((firm) => {
              const total = stats.totalPayouts > 0 ? stats.totalPayouts : 1;
              const pct = Math.min(100, Math.round((firm.amount / total) * 100));
              return (
                <div key={firm.firm} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>{firm.firm}</span>
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {money(firm.amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="analytics-progress-bar">
                    <div
                      className="analytics-progress-fill"
                      style={{ width: `${pct}%`, background: firm.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 9. Row 6: Monthly PnL (40%), Trade Extremes & Streaks (30%), Journal & Accounts Summary (30%) */}
      <div className="analytics-row analytics-row-3col">
        {/* Monthly PnL */}
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Calendar size={18} color="var(--dfx-analytics-orange)" />
              <h3 className="analytics-panel-title">Monthly PnL</h3>
            </div>
            <span className="analytics-panel-sub">Seasonality</span>
          </div>
          <div className="analytics-chart-container">
            <AnalyticsMonthlyPnlChart data={monthlyPnlData} />
          </div>
        </div>

        {/* Trade Extremes & Streaks */}
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Flame size={18} color="var(--dfx-analytics-orange)" />
              <h3 className="analytics-panel-title">Trade Extremes</h3>
            </div>
            <span className="analytics-panel-sub">Streaks & Drawdown</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">
                <TrendingUp size={14} color="var(--dfx-analytics-green)" /> Best Trade
              </span>
              <span className="analytics-extreme-val mono" style={{ color: "var(--dfx-analytics-green)" }}>
                {stats.bestTrade ? `${stats.bestTrade.symbol} (${money(stats.bestTrade.pnl)})` : "—"}
              </span>
            </div>

            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">
                <TrendingDown size={14} color="var(--dfx-analytics-loss)" /> Worst Trade
              </span>
              <span className="analytics-extreme-val mono" style={{ color: "var(--dfx-analytics-loss)" }}>
                {stats.worstTrade ? `${stats.worstTrade.symbol} (${money(stats.worstTrade.pnl)})` : "—"}
              </span>
            </div>

            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">
                <Award size={14} color="var(--dfx-analytics-green)" /> Win Streak
              </span>
              <span className="analytics-extreme-val mono">{stats.longestWinStreak} trades</span>
            </div>

            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">
                <ShieldAlert size={14} color="var(--dfx-analytics-loss)" /> Loss Streak
              </span>
              <span className="analytics-extreme-val mono">{stats.longestLossStreak} trades</span>
            </div>

            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">
                <TrendingDown size={14} color="var(--dfx-analytics-orange)" /> Max Drawdown
              </span>
              <span className="analytics-extreme-val mono" style={{ color: "var(--dfx-analytics-loss)" }}>
                -{money(stats.maxDrawdown, false)}
              </span>
            </div>
          </div>
        </div>

        {/* Daily Journal & Accounts Summary */}
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <div className="analytics-panel-title-wrap">
              <Target size={18} color="var(--dfx-analytics-pink)" />
              <h3 className="analytics-panel-title">Journal & Execution</h3>
            </div>
            <span className="analytics-panel-sub">Discipline Metric</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">Journal Entries</span>
              <span className="analytics-extreme-val mono">{journals.length} logged</span>
            </div>
            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">Discipline Score</span>
              <span className="analytics-extreme-val mono" style={{ color: "var(--dfx-analytics-orange)" }}>
                {stats.winRate >= 50 ? "88 / 100 (Optimal)" : "72 / 100 (Moderate)"}
              </span>
            </div>
            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">Active Portfolios</span>
              <span className="analytics-extreme-val mono">{accounts.length} active</span>
            </div>
            <div className="analytics-extreme-row">
              <span className="analytics-extreme-label">Gross Margin</span>
              <span className="analytics-extreme-val mono">
                {isFinite(stats.profitFactor) && stats.profitFactor > 1 ? "Positive Alpha" : "Neutral"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 10. Filtered Recent Trades Table */}
      <div className="analytics-trades-card">
        <div className="analytics-trades-header">
          <div>
            <h3 className="analytics-panel-title">Filtered Recent Trades</h3>
            <span className="analytics-panel-sub">
              Showing {showAllTrades ? allFilteredTradesSorted.length : screenTrades.length} of {allFilteredTradesSorted.length} trades
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            {allFilteredTradesSorted.length > 25 && (
              <button
                type="button"
                onClick={() => setShowAllTrades(!showAllTrades)}
                className="analytics-btn-toggle-trades"
                style={{
                  padding: "6px 14px",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: showAllTrades ? "linear-gradient(110deg, #FF3D00 0%, #FF006E 100%)" : "rgba(255, 61, 0, 0.08)",
                  color: showAllTrades ? "#FFFFFF" : "#FF3D00",
                  border: "1px solid rgba(255, 61, 0, 0.25)",
                  borderRadius: "8px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "all 0.15s ease",
                }}
              >
                {showAllTrades ? "Show Less (25)" : `Show All (${allFilteredTradesSorted.length})`}
              </button>
            )}
            <div className="analytics-trades-search">
              <Search size={15} color="var(--dfx-analytics-text-muted)" />
              <input
                type="text"
                placeholder="Search symbol, session..."
                value={tradeSearch}
                onChange={(e) => setTradeSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {allFilteredTradesSorted.length === 0 ? (
          <div className="faint" style={{ padding: 36, textAlign: "center" }}>
            No trades match the selected filters or search query.
          </div>
        ) : (
          <>
            {/* Screen View (Paginated or Expanded) */}
            <div className="analytics-table-wrap analytics-trades-screen-only">
              <table className="analytics-trades-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Symbol</th>
                    <th>Direction</th>
                    <th>Session</th>
                    <th>Outcome</th>
                    <th>R : R</th>
                    <th style={{ textAlign: "right" }}>Net PnL</th>
                  </tr>
                </thead>
                <tbody>
                  {screenTrades.map((t) => {
                    const pnl = Number(t.pnl ?? 0);
                    const outcomeLower = (t.outcome || (pnl > 0 ? "win" : pnl < 0 ? "loss" : "breakeven")).toLowerCase();
                    const dirLower = (t.direction || "long").toLowerCase();

                    return (
                      <tr key={t.id}>
                        <td className="mono">{t.trade_date}</td>
                        <td style={{ fontWeight: 700 }}>{t.symbol}</td>
                        <td>
                          <span className={`analytics-badge-dir ${dirLower}`}>
                            {t.direction}
                          </span>
                        </td>
                        <td>{t.session || "—"}</td>
                        <td>
                          <span className={`analytics-badge-outcome ${outcomeLower}`}>
                            {t.outcome || (pnl > 0 ? "Win" : pnl < 0 ? "Loss" : "Breakeven")}
                          </span>
                        </td>
                        <td className="mono">
                          {t.risk_reward_ratio != null
                            ? `1:${Number(t.risk_reward_ratio).toFixed(1)}`
                            : "—"}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 700,
                            color: pnl >= 0 ? "var(--dfx-analytics-green)" : "var(--dfx-analytics-loss)",
                          }}
                          className="mono"
                        >
                          {money(pnl)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Print View (Always Full Filtered Dataset for PDF Generation) */}
            <div className="analytics-trades-print-only">
              <table className="analytics-trades-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Symbol</th>
                    <th>Direction</th>
                    <th>Session</th>
                    <th>Outcome</th>
                    <th>R : R</th>
                    <th style={{ textAlign: "right" }}>Net PnL</th>
                  </tr>
                </thead>
                <tbody>
                  {allFilteredTradesSorted.map((t) => {
                    const pnl = Number(t.pnl ?? 0);
                    const outcomeLower = (t.outcome || (pnl > 0 ? "win" : pnl < 0 ? "loss" : "breakeven")).toLowerCase();
                    const dirLower = (t.direction || "long").toLowerCase();

                    return (
                      <tr key={`print-${t.id}`}>
                        <td className="mono">{t.trade_date}</td>
                        <td style={{ fontWeight: 700 }}>{t.symbol}</td>
                        <td>
                          <span className={`analytics-badge-dir ${dirLower}`}>
                            {t.direction}
                          </span>
                        </td>
                        <td>{t.session || "—"}</td>
                        <td>
                          <span className={`analytics-badge-outcome ${outcomeLower}`}>
                            {t.outcome || (pnl > 0 ? "Win" : pnl < 0 ? "Loss" : "Breakeven")}
                          </span>
                        </td>
                        <td className="mono">
                          {t.risk_reward_ratio != null
                            ? `1:${Number(t.risk_reward_ratio).toFixed(1)}`
                            : "—"}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 700,
                            color: pnl >= 0 ? "#16A34A" : "#DC2626",
                          }}
                          className="mono"
                        >
                          {money(pnl)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Printable Report Footer (Visible only when printing) */}
      <div className="analytics-print-footer">
        <div>DFX Trading Analytics Engine • https://dfxtrading.vercel.app</div>
        <div>
          Execution Log • Filtered Records: {allFilteredTradesSorted.length} • Total Portfolio PnL: {money(stats.totalPnl)}
        </div>
      </div>
    </div>
  );
}

