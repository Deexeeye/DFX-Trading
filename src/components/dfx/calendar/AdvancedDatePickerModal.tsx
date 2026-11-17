import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  AlertCircle,
} from "lucide-react";

export interface DateRangePickerProps {
  isOpen: boolean;
  onClose: () => void;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  onApply: (range: { startDate: string; endDate: string; label?: string }) => void;
  timezone?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

// Format Date object to YYYY-MM-DD (local date)
function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDate(str: string): Date {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

// Get array of days for month view (starts on Monday)
function getMonthGrid(year: number, month: number) {
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  // Day of week: 0 is Sun, 1 is Mon... convert so Mon is 0, Sun is 6
  let startDayOfWeek = firstDayOfMonth.getDay() - 1;
  if (startDayOfWeek === -1) startDayOfWeek = 6;

  const totalDays = lastDayOfMonth.getDate();
  const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

  // Previous month filler days
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const d = prevMonthLastDay - i;
    const prevDate = new Date(year, month - 1, d);
    days.push({
      dateStr: toIsoDate(prevDate),
      dayNum: d,
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let d = 1; d <= totalDays; d++) {
    const curDate = new Date(year, month, d);
    days.push({
      dateStr: toIsoDate(curDate),
      dayNum: d,
      isCurrentMonth: true,
    });
  }

  // Next month filler days to complete rows (up to 42 cells or full weeks)
  const remainingCells = (7 - (days.length % 7)) % 7;
  for (let d = 1; d <= remainingCells; d++) {
    const nextDate = new Date(year, month + 1, d);
    days.push({
      dateStr: toIsoDate(nextDate),
      dayNum: d,
      isCurrentMonth: false,
    });
  }

  return days;
}

export function AdvancedDatePickerModal({
  isOpen,
  onClose,
  startDate,
  endDate,
  onApply,
}: DateRangePickerProps) {
  // Staging state
  const [rangeStart, setRangeStart] = useState<string>(startDate || toIsoDate(new Date()));
  const [rangeEnd, setRangeEnd] = useState<string>(endDate || startDate || toIsoDate(new Date()));
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [selectingStep, setSelectingStep] = useState<"start" | "end">("start");
  const [warningMsg, setWarningMsg] = useState<string | null>(null);

  // Current calendar view base (Year & Month of Left Month)
  const [viewYear, setViewYear] = useState<number>(() => {
    return parseIsoDate(startDate || toIsoDate(new Date())).getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    return parseIsoDate(startDate || toIsoDate(new Date())).getMonth();
  });

  // Sync staging state whenever modal opens
  useEffect(() => {
    if (isOpen) {
      const today = toIsoDate(new Date());
      const s = startDate || today;
      const e = endDate || s;
      setRangeStart(s);
      setRangeEnd(e);
      setSelectingStep("start");
      setWarningMsg(null);
      const parsed = parseIsoDate(s);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [isOpen, startDate, endDate]);

  // Navigate months
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Month 2 is viewMonth + 1
  const month2Year = viewMonth === 11 ? viewYear + 1 : viewYear;
  const month2Month = viewMonth === 11 ? 0 : viewMonth + 1;

  const month1Grid = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const month2Grid = useMemo(() => getMonthGrid(month2Year, month2Month), [month2Year, month2Month]);

  // Day click handler
  const handleDayClick = (dateStr: string) => {
    setWarningMsg(null);
    if (selectingStep === "start") {
      setRangeStart(dateStr);
      setRangeEnd(dateStr);
      setSelectingStep("end");
    } else {
      let finalStart = rangeStart;
      let finalEnd = dateStr;
      if (dateStr < rangeStart) {
        finalStart = dateStr;
        finalEnd = rangeStart;
      }

      // Check max 3-month range (92 days)
      const diffMs = parseIsoDate(finalEnd).getTime() - parseIsoDate(finalStart).getTime();
      const diffDays = Math.round(diffMs / 86400000);
      if (diffDays > 92) {
        setWarningMsg("Date range is capped at 3 months (92 days). Please select a shorter interval.");
        return;
      }

      setRangeStart(finalStart);
      setRangeEnd(finalEnd);
      setSelectingStep("start");
    }
  };

  // Preset shortcuts
  const applyPreset = (preset: "yesterday" | "today" | "tomorrow" | "this_week" | "next_week") => {
    setWarningMsg(null);
    const now = new Date();
    const todayStr = toIsoDate(now);

    if (preset === "today") {
      setRangeStart(todayStr);
      setRangeEnd(todayStr);
      onApply({ startDate: todayStr, endDate: todayStr, label: "Today" });
      onClose();
    } else if (preset === "yesterday") {
      const yest = new Date(now);
      yest.setDate(yest.getDate() - 1);
      const yestStr = toIsoDate(yest);
      setRangeStart(yestStr);
      setRangeEnd(yestStr);
      onApply({ startDate: yestStr, endDate: yestStr, label: "Yesterday" });
      onClose();
    } else if (preset === "tomorrow") {
      const tom = new Date(now);
      tom.setDate(tom.getDate() + 1);
      const tomStr = toIsoDate(tom);
      setRangeStart(tomStr);
      setRangeEnd(tomStr);
      onApply({ startDate: tomStr, endDate: tomStr, label: "Tomorrow" });
      onClose();
    } else if (preset === "this_week") {
      const day = now.getDay();
      const diffToMon = day === 0 ? -6 : 1 - day;
      const mon = new Date(now);
      mon.setDate(now.getDate() + diffToMon);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      const s = toIsoDate(mon);
      const e = toIsoDate(sun);
      setRangeStart(s);
      setRangeEnd(e);
      onApply({ startDate: s, endDate: e, label: "This Week" });
      onClose();
    } else if (preset === "next_week") {
      const day = now.getDay();
      const diffToMon = (day === 0 ? -6 : 1 - day) + 7;
      const mon = new Date(now);
      mon.setDate(now.getDate() + diffToMon);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      const s = toIsoDate(mon);
      const e = toIsoDate(sun);
      setRangeStart(s);
      setRangeEnd(e);
      onApply({ startDate: s, endDate: e, label: "Next Week" });
      onClose();
    }
  };

  const handleApply = () => {
    let s = rangeStart;
    let e = rangeEnd;
    if (e < s) {
      const tmp = s;
      s = e;
      e = tmp;
    }
    const diffMs = parseIsoDate(e).getTime() - parseIsoDate(s).getTime();
    const diffDays = Math.round(diffMs / 86400000);
    if (diffDays > 92) {
      setWarningMsg("Date range exceeds the maximum limit of 3 months (92 days).");
      return;
    }

    onApply({ startDate: s, endDate: e });
    onClose();
  };

  // Range calculation display
  const totalDaysSelected = useMemo(() => {
    if (!rangeStart || !rangeEnd) return 1;
    const diffMs = Math.abs(parseIsoDate(rangeEnd).getTime() - parseIsoDate(rangeStart).getTime());
    return Math.round(diffMs / 86400000) + 1;
  }, [rangeStart, rangeEnd]);

  if (!isOpen) return null;

  // Active range bound check helper
  const isInRange = (d: string) => {
    const effectiveEnd = selectingStep === "end" && hoverDate ? hoverDate : rangeEnd;
    const min = rangeStart < effectiveEnd ? rangeStart : effectiveEnd;
    const max = rangeStart < effectiveEnd ? effectiveEnd : rangeStart;
    return d >= min && d <= max;
  };

  const isRangeStart = (d: string) => d === rangeStart;
  const isRangeEnd = (d: string) => {
    const effectiveEnd = selectingStep === "end" && hoverDate ? hoverDate : rangeEnd;
    return d === effectiveEnd;
  };

  const todayStr = toIsoDate(new Date());

  // Render month calendar grid
  const renderMonthSection = (year: number, month: number, grid: ReturnType<typeof getMonthGrid>) => {
    return (
      <div className="dfx-cal-modal-month-box">
        <div className="dfx-cal-modal-month-header">
          <span className="dfx-cal-modal-month-title">
            {MONTH_NAMES[month]} {year}
          </span>
        </div>

        <div className="dfx-cal-modal-weekdays-row">
          {WEEKDAY_NAMES.map((name) => (
            <div key={name} className="dfx-cal-modal-weekday-cell">
              {name}
            </div>
          ))}
        </div>

        <div className="dfx-cal-modal-days-grid">
          {grid.map((cell) => {
            const inRange = isInRange(cell.dateStr);
            const isStart = isRangeStart(cell.dateStr);
            const isEnd = isRangeEnd(cell.dateStr);
            const isToday = cell.dateStr === todayStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                disabled={!cell.isCurrentMonth}
                onClick={() => handleDayClick(cell.dateStr)}
                onMouseEnter={() => {
                  if (selectingStep === "end") setHoverDate(cell.dateStr);
                }}
                className={`dfx-cal-day-cell ${
                  !cell.isCurrentMonth ? "disabled-month" : ""
                } ${isStart ? "range-start" : ""} ${isEnd ? "range-end" : ""} ${
                  inRange ? "in-range" : ""
                } ${isToday ? "today-cell" : ""}`}
              >
                <span>{cell.dayNum}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="dfx-cal-modal-backdrop" onClick={onClose}>
      <div
        className="dfx-cal-modal-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cal-modal-title"
      >
        {/* Header */}
        <div className="dfx-cal-modal-header">
          <div className="dfx-cal-modal-header-left">
            <div className="dfx-cal-modal-icon-badge">
              <CalendarIcon size={18} />
            </div>
            <div>
              <h3 id="cal-modal-title" className="dfx-cal-modal-title">
                Advanced Date Range Picker
              </h3>
              <p className="dfx-cal-modal-subtitle">
                Select custom range (up to 3 months) or choose a preset
              </p>
            </div>
          </div>
          <button
            type="button"
            className="dfx-cal-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Shortcuts Presets Bar */}
        <div className="dfx-cal-modal-presets-bar">
          <span className="dfx-cal-modal-presets-label">Shortcuts:</span>
          <div className="dfx-cal-modal-presets-list">
            <button
              type="button"
              className="dfx-cal-preset-btn"
              onClick={() => applyPreset("yesterday")}
            >
              Yesterday
            </button>
            <button
              type="button"
              className="dfx-cal-preset-btn"
              onClick={() => applyPreset("today")}
            >
              Today
            </button>
            <button
              type="button"
              className="dfx-cal-preset-btn"
              onClick={() => applyPreset("tomorrow")}
            >
              Tomorrow
            </button>
            <button
              type="button"
              className="dfx-cal-preset-btn"
              onClick={() => applyPreset("this_week")}
            >
              This Week
            </button>
            <button
              type="button"
              className="dfx-cal-preset-btn"
              onClick={() => applyPreset("next_week")}
            >
              Next Week
            </button>
          </div>
        </div>

        {/* Year & Month Selector & Nav */}
        <div className="dfx-cal-modal-nav-row">
          <div className="dfx-cal-modal-nav-selectors">
            <select
              className="dfx-cal-nav-select"
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <select
              className="dfx-cal-nav-select"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="dfx-cal-modal-arrows">
            <button
              type="button"
              className="dfx-cal-arrow-btn"
              onClick={handlePrevMonth}
              title="Previous Month"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="dfx-cal-arrow-btn"
              onClick={handleNextMonth}
              title="Next Month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Dual Month View */}
        <div className="dfx-cal-modal-calendars-grid">
          {renderMonthSection(viewYear, viewMonth, month1Grid)}
          {renderMonthSection(month2Year, month2Month, month2Grid)}
        </div>

        {/* Warning Notification if Exceeds 3 months */}
        {warningMsg && (
          <div className="dfx-cal-modal-warning">
            <AlertCircle size={15} />
            <span>{warningMsg}</span>
          </div>
        )}

        {/* Footer with Selected Range & Action Buttons */}
        <div className="dfx-cal-modal-footer">
          <div className="dfx-cal-modal-selected-summary">
            <div className="dfx-cal-summary-dates">
              <span className="dfx-cal-summary-label">Selected Range:</span>
              <strong className="dfx-cal-summary-val">
                {rangeStart} → {rangeEnd}
              </strong>
              <span className="dfx-cal-summary-days">({totalDaysSelected} days)</span>
            </div>
          </div>

          <div className="dfx-cal-modal-actions">
            <button
              type="button"
              className="dfx-cal-btn-cancel"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="dfx-cal-btn-apply"
              onClick={handleApply}
            >
              <Check size={14} /> Apply Range
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
