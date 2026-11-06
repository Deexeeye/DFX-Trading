import { useMemo } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus } from "lucide-react";
import { getLocalDateString } from "@/lib/trading";
import { MOODS, type ParsedJournal } from "@/lib/journal";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

interface JournalCalendarProps {
  entries: ParsedJournal[];
  viewYear: number;
  viewMonth: number;
  onChangeMonth: (year: number, month: number) => void;
  onSelectDate: (dateStr: string, existingEntry?: ParsedJournal) => void;
}

export function JournalCalendar({
  entries,
  viewYear,
  viewMonth,
  onChangeMonth,
  onSelectDate,
}: JournalCalendarProps) {
  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      onChangeMonth(viewYear - 1, 11);
    } else {
      onChangeMonth(viewYear, viewMonth - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      onChangeMonth(viewYear + 1, 0);
    } else {
      onChangeMonth(viewYear, viewMonth + 1);
    }
  };

  const jumpToToday = () => {
    const now = new Date();
    onChangeMonth(now.getFullYear(), now.getMonth());
  };

  // Map entries by date for fast lookup
  const entriesByDate = useMemo(() => {
    const map = new Map<string, ParsedJournal>();
    for (const e of entries) {
      if (!e.date) continue;
      map.set(e.date, e);
    }
    return map;
  }, [entries]);

  // Calendar cells matrix
  const days = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const todayStr = getLocalDateString();

    const cells: {
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      entry?: ParsedJournal | undefined;
    }[] = [];

    // Leading days from prev month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
      const dateStr = `${prevY}-${String(prevM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      cells.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        entry: entriesByDate.get(dateStr),
      });
    }

    // Days in current month
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      cells.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        entry: entriesByDate.get(dateStr),
      });
    }

    // Trailing days from next month
    const totalCells = cells.length;
    const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let dayNum = 1; dayNum <= remaining; dayNum++) {
      const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
      const dateStr = `${nextY}-${String(nextM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      cells.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        entry: entriesByDate.get(dateStr),
      });
    }

    return cells;
  }, [viewYear, viewMonth, entriesByDate]);

  return (
    <div className="panel journal-cal-panel">
      <div className="journal-cal-header">
        <div className="cal-title-group">
          <CalendarIcon size={18} className="flame-icon" />
          <h4 style={{ margin: 0 }}>{monthLabel}</h4>
        </div>
        <div className="cal-nav-controls">
          <button
            type="button"
            className="btn btn-ghost btn-xs cal-today-btn"
            onClick={jumpToToday}
          >
            Today
          </button>
          <div className="cal-nav-arrows">
            <button
              type="button"
              className="icon-btn"
              onClick={prevMonth}
              aria-label="Previous Month"
            >
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="icon-btn" onClick={nextMonth} aria-label="Next Month">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="cal-weekdays" style={{ marginTop: 12 }}>
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-weekday-head">
            {w}
          </div>
        ))}
      </div>

      <div
        className="journal-cal-grid"
        role="grid"
        aria-label={`Journal calendar for ${monthLabel}`}
      >
        {days.map((cell) => {
          const hasEntry = Boolean(cell.entry);
          const moodInfo = cell.entry?.mood ? MOODS.find((m) => m.type === cell.entry?.mood) : null;

          return (
            <div
              key={cell.dateStr}
              tabIndex={0}
              role="gridcell"
              className={`jcal-cell ${cell.isCurrentMonth ? "in-month" : "out-month"} ${
                cell.isToday ? "is-today" : ""
              } ${hasEntry ? "has-entry" : ""}`}
              onClick={() => onSelectDate(cell.dateStr, cell.entry)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectDate(cell.dateStr, cell.entry);
                }
              }}
              title={
                hasEntry
                  ? `${cell.dateStr}: ${cell.entry?.title || "Journal entry"} (${cell.entry?.mood || "No mood"})`
                  : `${cell.dateStr}: Click to log day`
              }
            >
              <span className={`jcal-day-num ${cell.isToday ? "today-badge" : ""}`}>
                {cell.dayNumber}
              </span>
              {hasEntry ? (
                <div className="jcal-entry-mark">
                  {moodInfo ? (
                    <span className="jcal-mood-emoji">{moodInfo.emoji}</span>
                  ) : (
                    <span className="jcal-dot" />
                  )}
                </div>
              ) : (
                <div className="jcal-hover-add">
                  <Plus size={10} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
