import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  EquityPoint,
  MonthlyPnlPoint,
  PayoutTrendPoint,
  PsychologyPoint,
  RiskRewardBinPoint,
  SessionPerfPoint,
  SetupGradePoint,
  SymbolPerfPoint,
  WeekdayPoint,
  WinDonutPoint,
} from "./types";
import { money } from "@/lib/trading";

const axisStyle = {
  stroke: "#94A3B8",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

const tooltipStyle = {
  contentStyle: {
    background: "#0F172A",
    border: "1px solid rgba(255, 61, 0, 0.3)",
    borderRadius: "10px",
    color: "#F8FAFC",
    fontSize: "12px",
    boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
  },
  itemStyle: {
    color: "#F8FAFC",
  },
};

// 1. Equity Curve
export function AnalyticsEquityChart({ data }: { data: EquityPoint[] }) {
  if (!data || data.length === 0) {
    return <div className="faint" style={{ padding: 32, textAlign: "center" }}>No equity data available</div>;
  }

  const latestEquity = data[data.length - 1]?.equity ?? 0;
  const isPositive = latestEquity >= 0;
  const strokeColor = isPositive ? "#16A34A" : "#EF4444";
  const gradId = isPositive ? "equityPosGrad" : "equityNegGrad";

  return (
    <div style={{ width: "100%", height: 260, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.35} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="date" {...axisStyle} tickFormatter={(val) => (val?.length > 5 ? val.slice(5) : val)} />
          <YAxis {...axisStyle} tickFormatter={(val) => `$${Math.round(val)}`} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any) => [money(Number(val)), "Net Equity"]}
            labelFormatter={(label) => `Date: ${label}`}
          />
          <Area
            type="monotone"
            dataKey="equity"
            stroke={strokeColor}
            strokeWidth={2.5}
            fill={`url(#${gradId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// 2. Win / Loss Donut
export function AnalyticsWinDonutChart({
  data,
  winRate,
  totalTrades,
}: {
  data: WinDonutPoint[];
  winRate: number;
  totalTrades: number;
}) {
  const hasData = totalTrades > 0;

  return (
    <div style={{ width: "100%", height: 260, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={hasData ? data : [{ name: "No Trades", value: 1, color: "#E2E8F0" }]}
            cx="50%"
            cy="45%"
            innerRadius={65}
            outerRadius={88}
            paddingAngle={hasData ? 3 : 0}
            dataKey="value"
          >
            {hasData
              ? data.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)
              : <Cell fill="#94A3B8" opacity={0.3} />}
          </Pie>
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any) => [`${val} trades`, name]}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            iconType="circle"
            formatter={(val) => <span style={{ color: "var(--dfx-analytics-text-main)", fontSize: "12px", fontWeight: 600 }}>{val}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
      <div
        style={{
          position: "absolute",
          top: "40%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          textAlign: "center",
          pointerEvents: "none",
        }}
      >
        <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--dfx-analytics-text-main)" }}>
          {winRate.toFixed(1)}%
        </div>
        <div style={{ fontSize: "11px", fontWeight: 600, color: "var(--dfx-analytics-text-muted)", textTransform: "uppercase" }}>
          Win Rate
        </div>
      </div>
    </div>
  );
}

// 3. Performance by Session
export function AnalyticsSessionChart({ data }: { data: SessionPerfPoint[] }) {
  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="session" {...axisStyle} />
          <YAxis {...axisStyle} tickFormatter={(val) => `$${val}`} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any) => {
              if (name === "pnl") return [money(Number(val)), "Net PnL"];
              return [`${val} trades`, "Volume"];
            }}
          />
          <Bar dataKey="pnl" radius={[6, 6, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`bar-${index}`} fill={entry.pnl >= 0 ? "#16A36A" : "#EF4444"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 4. Top Symbols Performance (DFX Orange-to-Red Palette)
export function AnalyticsTopSymbolsChart({ data }: { data: SymbolPerfPoint[] }) {
  if (!data || data.length === 0) {
    return <div className="faint" style={{ padding: 32, textAlign: "center" }}>No symbol data</div>;
  }

  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" horizontal={false} />
          <XAxis type="number" {...axisStyle} tickFormatter={(val) => `$${val}`} />
          <YAxis dataKey="symbol" type="category" {...axisStyle} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any) => [money(Number(val)), "Net PnL"]}
          />
          <Bar dataKey="pnl" radius={[0, 6, 6, 0]}>
            {data.map((entry, index) => (
              <Cell key={`sym-${index}`} fill={entry.pnl >= 0 ? "#FF3D00" : "#EF4444"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 5. PnL by Weekday (DFX Flame Amber Palette)
export function AnalyticsWeekdayChart({ data }: { data: WeekdayPoint[] }) {
  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="day" {...axisStyle} />
          <YAxis {...axisStyle} tickFormatter={(val) => `$${val}`} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any, item: any) => [
              money(Number(val)),
              `Net PnL (${item.payload.trades} trades)`,
            ]}
          />
          <Bar dataKey="pnl" radius={[6, 6, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`day-${index}`} fill={entry.pnl >= 0 ? "#FF7A18" : "#EF4444"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 6. Setup Grade Distribution (DFX Harmonized Palette)
export function AnalyticsSetupGradeChart({ data }: { data: SetupGradePoint[] }) {
  const gradeColors: Record<string, string> = {
    "A+": "#16A36A",
    A: "#FF7A18",
    B: "#FF3D00",
    C: "#FF006E",
  };

  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="grade" {...axisStyle} />
          <YAxis {...axisStyle} allowDecimals={false} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any, item: any) => [
              `${val} trades (${money(item.payload.pnl)})`,
              `Grade ${item.payload.grade}`,
            ]}
          />
          <Bar dataKey="trades" radius={[6, 6, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`grade-${index}`} fill={gradeColors[entry.grade] || "#FF3D00"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 7. Psychology Insights (DFX Harmonized Palette)
export function AnalyticsPsychologyChart({ data }: { data: PsychologyPoint[] }) {
  const emoColors: Record<string, string> = {
    Disciplined: "#16A36A",
    Patient: "#FF7A18",
    FOMO: "#F59E0B",
    Revenge: "#EF4444",
    Overtrading: "#FF006E",
  };

  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="emotion" {...axisStyle} />
          <YAxis {...axisStyle} allowDecimals={false} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any, item: any) => [
              `${val} trades | PnL: ${money(item.payload.pnl)} | Win: ${item.payload.winRate.toFixed(0)}%`,
              item.payload.emotion,
            ]}
          />
          <Bar dataKey="trades" radius={[6, 6, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`emo-${index}`} fill={emoColors[entry.emotion] || "#FF3D00"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 8. Risk:Reward Distribution (DFX Orange Palette)
export function AnalyticsRiskRewardChart({ data }: { data: RiskRewardBinPoint[] }) {
  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="range" {...axisStyle} />
          <YAxis {...axisStyle} allowDecimals={false} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any, item: any) => [
              `${val} trades | PnL: ${money(item.payload.pnl)}`,
              item.payload.range,
            ]}
          />
          <Bar dataKey="count" fill="#FF3D00" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 9. Payout Trend (DFX Orange-to-Pink Gradient)
export function AnalyticsPayoutTrendChart({ data }: { data: PayoutTrendPoint[] }) {
  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="payoutFlameGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#FF3D00" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#FF006E" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="month" {...axisStyle} />
          <YAxis {...axisStyle} tickFormatter={(val) => `$${Math.round(val)}`} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any) => [money(Number(val)), "Cumulative Payout"]}
          />
          <Area
            type="monotone"
            dataKey="cumulative"
            stroke="#FF3D00"
            strokeWidth={2.5}
            fill="url(#payoutFlameGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// 10. Monthly PnL Breakdown
export function AnalyticsMonthlyPnlChart({ data }: { data: MonthlyPnlPoint[] }) {
  return (
    <div style={{ width: "100%", height: 250, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" vertical={false} />
          <XAxis dataKey="month" {...axisStyle} />
          <YAxis {...axisStyle} tickFormatter={(val) => `$${val}`} />
          <Tooltip
            {...tooltipStyle}
            formatter={(val: any, name: any, item: any) => [
              money(Number(val)),
              `Net PnL (${item.payload.trades} trades)`,
            ]}
          />
          <Bar dataKey="pnl" radius={[6, 6, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`month-${index}`} fill={entry.pnl >= 0 ? "#16A36A" : "#EF4444"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
