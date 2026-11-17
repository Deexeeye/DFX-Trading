import React, { useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  Award,
  Calendar as CalendarIcon,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Clock,
  Sparkles,
  Building2,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import type { PayoutRecord } from "./types";
import { computePayoutSummary } from "./payouts-storage";
import { money } from "@/lib/trading";

interface PayoutsDashboardTabProps {
  payouts: PayoutRecord[];
  onNavigateToJournal?: () => void;
  onAddPayout?: () => void;
}

const FIRM_COLORS: Record<string, string> = {
  FTMO: "#FF3D00",
  "Funding Pips": "#FF006E",
  "The Funded Trader": "#3B82F6",
  "Apex Trader Funding": "#10B981",
  "E8 Funding": "#F59E0B",
  Other: "#8B5CF6",
};

export function PayoutsDashboardTab({
  payouts = [],
  onNavigateToJournal,
  onAddPayout,
}: PayoutsDashboardTabProps) {
  // Summary Stats
  const stats = useMemo(() => computePayoutSummary(payouts), [payouts]);

  // Calendar State
  const [calDate, setCalDate] = useState<Date>(() => new Date());
  const [selectedCalDay, setSelectedCalDay] = useState<string | null>(null);

  // Group payouts by month for chart (Last 6-12 months)
  const monthlyChartData = useMemo(() => {
    const map: Record<string, number> = {};
    payouts.forEach((p) => {
      if (p.status === "Paid" && p.request_date) {
        const mKey = p.request_date.slice(0, 7); // YYYY-MM
        map[mKey] = (map[mKey] || 0) + Number(p.payout_amount);
      }
    });

    // Ensure at least recent months exist in order
    const now = new Date();
    const result: { month: string; amount: number; label: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      result.push({
        month: key,
        amount: map[key] || 0,
        label,
      });
    }
    return result;
  }, [payouts]);

  // Payouts by Firm Breakdown
  const firmDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    let total = 0;
    payouts.forEach((p) => {
      if (p.status === "Paid") {
        const amt = Number(p.payout_amount) || 0;
        map[p.prop_firm] = (map[p.prop_firm] || 0) + amt;
        total += amt;
      }
    });

    return Object.entries(map).map(([firm, amt]) => {
      const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
      const color = FIRM_COLORS[firm] || "#FF7A18";
      return {
        name: firm,
        value: amt,
        percentage: pct,
        color,
      };
    });
  }, [payouts]);

  // Calendar Grid for calDate
  const calendarDays = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    let startDayOfWeek = firstDay.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const days: {
      dateStr: string;
      dayNum: number;
      isCurrentMonth: boolean;
      payouts: PayoutRecord[];
      totalAmount: number;
    }[] = [];

    // Map payouts to dateStr
    const payoutsByDate: Record<string, PayoutRecord[]> = {};
    payouts.forEach((p) => {
      const d = p.payment_date || p.request_date;
      if (d) {
        if (!payoutsByDate[d]) payoutsByDate[d] = [];
        payoutsByDate[d]!.push(p);
      }
    });

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const prevD = new Date(year, month - 1, d);
      const str = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({
        dateStr: str,
        dayNum: d,
        isCurrentMonth: false,
        payouts: payoutsByDate[str] || [],
        totalAmount: (payoutsByDate[str] || []).reduce((acc, p) => acc + Number(p.payout_amount), 0),
      });
    }

    for (let d = 1; d <= lastDay.getDate(); d++) {
      const str = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayPayouts = payoutsByDate[str] || [];
      days.push({
        dateStr: str,
        dayNum: d,
        isCurrentMonth: true,
        payouts: dayPayouts,
        totalAmount: dayPayouts.reduce((acc, p) => acc + Number(p.payout_amount), 0),
      });
    }

    const remaining = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const nextD = new Date(year, month + 1, d);
      const str = `${nextD.getFullYear()}-${String(nextD.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({
        dateStr: str,
        dayNum: d,
        isCurrentMonth: false,
        payouts: payoutsByDate[str] || [],
        totalAmount: (payoutsByDate[str] || []).reduce((acc, p) => acc + Number(p.payout_amount), 0),
      });
    }

    return days;
  }, [calDate, payouts]);

  // Selected date payouts
  const selectedDatePayouts = useMemo(() => {
    if (!selectedCalDay) return [];
    return payouts.filter((p) => p.request_date === selectedCalDay || p.payment_date === selectedCalDay);
  }, [payouts, selectedCalDay]);

  // Recent Activity (5 most recent)
  const recentPayouts = useMemo(() => {
    return [...payouts]
      .sort((a, b) => (b.request_date || "").localeCompare(a.request_date || ""))
      .slice(0, 5);
  }, [payouts]);

  return (
    <div className="payouts-container">
      {/* 1. Top 5 Summary Cards */}
      <div className="payouts-stats-grid">
        {/* Card 1: Lifetime Payout */}
        <div className="payouts-stat-card">
          <div className="payouts-stat-top">
            <span className="payouts-stat-label">Lifetime Payout</span>
            <div
              className="payouts-stat-icon-wrap"
              style={{ background: "var(--dfx-payout-flame-tint)", color: "var(--dfx-payout-flame-start)" }}
            >
              <Wallet size={18} />
            </div>
          </div>
          <div className="payouts-stat-val mono" style={{ color: "#FF3D00" }}>
            {money(stats.lifetimePayout)}
          </div>
          <div className="payouts-stat-sub">
            <CheckCircle2 size={13} color="#10B981" />
            <span>{stats.totalPaidCount} successful withdrawals</span>
          </div>
        </div>

        {/* Card 2: Average Payout */}
        <div className="payouts-stat-card">
          <div className="payouts-stat-top">
            <span className="payouts-stat-label">Average Payout</span>
            <div
              className="payouts-stat-icon-wrap"
              style={{ background: "rgba(255, 0, 110, 0.12)", color: "#FF006E" }}
            >
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="payouts-stat-val mono">
            {money(stats.averagePayout)}
          </div>
          <div className="payouts-stat-sub">
            <span>Per approved cycle</span>
          </div>
        </div>

        {/* Card 3: Largest Payout */}
        <div className="payouts-stat-card">
          <div className="payouts-stat-top">
            <span className="payouts-stat-label">Largest Payout</span>
            <div
              className="payouts-stat-icon-wrap"
              style={{ background: "var(--dfx-payout-green-tint)", color: "var(--dfx-payout-green)" }}
            >
              <Award size={18} />
            </div>
          </div>
          <div className="payouts-stat-val mono" style={{ color: "#10B981" }}>
            {money(stats.largestPayout)}
          </div>
          <div className="payouts-stat-sub">
            <span>{stats.largestPayoutFirm}</span> • <span>{stats.largestPayoutDate}</span>
          </div>
        </div>

        {/* Card 4: Most Profitable Firm */}
        <div className="payouts-stat-card">
          <div className="payouts-stat-top">
            <span className="payouts-stat-label">Most Profitable Firm</span>
            <div
              className="payouts-stat-icon-wrap"
              style={{ background: "rgba(59, 130, 246, 0.12)", color: "#3B82F6" }}
            >
              <Building2 size={18} />
            </div>
          </div>
          <div className="payouts-stat-val" style={{ fontSize: "19px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {stats.mostProfitableFirm.name}
          </div>
          <div className="payouts-stat-sub mono">
            <span>{money(stats.mostProfitableFirm.total)}</span> (
            {stats.lifetimePayout > 0 ? Math.round((stats.mostProfitableFirm.total / stats.lifetimePayout) * 100) : 0}%)
          </div>
        </div>

        {/* Card 5: Payouts This Month */}
        <div className="payouts-stat-card">
          <div className="payouts-stat-top">
            <span className="payouts-stat-label">Payouts This Month</span>
            <div
              className="payouts-stat-icon-wrap"
              style={{ background: "rgba(245, 158, 11, 0.15)", color: "#F59E0B" }}
            >
              <CalendarIcon size={18} />
            </div>
          </div>
          <div className="payouts-stat-val mono" style={{ color: "#F59E0B" }}>
            {money(stats.payoutsThisMonth)}
          </div>
          <div className="payouts-stat-sub">
            <span>Last month: {money(stats.payoutsLastMonth)}</span>
          </div>
        </div>
      </div>

      {/* 2. Charts Row: Monthly Payout Growth & Payouts by Prop Firm */}
      <div className="payouts-row-65-35">
        {/* Monthly Payout Growth Chart */}
        <div className="payouts-panel">
          <div className="payouts-panel-header">
            <div className="payouts-panel-title-wrap">
              <Sparkles size={18} color="#FF3D00" />
              <h3 className="payouts-panel-title">Monthly Payout Volume</h3>
            </div>
            <span className="payouts-panel-sub mono">
              Cumulative Growth: {money(stats.lifetimePayout)}
            </span>
          </div>

          <div className="payouts-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="payoutBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF3D00" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#FF006E" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  stroke="#64748B"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                  tickFormatter={(val) => `$${Math.round(val / 1000)}k`}
                />
                <Tooltip
                  formatter={(val: number | string | undefined) => [money(Number(val ?? 0)), "Payout Volume"]}
                  contentStyle={{
                    background: "#0F172A",
                    border: "1px solid rgba(255,61,0,0.3)",
                    borderRadius: "8px",
                    color: "#FFFFFF",
                  }}
                />
                <Bar dataKey="amount" fill="url(#payoutBarGrad)" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payouts by Prop Firm Donut */}
        <div className="payouts-panel">
          <div className="payouts-panel-header">
            <div className="payouts-panel-title-wrap">
              <Building2 size={18} color="#FF006E" />
              <h3 className="payouts-panel-title">Payouts by Prop Firm</h3>
            </div>
            <span className="payouts-panel-sub">Share of Capital</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, height: "100%", justifyContent: "center" }}>
            <div style={{ width: "100%", height: 160 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={firmDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={4}
                  >
                    {firmDistribution.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number | string | undefined) => [money(Number(val ?? 0)), "Total Paid"]}
                    contentStyle={{
                      background: "#0F172A",
                      border: "1px solid rgba(255,255,255,0.15)",
                      borderRadius: "8px",
                      color: "#FFFFFF",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legend pills */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              {firmDistribution.map((f) => (
                <div
                  key={f.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    background: "rgba(255,255,255,0.04)",
                    padding: "3px 8px",
                    borderRadius: 6,
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: f.color }} />
                  <span>{f.name}</span>
                  <strong className="mono">{f.percentage}%</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Row 2: Monthly Payout Calendar & Income Distribution */}
      <div className="payouts-row-50-50">
        {/* Interactive Monthly Payout Calendar */}
        <div className="payouts-panel">
          <div className="payouts-panel-header">
            <div className="payouts-panel-title-wrap">
              <CalendarIcon size={18} color="#FF3D00" />
              <h3 className="payouts-panel-title">Monthly Payout Calendar</h3>
            </div>
            <div className="payouts-cal-nav">
              <button
                type="button"
                className="payouts-cal-arrow"
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
                title="Previous Month"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="payouts-cal-title">
                {calDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </span>
              <button
                type="button"
                className="payouts-cal-arrow"
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
                title="Next Month"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="payouts-cal-weekdays">
            <span>Mo</span>
            <span>Tu</span>
            <span>We</span>
            <span>Th</span>
            <span>Fr</span>
            <span>Sa</span>
            <span>Su</span>
          </div>

          <div className="payouts-cal-grid">
            {calendarDays.map((cell) => {
              const hasPayout = cell.payouts.length > 0;
              const isSelected = selectedCalDay === cell.dateStr;

              return (
                <div
                  key={cell.dateStr}
                  className={`payouts-cal-cell ${hasPayout ? "has-payout" : ""} ${isSelected ? "selected" : ""}`}
                  style={{ opacity: cell.isCurrentMonth ? 1 : 0.35 }}
                  onClick={() => setSelectedCalDay(hasPayout ? cell.dateStr : null)}
                >
                  <span className="payouts-cal-day-num">{cell.dayNum}</span>
                  {hasPayout && (
                    <span className="payouts-cal-badge mono">
                      +${Math.round(cell.totalAmount / 1000)}k
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Date Click Popup / Banner */}
          {selectedCalDay && selectedDatePayouts.length > 0 && (
            <div className="payouts-cal-selected-card">
              <div>
                <strong style={{ color: "#FF3D00" }}>{selectedCalDay}</strong>
                <div style={{ fontSize: 13, color: "var(--dfx-payout-text-main)", marginTop: 2 }}>
                  {selectedDatePayouts.map((p) => (
                    <div key={p.id}>
                      {p.prop_firm} ({p.account_name}): <strong>{money(p.payout_amount)}</strong> • Status: {p.status}
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="payouts-btn-secondary"
                style={{ fontSize: 11, padding: "4px 8px" }}
                onClick={() => setSelectedCalDay(null)}
              >
                Close
              </button>
            </div>
          )}
        </div>

        {/* Income Distribution by Firm & Performance Summary */}
        <div className="payouts-panel">
          <div className="payouts-panel-header">
            <div className="payouts-panel-title-wrap">
              <DollarSign size={18} color="#10B981" />
              <h3 className="payouts-panel-title">Income Distribution & Performance</h3>
            </div>
            <span className="payouts-panel-sub">Prop Firm Diversification</span>
          </div>

          {/* Firm Progress Bars */}
          <div className="payouts-firm-dist-list">
            {firmDistribution.map((firm) => (
              <div key={firm.name} className="payouts-firm-item">
                <div className="payouts-firm-head">
                  <span className="payouts-firm-name">{firm.name}</span>
                  <span className="payouts-firm-amount mono">
                    {money(firm.value)} ({firm.percentage}%)
                  </span>
                </div>
                <div className="payouts-firm-bar-bg">
                  <div
                    className="payouts-firm-bar-fill"
                    style={{ width: `${firm.percentage}%`, background: firm.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Performance Summary Metrics */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--dfx-payout-card-border)" }}>
            <div>
              <span style={{ fontSize: 11, color: "var(--dfx-payout-text-muted)", textTransform: "uppercase" }}>Processed</span>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
                {stats.totalPaidCount} Payouts
              </div>
            </div>
            <div>
              <span style={{ fontSize: 11, color: "var(--dfx-payout-text-muted)", textTransform: "uppercase" }}>Pending</span>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: "#F59E0B", marginTop: 2 }}>
                {stats.pendingCount + stats.processingCount} Requests
              </div>
            </div>
            <div>
              <span style={{ fontSize: 11, color: "var(--dfx-payout-text-muted)", textTransform: "uppercase" }}>Success Rate</span>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: "#10B981", marginTop: 2 }}>
                {stats.successRate}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Recent Activity Table */}
      <div className="payouts-panel">
        <div className="payouts-panel-header">
          <div className="payouts-panel-title-wrap">
            <Clock size={18} color="#FF3D00" />
            <h3 className="payouts-panel-title">Recent Payout Activity</h3>
          </div>
          {onNavigateToJournal && (
            <button
              type="button"
              className="payouts-btn-secondary"
              onClick={onNavigateToJournal}
            >
              View Full Journal ({payouts.length})
            </button>
          )}
        </div>

        <div className="payouts-table-wrap">
          <table className="payouts-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Prop Firm</th>
                <th>Account</th>
                <th>Gross Amount</th>
                <th>Split</th>
                <th>Net Payout</th>
                <th>Method</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentPayouts.map((p) => {
                const statusLower = p.status.toLowerCase();
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.payment_date || p.request_date}</td>
                    <td style={{ fontWeight: 700 }}>{p.prop_firm}</td>
                    <td>{p.account_name}</td>
                    <td className="mono">{money(p.amount)}</td>
                    <td className="mono">{p.profit_split}%</td>
                    <td className="mono" style={{ fontWeight: 700, color: "#FF3D00" }}>
                      {money(p.payout_amount)}
                    </td>
                    <td>{p.method}</td>
                    <td>
                      <span className={`payout-status-badge ${statusLower}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
