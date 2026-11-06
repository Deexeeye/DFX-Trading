import React, { useMemo, useState, useEffect } from "react";
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Target,
  CheckCircle2,
  XCircle,
  BarChart3,
  PieChart,
  Calendar,
  Award,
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

interface ScenarioStat {
  scenario: string;
  total: number;
  wins: number;
  losses: number;
  winRate: number;
}

export function StatsCenterPage() {
  const { data: userProfile } = useUser();
  const userId = userProfile?.user?.id;

  const [trades, setTrades] = useState<BacktestTrade[]>(() => loadStoredBacktests(userId));

  useEffect(() => {
    setTrades(loadStoredBacktests(userId));
    const handleUpdate = () => setTrades(loadStoredBacktests(userId));
    window.addEventListener("dfx-backtest-updated", handleUpdate);
    return () => window.removeEventListener("dfx-backtest-updated", handleUpdate);
  }, [userId]);

  const stats = useMemo(() => {
    const total = trades.length;
    const wins = trades.filter((t) => t.result === "WIN").length;
    const losses = trades.filter((t) => t.result === "LOSS").length;
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

    // By symbol
    const symbolMap: Record<string, { wins: number; losses: number }> = {};
    trades.forEach((t) => {
      if (!symbolMap[t.symbol]) symbolMap[t.symbol] = { wins: 0, losses: 0 };
      if (t.result === "WIN") symbolMap[t.symbol].wins++;
      else symbolMap[t.symbol].losses++;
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

    // By scenario
    const scenarioMap: Record<string, { wins: number; losses: number }> = {};
    trades.forEach((t) => {
      const key = t.scenario || "Unknown";
      if (!scenarioMap[key]) scenarioMap[key] = { wins: 0, losses: 0 };
      if (t.result === "WIN") scenarioMap[key].wins++;
      else scenarioMap[key].losses++;
    });
    const byScenario: ScenarioStat[] = Object.entries(scenarioMap)
      .map(([scenario, { wins, losses }]) => ({
        scenario,
        total: wins + losses,
        wins,
        losses,
        winRate: wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0,
      }))
      .sort((a, b) => b.winRate - a.winRate);

    // By direction
    const buyTrades = trades.filter((t) => t.direction === "Buy");
    const sellTrades = trades.filter((t) => t.direction === "Sell");
    const buyWins = buyTrades.filter((t) => t.result === "WIN").length;
    const sellWins = sellTrades.filter((t) => t.result === "WIN").length;
    const buyWinRate = buyTrades.length > 0 ? Math.round((buyWins / buyTrades.length) * 100) : 0;
    const sellWinRate = sellTrades.length > 0 ? Math.round((sellWins / sellTrades.length) * 100) : 0;

    // Streaks
    let currentStreak = 0;
    let longestWinStreak = 0;
    let longestLossStreak = 0;
    let winStreak = 0;
    let lossStreak = 0;
    const sorted = [...trades].sort((a, b) => a.trade_number - b.trade_number);
    sorted.forEach((t) => {
      if (t.result === "WIN") {
        winStreak++;
        lossStreak = 0;
        longestWinStreak = Math.max(longestWinStreak, winStreak);
      } else {
        lossStreak++;
        winStreak = 0;
        longestLossStreak = Math.max(longestLossStreak, lossStreak);
      }
    });
    if (sorted.length > 0) {
      const last = sorted[sorted.length - 1];
      currentStreak = last.result === "WIN" ? winStreak : -lossStreak;
    }

    // Most recent 10 trades for recent performance
    const recentTrades = sorted.slice(-10).reverse();

    return {
      total,
      wins,
      losses,
      winRate,
      bySymbol,
      byScenario,
      buyTrades: buyTrades.length,
      sellTrades: sellTrades.length,
      buyWins,
      sellWins,
      buyWinRate,
      sellWinRate,
      longestWinStreak,
      longestLossStreak,
      currentStreak,
      recentTrades,
    };
  }, [trades]);

  if (trades.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "60px 24px" }}>
        <BarChart3 size={48} style={{ color: "var(--muted)", margin: "0 auto 16px" }} />
        <h3 style={{ margin: "0 0 8px", color: "var(--text)" }}>No Backtest Data Yet</h3>
        <p style={{ color: "var(--muted)", fontSize: 14 }}>
          Add backtested trades in the <strong>Backtested Trades</strong> section to see your statistics here.
        </p>
      </div>
    );
  }

  return (
    <div className="stats-center-wrap">
      {/* Overview Cards */}
      <div className="stats-overview-grid">
        <div className="stat-card-sm">
          <div className="stat-card-sm-icon" style={{ background: "rgba(99,102,241,0.12)", color: "#6366f1" }}>
            <Activity size={18} />
          </div>
          <div className="stat-card-sm-body">
            <div className="stat-card-sm-val">{stats.total}</div>
            <div className="stat-card-sm-label">Total Trades</div>
          </div>
        </div>

        <div className="stat-card-sm">
          <div className="stat-card-sm-icon" style={{ background: "rgba(34,197,94,0.12)", color: "#22c55e" }}>
            <CheckCircle2 size={18} />
          </div>
          <div className="stat-card-sm-body">
            <div className="stat-card-sm-val" style={{ color: "#22c55e" }}>{stats.wins}</div>
            <div className="stat-card-sm-label">Total Wins</div>
          </div>
        </div>

        <div className="stat-card-sm">
          <div className="stat-card-sm-icon" style={{ background: "rgba(239,68,68,0.12)", color: "#ef4444" }}>
            <XCircle size={18} />
          </div>
          <div className="stat-card-sm-body">
            <div className="stat-card-sm-val" style={{ color: "#ef4444" }}>{stats.losses}</div>
            <div className="stat-card-sm-label">Total Losses</div>
          </div>
        </div>

        <div className="stat-card-sm">
          <div
            className="stat-card-sm-icon"
            style={{
              background: stats.winRate >= 50 ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
              color: stats.winRate >= 50 ? "#22c55e" : "#ef4444",
            }}
          >
            <Target size={18} />
          </div>
          <div className="stat-card-sm-body">
            <div
              className="stat-card-sm-val"
              style={{ color: stats.winRate >= 50 ? "#22c55e" : "#ef4444" }}
            >
              {stats.winRate}%
            </div>
            <div className="stat-card-sm-label">Win Rate</div>
          </div>
        </div>

        <div className="stat-card-sm">
          <div className="stat-card-sm-icon" style={{ background: "rgba(34,197,94,0.12)", color: "#22c55e" }}>
            <Award size={18} />
          </div>
          <div className="stat-card-sm-body">
            <div className="stat-card-sm-val" style={{ color: "#22c55e" }}>{stats.longestWinStreak}</div>
            <div className="stat-card-sm-label">Best Win Streak</div>
          </div>
        </div>

        <div className="stat-card-sm">
          <div className="stat-card-sm-icon" style={{ background: "rgba(239,68,68,0.12)", color: "#ef4444" }}>
            <TrendingDown size={18} />
          </div>
          <div className="stat-card-sm-body">
            <div className="stat-card-sm-val" style={{ color: "#ef4444" }}>{stats.longestLossStreak}</div>
            <div className="stat-card-sm-label">Worst Loss Streak</div>
          </div>
        </div>
      </div>

      {/* Win/Loss Bar */}
      <div className="stats-section-card">
        <div className="stats-section-title">
          <PieChart size={16} />
          Win / Loss Ratio
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <span style={{ color: "#22c55e", fontWeight: 600, fontSize: 13 }}>
            {stats.wins} Wins ({stats.winRate}%)
          </span>
          <span style={{ color: "var(--muted)", fontSize: 12 }}>vs</span>
          <span style={{ color: "#ef4444", fontWeight: 600, fontSize: 13 }}>
            {stats.losses} Losses ({stats.total > 0 ? Math.round((stats.losses / stats.total) * 100) : 0}%)
          </span>
        </div>
        <div className="stats-wl-bar-track">
          <div
            className="stats-wl-bar-fill win"
            style={{ width: stats.total > 0 ? `${stats.winRate}%` : "0%" }}
          />
          <div
            className="stats-wl-bar-fill loss"
            style={{ width: stats.total > 0 ? `${100 - stats.winRate}%` : "0%" }}
          />
        </div>
      </div>

      {/* Direction Stats */}
      <div className="stats-two-col">
        <div className="stats-section-card">
          <div className="stats-section-title">
            <TrendingUp size={16} />
            Buy Trades
          </div>
          <div className="stats-dir-row">
            <span className="stats-dir-count">{stats.buyTrades} Trades</span>
            <span
              className="backtest-result-badge"
              style={{
                background: stats.buyWinRate >= 50 ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
                color: stats.buyWinRate >= 50 ? "#22c55e" : "#ef4444",
                border: `1px solid ${stats.buyWinRate >= 50 ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
              }}
            >
              {stats.buyWinRate}% WR
            </span>
          </div>
          <div className="stats-dir-breakdown">
            <span style={{ color: "#22c55e", fontSize: 12 }}>✓ {stats.buyWins} wins</span>
            <span style={{ color: "#ef4444", fontSize: 12 }}>✗ {stats.buyTrades - stats.buyWins} losses</span>
          </div>
        </div>

        <div className="stats-section-card">
          <div className="stats-section-title">
            <TrendingDown size={16} />
            Sell Trades
          </div>
          <div className="stats-dir-row">
            <span className="stats-dir-count">{stats.sellTrades} Trades</span>
            <span
              className="backtest-result-badge"
              style={{
                background: stats.sellWinRate >= 50 ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
                color: stats.sellWinRate >= 50 ? "#22c55e" : "#ef4444",
                border: `1px solid ${stats.sellWinRate >= 50 ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
              }}
            >
              {stats.sellWinRate}% WR
            </span>
          </div>
          <div className="stats-dir-breakdown">
            <span style={{ color: "#22c55e", fontSize: 12 }}>✓ {stats.sellWins} wins</span>
            <span style={{ color: "#ef4444", fontSize: 12 }}>✗ {stats.sellTrades - stats.sellWins} losses</span>
          </div>
        </div>
      </div>

      {/* Performance by Symbol */}
      {stats.bySymbol.length > 0 && (
        <div className="stats-section-card">
          <div className="stats-section-title">
            <BarChart3 size={16} />
            Performance by Symbol
          </div>
          <div className="stats-table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Trades</th>
                  <th>Wins</th>
                  <th>Losses</th>
                  <th>Win Rate</th>
                  <th>Bar</th>
                </tr>
              </thead>
              <tbody>
                {stats.bySymbol.map((s) => (
                  <tr key={s.symbol}>
                    <td><span className="stats-symbol-pill">{s.symbol}</span></td>
                    <td>{s.total}</td>
                    <td style={{ color: "#22c55e", fontWeight: 600 }}>{s.wins}</td>
                    <td style={{ color: "#ef4444", fontWeight: 600 }}>{s.losses}</td>
                    <td>
                      <span
                        style={{
                          color: s.winRate >= 50 ? "#22c55e" : "#ef4444",
                          fontWeight: 700,
                        }}
                      >
                        {s.winRate}%
                      </span>
                    </td>
                    <td>
                      <div className="stats-mini-bar-track">
                        <div
                          className="stats-mini-bar-fill"
                          style={{
                            width: `${s.winRate}%`,
                            background: s.winRate >= 50 ? "#22c55e" : "#ef4444",
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Performance by Scenario */}
      {stats.byScenario.length > 0 && (
        <div className="stats-section-card">
          <div className="stats-section-title">
            <Target size={16} />
            Performance by Scenario
          </div>
          <div className="stats-table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Trades</th>
                  <th>Wins</th>
                  <th>Losses</th>
                  <th>Win Rate</th>
                </tr>
              </thead>
              <tbody>
                {stats.byScenario.map((s) => (
                  <tr key={s.scenario}>
                    <td style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {s.scenario}
                    </td>
                    <td>{s.total}</td>
                    <td style={{ color: "#22c55e", fontWeight: 600 }}>{s.wins}</td>
                    <td style={{ color: "#ef4444", fontWeight: 600 }}>{s.losses}</td>
                    <td>
                      <span
                        style={{
                          color: s.winRate >= 50 ? "#22c55e" : "#ef4444",
                          fontWeight: 700,
                        }}
                      >
                        {s.winRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Performance */}
      {stats.recentTrades.length > 0 && (
        <div className="stats-section-card">
          <div className="stats-section-title">
            <Calendar size={16} />
            Recent Trades (Last 10)
          </div>
          <div className="stats-recent-row">
            {stats.recentTrades.map((t) => (
              <div
                key={t.id}
                className="stats-recent-dot"
                title={`#${t.trade_number} ${t.symbol} — ${t.result}`}
                style={{
                  background: t.result === "WIN" ? "#22c55e" : "#ef4444",
                }}
              >
                {t.result === "WIN" ? "W" : "L"}
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11, color: "var(--muted)", marginTop: 8 }}>
            Left = most recent trade
          </p>
        </div>
      )}
    </div>
  );
}

