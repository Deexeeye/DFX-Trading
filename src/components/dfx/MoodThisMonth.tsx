import { useMemo } from "react";
import { Smile } from "lucide-react";
import { calcMoodDistribution, type ParsedJournal } from "@/lib/journal";

interface MoodThisMonthProps {
  entries: ParsedJournal[];
  viewYear: number;
  viewMonth: number;
}

export function MoodThisMonth({ entries, viewYear, viewMonth }: MoodThisMonthProps) {
  const distribution = useMemo(() => {
    return calcMoodDistribution(entries, viewYear, viewMonth);
  }, [entries, viewYear, viewMonth]);

  const monthName = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
    });
  }, [viewYear, viewMonth]);

  return (
    <div className="panel mood-this-month-panel">
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Smile size={18} className="flame-icon" />
          <h4 style={{ margin: 0 }}>Mood This Month</h4>
        </div>
        <span className="badge">{monthName}</span>
      </div>

      {distribution.totalWithMood === 0 ? (
        <p className="faint" style={{ fontSize: 13, padding: "12px 0" }}>
          No moods recorded in {monthName} yet.
        </p>
      ) : (
        <div className="mood-breakdown-rows">
          {distribution.categories.map((cat) => (
            <div key={cat.name} className="mood-row-item">
              <div className="mood-row-header">
                <span className="mood-row-label">
                  <span style={{ marginRight: 6 }}>{cat.emoji}</span>
                  {cat.name}
                </span>
                <span className="mood-row-counts faint">
                  <strong className="mono" style={{ color: "var(--text-1)" }}>
                    {cat.count}
                  </strong>{" "}
                  ({cat.pct}%)
                </span>
              </div>
              <div className="mood-progress-track">
                <div
                  className="mood-progress-fill"
                  style={{
                    width: `${cat.pct}%`,
                    backgroundColor: cat.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
