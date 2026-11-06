import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const axis = { stroke: "#5E6B80", fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = {
  contentStyle: {
    background: "#0F172A",
    border: "1px solid rgba(255,255,255,0.09)",
    borderRadius: 12,
    color: "#F3F5F9",
    fontSize: 12,
  },
};

export function EquityChart({
  data,
  height = 240,
}: {
  data: { date: string; equity: number }[];
  height?: number;
}) {
  return (
    <div className="chart-wrapper" style={{ width: "100%", minWidth: 0, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="eqLine" x1="0" y1="0" x2="1" y2="0">
              <stop stopColor="#7F00FF" />
              <stop offset="0.5" stopColor="#FF3D00" />
              <stop offset="1" stopColor="#FF7A18" />
            </linearGradient>
            <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#FF3D00" stopOpacity={0.28} />
              <stop offset="1" stopColor="#FF3D00" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="date" {...axis} />
          <YAxis
            {...axis}
            tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
          />
          <Tooltip
            {...tip}
            formatter={(val: any) => [
              `${Number(val) < 0 ? "-" : "+"}$${Math.abs(Number(val ?? 0)).toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
              "Cumulative P&L",
            ]}
            labelFormatter={(lbl) => `Date: ${lbl}`}
          />
          <Area
            type="monotone"
            dataKey="equity"
            stroke="url(#eqLine)"
            strokeWidth={3}
            fill="url(#eqFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeekdayWinLossChart({
  data,
  height = 240,
}: {
  data: { day: string; wins: number; losses: number; total: number; pnl: number }[];
  height?: number;
}) {
  return (
    <div className="chart-wrapper" style={{ width: "100%", minWidth: 0, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -15, right: 8, top: 8, bottom: 4 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="day" {...axis} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip
            {...tip}
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            formatter={(value: any, name: any) => [`${value} trades`, name]}
            labelFormatter={(label) => `Day: ${label}`}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{
              fontSize: 12,
              paddingBottom: 8,
              color: "#9AA6B8",
            }}
          />
          <Bar dataKey="wins" name="Wins" fill="#34D399" radius={[4, 4, 0, 0]} />
          <Bar dataKey="losses" name="Losses" fill="#F87171" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PnlBars({
  data,
  height = 220,
}: {
  data: { name: string; pnl: number }[];
  height?: number;
}) {
  return (
    <div className="chart-wrapper" style={{ width: "100%", minWidth: 0, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="barG" x1="0" y1="0" x2="1" y2="0">
              <stop stopColor="#7F00FF" />
              <stop offset="0.5" stopColor="#FF3D00" />
              <stop offset="1" stopColor="#FF7A18" />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="name" {...axis} />
          <YAxis {...axis} />
          <Tooltip {...tip} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
          <Bar dataKey="pnl" radius={[5, 5, 5, 5]}>
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={d.pnl > 0 ? "url(#barG)" : d.pnl < 0 ? "#F87171" : "rgba(255,255,255,0.09)"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WinDonut({ wins, losses, be }: { wins: number; losses: number; be: number }) {
  const data = [
    { name: "Win", v: wins, c: "#34D399" },
    { name: "Loss", v: losses, c: "#F87171" },
    { name: "Breakeven", v: be, c: "#5E6B80" },
  ].filter((d) => d.v > 0);
  const rate = wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0;
  return (
    <div style={{ position: "relative", width: "100%", minWidth: 0, height: 200 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data.length ? data : [{ name: "None", v: 1, c: "rgba(255,255,255,0.09)" }]}
            dataKey="v"
            innerRadius={62}
            outerRadius={80}
            stroke="none"
            paddingAngle={2}
          >
            {(data.length ? data : [{ c: "rgba(255,255,255,0.09)" }]).map((d, i) => (
              <Cell key={i} fill={d.c} />
            ))}
          </Pie>
          <Tooltip {...tip} />
        </PieChart>
      </ResponsiveContainer>
      <div
        className="mono"
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 26,
          fontWeight: 600,
        }}
      >
        {rate}%
      </div>
    </div>
  );
}
