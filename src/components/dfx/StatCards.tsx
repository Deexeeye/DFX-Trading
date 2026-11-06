import { BookOpen, Target, TrendingUp, Award } from "lucide-react";
import { money } from "@/lib/trading";

export function StatCards({
  s,
  rangeLabel,
}: {
  s: { total: number; winRate: number; avgRR: number; totalPnl: number };
  rangeLabel: string;
}) {
  const trend = s.totalPnl > 0 ? "Up" : s.totalPnl < 0 ? "Down" : "Flat";
  return (
    <div className="stat-grid">
      <div className="stat-card c-teal">
        <div className="stat-top">
          <div className="stat-ic teal">
            <BookOpen />
          </div>
          <span className="badge">{rangeLabel}</span>
        </div>
        <div className="stat-val">{s.total}</div>
        <div className="stat-lbl">Total Trades</div>
      </div>
      <div className="stat-card c-blue">
        <div className="stat-top">
          <div className="stat-ic tech">
            <Target />
          </div>
          <span className="badge">Based on outcomes</span>
        </div>
        <div className="stat-val">{Math.round(s.winRate)}%</div>
        <div className="stat-lbl">Win Rate</div>
      </div>
      <div className="stat-card c-amber">
        <div className="stat-top">
          <div className="stat-ic flame">
            <TrendingUp />
          </div>
          <span className="badge">Average RR</span>
        </div>
        <div className="stat-val">{s.avgRR > 0 ? `1:${s.avgRR.toFixed(1)}` : "—"}</div>
        <div className="stat-lbl">Avg Risk:Reward</div>
      </div>
      <div className="stat-card c-green">
        <div className="stat-top">
          <div className="stat-ic green">
            <Award />
          </div>
          <span className="badge">{trend}</span>
        </div>
        <div
          className={`stat-val ${s.totalPnl > 0 ? "stat-pos" : s.totalPnl < 0 ? "stat-neg" : ""}`}
        >
          {money(s.totalPnl)}
        </div>
        <div className="stat-lbl">Total PnL</div>
      </div>
    </div>
  );
}
