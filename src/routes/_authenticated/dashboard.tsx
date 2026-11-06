import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  TrendingUp,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  Award,
  AlertTriangle,
  Activity,
  Receipt,
} from "lucide-react";
import { AccountSwitch, DashShell } from "@/components/dfx/DashShell";
import { StatCards } from "@/components/dfx/StatCards";
import { EquityChart, WeekdayWinLossChart } from "@/components/dfx/Charts";
import { TradingCalendar } from "@/components/dfx/TradingCalendar";
import { useScopedTrades, useUser } from "@/lib/data";
import {
  computeExtendedStats,
  equityCurve,
  filterByRange,
  byWeekdayWinsLosses,
  money,
  outcomeOf,
  getTradePips,
  type Trade,
} from "@/lib/trading";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — DFX" },
      { name: "description", content: "Your DFX trading command center." },
    ],
  }),
  component: Dashboard,
});

const ranges = [
  { k: "30", l: "30 days" },
  { k: "60", l: "60 days" },
  { k: "90", l: "90 days" },
  { k: "all", l: "All time" },
] as const;

function Dashboard() {
  const [range, setRange] = useState<"30" | "60" | "90" | "all" | "today">("30");
  const [recentTradesTab, setRecentTradesTab] = useState<"all" | "pnl" | "outcome">("all");
  const { data: me } = useUser();
  const { data: all = [], isLoading } = useScopedTrades();

  // Filter trades based on selected range
  const trades = useMemo(() => filterByRange(all, range), [all, range]);

  // Statistics and analytics
  const stats = useMemo(() => computeExtendedStats(trades), [trades]);
  const curve = useMemo(() => equityCurve(trades), [trades]);
  const weekdayStats = useMemo(() => byWeekdayWinsLosses(trades), [trades]);

  // Sorted recent trades (last 7)
  const recentTrades = useMemo(() => {
    return [...trades]
      .sort((a, b) =>
        (b.trade_date + (b.entry_time ?? "")).localeCompare(a.trade_date + (a.entry_time ?? "")),
      )
      .slice(0, 7);
  }, [trades]);

  const first = (me?.profile?.full_name || me?.user.email?.split("@")[0] || "Trader").split(" ")[0];

  const label = range === "today" ? "Today" : ranges.find((r) => r.k === range)!.l;

  return (
    <DashShell
      title="Trading Command Center"
      subtitle="Track performance, review timing, and stay aligned with your edge."
      actions={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <AccountSwitch />
        </div>
      }
    >
      {/* Four Performance Summary Cards */}
      <StatCards s={stats} rangeLabel={label} />

      {/* Date Range Filter Row */}
      <div className="filter-row">
        <div className="filter-pills">
          {ranges.map((r) => (
            <button
              key={r.k}
              type="button"
              className={range === r.k ? "pill active" : "pill"}
              onClick={() => setRange(r.k)}
            >
              {r.l}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={range === "today" ? "pill-today active" : "pill-today"}
          onClick={() => setRange("today")}
        >
          Today
        </button>
      </div>

      {/* Monthly Trading Calendar & Weekly/Monthly P&L Summary */}
      <TradingCalendar trades={trades} />

      {/* Performance Analytics Section */}
      <div className="dash-lower" style={{ marginBottom: 22 }}>
        {/* Cumulative P&L Chart */}
        <div className="panel">
          <div className="panel-head">
            <h4>Cumulative P&amp;L</h4>
            <span className="badge">{label}</span>
          </div>
          {isLoading ? (
            <p className="faint">Loading chart data…</p>
          ) : curve.length > 0 ? (
            <EquityChart data={curve} height={250} />
          ) : (
            <div className="empty-state" style={{ padding: "40px 16px" }}>
              <TrendingUp size={36} />
              <p>No trade data in this date range.</p>
              <Link to="/notebook" className="btn btn-primary btn-sm">
                Log a Trade
              </Link>
            </div>
          )}
        </div>

        {/* Day of Week Win/Loss Performance */}
        <div className="panel">
          <div className="panel-head">
            <h4>Wins &amp; Losses by Day of Week</h4>
            <span className="badge">Sun – Sat</span>
          </div>
          {isLoading ? (
            <p className="faint">Loading analytics…</p>
          ) : trades.length > 0 ? (
            <WeekdayWinLossChart data={weekdayStats} height={250} />
          ) : (
            <div className="empty-state" style={{ padding: "40px 16px" }}>
              <Receipt size={36} />
              <p>No trades logged yet in this date range.</p>
              <Link to="/trades" className="btn btn-ghost btn-sm">
                Open traders
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Additional Key Analytics Tiles */}
      <div className="secondary-metrics-grid">
        <div className="metric-tile">
          <div className="metric-tile-top">
            <Zap size={14} /> Profit Factor
          </div>
          <div className="metric-tile-val">
            {isFinite(stats.profitFactor) && stats.profitFactor > 0
              ? stats.profitFactor.toFixed(2)
              : stats.profitFactor === Infinity
                ? "∞"
                : "—"}
          </div>
          <div className="metric-tile-sub">Gross Win / Loss</div>
        </div>

        <div className="metric-tile">
          <div className="metric-tile-top">
            <ArrowUpRight size={14} style={{ color: "var(--win)" }} /> Avg Win
          </div>
          <div className={`metric-tile-val ${stats.avgWin > 0 ? "stat-pos" : ""}`}>
            {stats.avgWin > 0 ? money(stats.avgWin, false) : "—"}
          </div>
          <div className="metric-tile-sub">On winning trades</div>
        </div>

        <div className="metric-tile">
          <div className="metric-tile-top">
            <ArrowDownRight size={14} style={{ color: "var(--loss)" }} /> Avg Loss
          </div>
          <div className={`metric-tile-val ${stats.avgLoss > 0 ? "stat-neg" : ""}`}>
            {stats.avgLoss > 0 ? money(-stats.avgLoss, true) : "—"}
          </div>
          <div className="metric-tile-sub">On losing trades</div>
        </div>

        <div className="metric-tile">
          <div className="metric-tile-top">
            <Award size={14} style={{ color: "var(--flame-1)" }} /> Best Day
          </div>
          <div
            className={`metric-tile-val ${
              stats.bestDay && stats.bestDay.pnl > 0 ? "stat-pos" : ""
            }`}
          >
            {stats.bestDay ? money(stats.bestDay.pnl, true) : "—"}
          </div>
          <div className="metric-tile-sub">{stats.bestDay ? stats.bestDay.date : "No trades"}</div>
        </div>

        <div className="metric-tile">
          <div className="metric-tile-top">
            <AlertTriangle size={14} style={{ color: "var(--loss)" }} /> Worst Day
          </div>
          <div
            className={`metric-tile-val ${
              stats.worstDay && stats.worstDay.pnl < 0 ? "stat-neg" : ""
            }`}
          >
            {stats.worstDay ? money(stats.worstDay.pnl, true) : "—"}
          </div>
          <div className="metric-tile-sub">
            {stats.worstDay ? stats.worstDay.date : "No trades"}
          </div>
        </div>

        <div className="metric-tile">
          <div className="metric-tile-top">
            <Activity size={14} style={{ color: "var(--tech-2)" }} /> Max Drawdown
          </div>
          <div className={`metric-tile-val ${stats.maxDrawdown > 0 ? "stat-neg" : ""}`}>
            {stats.maxDrawdown > 0 ? money(-stats.maxDrawdown, true) : "$0.00"}
          </div>
          <div className="metric-tile-sub">Peak to trough</div>
        </div>
      </div>

      {/* Recent Trades Section (when trades exist) */}
      {recentTrades.length > 0 && (
        <div className="panel recent-trades-section">
          <div className="panel-head" style={{ flexWrap: "wrap", gap: 12 }}>
            <div>
              <h4>Recent Trades</h4>
              <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>
                Latest recorded activity for this account
              </p>
            </div>

            {/* Outcome and P&L Tab Switcher */}
            <div className="filter-pills" style={{ marginRight: "auto", marginLeft: 8 }}>
              <button
                type="button"
                className={recentTradesTab === "all" ? "pill active" : "pill"}
                onClick={() => setRecentTradesTab("all")}
              >
                All
              </button>
              <button
                type="button"
                className={recentTradesTab === "pnl" ? "pill active" : "pill"}
                onClick={() => setRecentTradesTab("pnl")}
              >
                P&amp;L
              </button>
              <button
                type="button"
                className={recentTradesTab === "outcome" ? "pill active" : "pill"}
                onClick={() => setRecentTradesTab("outcome")}
              >
                Outcome
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Link to="/trades" className="btn btn-ghost btn-xs">
                View All Trades
              </Link>
              <Link to="/trades" className="btn btn-primary btn-xs">
                <Plus size={13} /> Add Trade
              </Link>
            </div>
          </div>

          {/* Desktop Table View */}
          <div className="dfx-table-wrap recent-trades-table">
            <table className="dfx-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Symbol</th>
                  <th>Direction</th>
                  <th>SL Pips</th>
                  <th>TP Pips</th>
                  {recentTradesTab !== "outcome" && <th>P&amp;L</th>}
                  {recentTradesTab !== "pnl" && <th>Outcome</th>}
                </tr>
              </thead>
              <tbody>
                {recentTrades.map((t) => {
                  const outcome = t.outcome || outcomeOf(t.pnl);
                  const isLong = t.direction === "Long" || t.direction === "Buy";
                  const pnlNum = Number(t.pnl ?? 0);
                  const { slPips, tpPips } = getTradePips(t);

                  const pnlFormatted = (() => {
                    const amount = money(Math.abs(pnlNum)).replace(/^[+-]/, "");
                    if (outcome === "Win") return `+${amount}`;
                    if (outcome === "Loss") return `-${amount}`;
                    return pnlNum > 0 ? `+${amount}` : pnlNum < 0 ? `-${amount}` : amount;
                  })();

                  const pnlColor =
                    outcome === "Win" || pnlNum > 0
                      ? "#22C55E"
                      : outcome === "Loss" || pnlNum < 0
                        ? "#EF4444"
                        : "var(--text-2)";

                  return (
                    <tr key={t.id}>
                      <td className="faint">{t.trade_date}</td>
                      <td style={{ fontWeight: 600 }}>{t.symbol || "—"}</td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            color: isLong ? "var(--win)" : "var(--loss)",
                            borderColor: isLong
                              ? "rgba(52, 211, 153, 0.3)"
                              : "rgba(248, 113, 113, 0.3)",
                          }}
                        >
                          {isLong ? (
                            <ArrowUpRight size={12} style={{ display: "inline", marginRight: 2 }} />
                          ) : (
                            <ArrowDownRight
                              size={12}
                              style={{ display: "inline", marginRight: 2 }}
                            />
                          )}
                          {isLong ? "BUY" : "SELL"}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: 13 }}>
                        {slPips != null ? `${slPips} pips` : "—"}
                      </td>
                      <td className="mono" style={{ fontSize: 13 }}>
                        {tpPips != null ? `${tpPips} pips` : "—"}
                      </td>
                      {recentTradesTab !== "outcome" && (
                        <td
                          className="mono"
                          style={{
                            fontWeight: 700,
                            color: pnlColor,
                            fontSize: 13.5,
                          }}
                        >
                          {pnlFormatted}
                        </td>
                      )}
                      {recentTradesTab !== "pnl" && (
                        <td>
                          <span
                            className={`chip ${
                              outcome === "Win"
                                ? "win"
                                : outcome === "Loss"
                                  ? "loss"
                                  : outcome === "Breakeven"
                                    ? "be"
                                    : "tag"
                            }`}
                          >
                            {outcome}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="trades-mobile-cards">
            {recentTrades.map((t) => {
              const outcome = t.outcome || outcomeOf(t.pnl);
              const isLong = t.direction === "Long" || t.direction === "Buy";
              const pnlNum = Number(t.pnl ?? 0);
              const { slPips, tpPips } = getTradePips(t);

              const pnlFormatted = (() => {
                const amount = money(Math.abs(pnlNum)).replace(/^[+-]/, "");
                if (outcome === "Win") return `+${amount}`;
                if (outcome === "Loss") return `-${amount}`;
                return pnlNum > 0 ? `+${amount}` : pnlNum < 0 ? `-${amount}` : amount;
              })();

              const pnlColor =
                outcome === "Win" || pnlNum > 0
                  ? "#22C55E"
                  : outcome === "Loss" || pnlNum < 0
                    ? "#EF4444"
                    : "var(--text-2)";

              return (
                <div key={t.id} className="trade-card-item">
                  <div className="trade-card-row-top">
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{t.symbol || "—"}</span>
                    {recentTradesTab !== "pnl" && (
                      <span
                        className={`chip ${
                          outcome === "Win"
                            ? "win"
                            : outcome === "Loss"
                              ? "loss"
                              : outcome === "Breakeven"
                                ? "be"
                                : "tag"
                        }`}
                      >
                        {outcome}
                      </span>
                    )}
                  </div>
                  <div className="trade-card-row-mid">
                    <span className="faint">{t.trade_date}</span>
                    <span
                      style={{
                        color: isLong ? "var(--win)" : "var(--loss)",
                        fontWeight: 600,
                      }}
                    >
                      {isLong ? "BUY" : "SELL"}
                    </span>
                  </div>
                  <div className="trade-card-row-bot">
                    <span className="faint" style={{ fontSize: 12 }}>
                      SL: {slPips != null ? `${slPips}p` : "—"} · TP:{" "}
                      {tpPips != null ? `${tpPips}p` : "—"}
                    </span>
                    {recentTradesTab !== "outcome" && (
                      <span className="mono" style={{ fontWeight: 700, color: pnlColor }}>
                        {pnlFormatted}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Large Empty State Card (When no trades exist at all) */}
      {!isLoading && all.length === 0 && (
        <div className="panel empty-dashboard-card">
          <div className="empty-state-large">
            <div className="empty-ic-wrap">
              <TrendingUp size={36} />
            </div>
            <h3>No trades yet</h3>
            <p>Log your first trade using the checklist to start tracking your edge.</p>
            <Link to="/trades" className="btn btn-primary btn-lg">
              Log Your First Trade
            </Link>
          </div>
        </div>
      )}
    </DashShell>
  );
}
