import { useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
} from "lucide-react";
import { Modal } from "./DashShell";
import { money, outcomeOf, type Trade, getLocalDateString, parseLocalDate } from "@/lib/trading";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

interface TradingCalendarProps {
  trades: Trade[];
}

export function TradingCalendar({ trades }: TradingCalendarProps) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const currentYear = viewDate.getFullYear();
  const currentMonth = viewDate.getMonth();

  const monthLabel = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const prevMonth = () => {
    setViewDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const nextMonth = () => {
    setViewDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const jumpToToday = () => {
    setViewDate(new Date());
  };

  // Group all trades by date for O(1) lookup
  const tradesByDate = useMemo(() => {
    const map = new Map<string, Trade[]>();
    for (const t of trades) {
      if (!t.trade_date) continue;
      const list = map.get(t.trade_date) ?? [];
      list.push(t);
      map.set(t.trade_date, list);
    }
    return map;
  }, [trades]);

  // Calendar matrix calculation
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sun
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const todayStr = getLocalDateString();
    const cells: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      trades: Trade[];
      pnl: number;
      outcome: "win" | "loss" | "breakeven" | "none";
    }> = [];

    // Prev month padding days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevM = currentMonth === 0 ? 11 : currentMonth - 1;
      const prevY = currentMonth === 0 ? currentYear - 1 : currentYear;
      const dateStr = `${prevY}-${String(prevM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const dayTrades = tradesByDate.get(dateStr) ?? [];
      const dayPnl = dayTrades.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
      const outcome =
        dayTrades.length === 0 ? "none" : dayPnl > 0 ? "win" : dayPnl < 0 ? "loss" : "breakeven";

      cells.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        trades: dayTrades,
        pnl: dayPnl,
        outcome,
      });
    }

    // Current month days
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const dayTrades = tradesByDate.get(dateStr) ?? [];
      const dayPnl = dayTrades.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
      const outcome =
        dayTrades.length === 0 ? "none" : dayPnl > 0 ? "win" : dayPnl < 0 ? "loss" : "breakeven";

      cells.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        trades: dayTrades,
        pnl: dayPnl,
        outcome,
      });
    }

    // Next month padding days to complete grid rows
    const totalCells = cells.length;
    const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let dayNum = 1; dayNum <= remaining; dayNum++) {
      const nextM = currentMonth === 11 ? 0 : currentMonth + 1;
      const nextY = currentMonth === 11 ? currentYear + 1 : currentYear;
      const dateStr = `${nextY}-${String(nextM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const dayTrades = tradesByDate.get(dateStr) ?? [];
      const dayPnl = dayTrades.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
      const outcome =
        dayTrades.length === 0 ? "none" : dayPnl > 0 ? "win" : dayPnl < 0 ? "loss" : "breakeven";

      cells.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        trades: dayTrades,
        pnl: dayPnl,
        outcome,
      });
    }

    return cells;
  }, [currentYear, currentMonth, tradesByDate]);

  // Weekly & Monthly P&L Calculations
  const { monthTrades, monthPnl, monthWinRate, weeklySummaries } = useMemo(() => {
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;

    const inMonth = trades.filter((t) => t.trade_date?.startsWith(monthPrefix));
    const totalPnl = inMonth.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
    const wins = inMonth.filter((t) => Number(t.pnl ?? 0) > 0).length;
    const decided = inMonth.filter((t) => Number(t.pnl ?? 0) !== 0).length;
    const winRate = decided > 0 ? (wins / decided) * 100 : 0;

    // Define 5 weekly boundaries
    const weekDefs = [
      { name: "Week 1", start: 1, end: 7 },
      { name: "Week 2", start: 8, end: 14 },
      { name: "Week 3", start: 15, end: 21 },
      { name: "Week 4", start: 22, end: 28 },
      { name: "Week 5", start: 29, end: daysInMonth },
    ].filter((w) => w.start <= daysInMonth);

    const summaries = weekDefs.map((w) => {
      const endDay = Math.min(w.end, daysInMonth);
      const wTrades = inMonth.filter((t) => {
        if (!t.trade_date) return false;
        const day = Number(t.trade_date.slice(8, 10));
        return day >= w.start && day <= endDay;
      });
      const pnl = wTrades.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
      const wWins = wTrades.filter((t) => Number(t.pnl ?? 0) > 0).length;
      return {
        name: w.name,
        range: `${w.start}–${endDay}`,
        tradesCount: wTrades.length,
        wins: wWins,
        pnl,
      };
    });

    return {
      monthTrades: inMonth,
      monthPnl: totalPnl,
      monthWinRate: winRate,
      weeklySummaries: summaries,
    };
  }, [currentYear, currentMonth, trades]);

  // Selected date details
  const selectedTrades = useMemo(() => {
    if (!selectedDate) return [];
    return tradesByDate.get(selectedDate) ?? [];
  }, [selectedDate, tradesByDate]);

  const selectedDatePnl = useMemo(() => {
    return selectedTrades.reduce((sum, t) => sum + Number(t.pnl ?? 0), 0);
  }, [selectedTrades]);

  const formattedSelectedDate = useMemo(() => {
    if (!selectedDate) return "";
    const d = parseLocalDate(selectedDate);
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, [selectedDate]);

  return (
    <div className="cal-section-wrap">
      <div className="cal-layout">
        {/* Main Calendar Panel */}
        <div className="panel cal-main-panel">
          <div className="cal-toolbar">
            <div className="cal-title-group">
              <CalendarIcon size={20} className="flame-icon" />
              <h3>{monthLabel}</h3>
            </div>
            <div className="cal-nav-controls">
              <button
                type="button"
                className="btn btn-ghost btn-xs cal-today-btn"
                onClick={jumpToToday}
                title="Jump to current month"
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
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={nextMonth}
                  aria-label="Next Month"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>

          {/* Weekday column headers */}
          <div className="cal-weekdays">
            {WEEKDAYS.map((day) => (
              <div key={day} className="cal-weekday-head">
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="cal-grid" role="grid" aria-label={`Calendar for ${monthLabel}`}>
            {calendarDays.map((cell) => {
              const hasTrades = cell.trades.length > 0;
              const outcomeClass =
                cell.outcome === "win"
                  ? "is-win"
                  : cell.outcome === "loss"
                    ? "is-loss"
                    : cell.outcome === "breakeven"
                      ? "is-be"
                      : "";

              return (
                <div
                  key={cell.dateStr}
                  role="gridcell"
                  tabIndex={0}
                  className={`cal-day-cell ${cell.isCurrentMonth ? "in-month" : "out-month"} ${
                    cell.isToday ? "is-today" : ""
                  } ${hasTrades ? "has-trades" : ""} ${outcomeClass}`}
                  onClick={() => setSelectedDate(cell.dateStr)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedDate(cell.dateStr);
                    }
                  }}
                  title={
                    hasTrades
                      ? `${cell.dateStr}: ${cell.trades.length} trade(s), ${money(cell.pnl)}`
                      : `${cell.dateStr}: No trades`
                  }
                >
                  <div className="cal-day-top">
                    <span className={`cal-day-number ${cell.isToday ? "today-badge" : ""}`}>
                      {cell.dayNumber}
                    </span>
                    {hasTrades && (
                      <span className="cal-trade-count-badge">{cell.trades.length}T</span>
                    )}
                  </div>

                  {hasTrades ? (
                    <div className="cal-day-content">
                      <div
                        className={`cal-day-pnl ${
                          cell.pnl > 0 ? "stat-pos" : cell.pnl < 0 ? "stat-neg" : ""
                        }`}
                      >
                        {money(cell.pnl, true)}
                      </div>
                    </div>
                  ) : (
                    <div className="cal-day-empty-dot" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Weekly & Monthly P&L Summary Panel */}
        <div className="panel cal-summary-panel">
          <div className="cal-summary-head">
            <h4>Performance Summary</h4>
            <span className="badge">{monthLabel}</span>
          </div>

          {/* Monthly Total Card */}
          <div className="month-total-box">
            <div className="month-total-top">
              <span
                className="faint"
                style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: 0.8 }}
              >
                Monthly Net P&amp;L
              </span>
              <span className="badge">{monthTrades.length} trades</span>
            </div>
            <div
              className={`month-total-val mono ${
                monthPnl > 0 ? "stat-pos" : monthPnl < 0 ? "stat-neg" : ""
              }`}
            >
              {money(monthPnl, true)}
            </div>
            <div className="month-total-sub">
              <span>
                Win Rate: <strong className="mono">{Math.round(monthWinRate)}%</strong>
              </span>
            </div>
          </div>

          {/* Weekly P&L Rows */}
          <div className="weekly-rows-wrap">
            <div className="weekly-rows-title">Weekly Breakdown</div>
            <div className="weekly-list">
              {weeklySummaries.map((w) => (
                <div key={w.name} className="week-item">
                  <div className="week-item-left">
                    <div className="week-name">{w.name}</div>
                    <div className="week-range faint">Day {w.range}</div>
                  </div>
                  <div className="week-item-right">
                    <div
                      className={`week-pnl mono ${
                        w.pnl > 0 ? "stat-pos" : w.pnl < 0 ? "stat-neg" : "faint"
                      }`}
                    >
                      {money(w.pnl, true)}
                    </div>
                    <div className="week-trades faint">
                      {w.tradesCount} {w.tradesCount === 1 ? "trade" : "trades"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Date Inspection Modal */}
      {selectedDate && (
        <Modal
          title={formattedSelectedDate || "Trades for Date"}
          onClose={() => setSelectedDate(null)}
          footer={
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                width: "100%",
                alignItems: "center",
              }}
            >
              <span className="faint" style={{ fontSize: 13 }}>
                {selectedTrades.length} trade{selectedTrades.length === 1 ? "" : "s"} logged
              </span>
              <Link
                to="/notebook"
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedDate(null)}
              >
                <Plus size={14} /> Log a Trade
              </Link>
            </div>
          }
        >
          <div className="date-inspect-body">
            {/* Day P&L Header */}
            <div className="date-inspect-summary">
              <div className="date-summary-stat">
                <span className="faint">Daily P&amp;L</span>
                <span
                  className={`mono date-summary-val ${
                    selectedDatePnl > 0 ? "stat-pos" : selectedDatePnl < 0 ? "stat-neg" : ""
                  }`}
                >
                  {money(selectedDatePnl, true)}
                </span>
              </div>
              <div className="date-summary-stat">
                <span className="faint">Total Trades</span>
                <span className="mono date-summary-val">{selectedTrades.length}</span>
              </div>
              <div className="date-summary-stat">
                <span className="faint">Win Rate</span>
                <span className="mono date-summary-val">
                  {selectedTrades.length > 0
                    ? `${Math.round(
                        (selectedTrades.filter((t) => Number(t.pnl ?? 0) > 0).length /
                          selectedTrades.length) *
                          100,
                      )}%`
                    : "0%"}
                </span>
              </div>
            </div>

            {/* Trades List or Empty State */}
            {selectedTrades.length === 0 ? (
              <div className="empty-state" style={{ padding: "32px 16px" }}>
                <TrendingUp size={36} />
                <p>No trades logged for this date.</p>
                <Link
                  to="/notebook"
                  className="btn btn-primary btn-sm"
                  onClick={() => setSelectedDate(null)}
                >
                  Log Your First Trade
                </Link>
              </div>
            ) : (
              <div className="dfx-table-wrap" style={{ marginTop: 12 }}>
                <table className="dfx-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Direction</th>
                      <th>Entry</th>
                      <th>Exit</th>
                      <th>Quantity</th>
                      <th>P&amp;L</th>
                      <th>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTrades.map((t) => {
                      const out = outcomeOf(t.pnl);
                      const isLong = t.direction === "Long";
                      return (
                        <tr key={t.id}>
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
                                <ArrowUpRight
                                  size={12}
                                  style={{ display: "inline", marginRight: 2 }}
                                />
                              ) : (
                                <ArrowDownRight
                                  size={12}
                                  style={{ display: "inline", marginRight: 2 }}
                                />
                              )}
                              {t.direction || "—"}
                            </span>
                          </td>
                          <td className="mono">{t.entry_price ?? "—"}</td>
                          <td className="mono">{t.exit_price ?? "—"}</td>
                          <td className="mono">{t.quantity ?? "—"}</td>
                          <td
                            className={`mono ${
                              Number(t.pnl ?? 0) > 0
                                ? "stat-pos"
                                : Number(t.pnl ?? 0) < 0
                                  ? "stat-neg"
                                  : ""
                            }`}
                          >
                            {money(Number(t.pnl ?? 0), true)}
                          </td>
                          <td>
                            <span
                              className={`chip ${
                                out === "Win" ? "win" : out === "Loss" ? "loss" : "be"
                              }`}
                            >
                              {out}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
