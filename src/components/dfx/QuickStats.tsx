import { useMemo } from "react";
import { Zap, Flame, BarChart2 } from "lucide-react";
import { calcJournalStreak, type ParsedJournal } from "@/lib/journal";

interface QuickStatsProps {
  entries: ParsedJournal[];
  viewYear: number;
  viewMonth: number;
}

export function QuickStats({ entries, viewYear, viewMonth }: QuickStatsProps) {
  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
  const monthEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(monthPrefix)),
    [entries, monthPrefix],
  );

  const streak = useMemo(() => calcJournalStreak(entries), [entries]);

  const avgPerWeek = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const weeksInMonth = daysInMonth / 7;
    if (monthEntries.length === 0 || weeksInMonth <= 0) return "0.0";
    return (monthEntries.length / weeksInMonth).toFixed(1);
  }, [monthEntries, viewYear, viewMonth]);

  return (
    <div className="panel quick-stats-panel">
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Zap size={18} className="flame-icon" />
          <h4 style={{ margin: 0 }}>Quick Stats</h4>
        </div>
      </div>

      <div className="quick-stats-grid">
        <div className="quick-stat-box">
          <div className="quick-stat-top faint">
            <BarChart2 size={13} /> This Month
          </div>
          <div className="quick-stat-val mono">{monthEntries.length}</div>
          <div className="quick-stat-sub faint">Logged days</div>
        </div>

        <div className="quick-stat-box">
          <div className="quick-stat-top faint">
            <Flame size={13} style={{ color: "var(--flame-1)" }} /> Writing Streak
          </div>
          <div className="quick-stat-val mono" style={{ color: "var(--flame-1)" }}>
            {streak} {streak === 1 ? "day" : "days"}
          </div>
          <div className="quick-stat-sub faint">Consecutive</div>
        </div>

        <div className="quick-stat-box">
          <div className="quick-stat-top faint">
            <Zap size={13} style={{ color: "var(--tech-2)" }} /> Avg per Week
          </div>
          <div className="quick-stat-val mono">{avgPerWeek}</div>
          <div className="quick-stat-sub faint">Sessions / wk</div>
        </div>
      </div>
    </div>
  );
}
