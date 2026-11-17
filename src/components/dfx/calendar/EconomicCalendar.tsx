import { useState, useEffect, useMemo, useCallback, useRef, Fragment, type ChangeEvent } from "react";
import {
  Calendar as CalendarIcon,
  Search,
  RefreshCw,
  Globe,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  ArrowUpDown,
  Volume2,
  VolumeX,
  Flame,
  Activity,
  X,
  Zap,
} from "lucide-react";
import type { CurrencyCode, ImpactLevel, DateHorizon, StatusFilter, EconomicEvent } from "./types";
import {
  CURRENCY_FLAGS,
  COMMON_TIMEZONES,
  fetchEconomicEvents,
  formatTimeInTz,
  formatDateInTz,
  getCurrentInTz,
  computeCountdown,
  getActiveMarketSessions,
  playChimeSound,
} from "./data";
import { AdvancedDatePickerModal } from "./AdvancedDatePickerModal";
import { toast } from "sonner";
import "./calendar.css";

const CURRENCIES: CurrencyCode[] = ["ALL", "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD"];

export function EconomicCalendar() {
  const [mounted, setMounted] = useState(false);
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedTimestamp, setLastSyncedTimestamp] = useState<number>(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const chimeTrackerRef = useRef<Set<string>>(new Set());

  // Filters & State
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("ALL");
  const [selectedImpact, setSelectedImpact] = useState<ImpactLevel>("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [dateHorizon, setDateHorizon] = useState<DateHorizon>("today");
  const [searchQuery, setSearchQuery] = useState("");
  const [timezone, setTimezone] = useState("local");

  // Date Range Picker Modal state
  const [isRangeModalOpen, setIsRangeModalOpen] = useState(false);
  const [customRange, setCustomRange] = useState<{ startDate: string; endDate: string }>({
    startDate: new Date().toISOString().split("T")[0]!,
    endDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0]!,
  });

  // Sorting
  const [sortField, setSortField] = useState<"datetimeUtc" | "currency" | "impact">("datetimeUtc");
  const [sortAsc, setSortAsc] = useState(true);

  // Expanded Event Details
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // 1-Second Master Ticker for Clock, Live Sync Timestamp, & Countdowns
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    setMounted(true);
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch / Sync Data
  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      const res = await fetchEconomicEvents();
      setEvents(res.events);
      setLastSyncedTimestamp(res.lastSyncedTimestamp);
      if (isManual) toast.success("Economic Calendar synchronized live");
    } catch {
      if (isManual) toast.error("Could not reach economic feed. Using offline data.");
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Scheduled Real-Time Background Polling (Every 30 seconds)
  useEffect(() => {
    const pollInterval = setInterval(() => {
      loadData(false);
    }, 30000);
    return () => clearInterval(pollInterval);
  }, [loadData]);

  // Tab Focus / Visibility Change Re-synchronization
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const elapsed = Date.now() - lastSyncedTimestamp;
        if (elapsed > 20000) {
          loadData(false);
        }
      }
    };
    window.addEventListener("focus", handleVisibilityChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("focus", handleVisibilityChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [lastSyncedTimestamp, loadData]);

  // Current representations in selected timezone (Auto flips at midnight!)
  const currentTzInfo = useMemo(() => {
    return getCurrentInTz(now, timezone);
  }, [now, timezone]);

  const yesterdayTzDateStr = useMemo(() => {
    return getCurrentInTz(now - 86400000, timezone).dateStr;
  }, [now, timezone]);

  const tomorrowTzDateStr = useMemo(() => {
    return getCurrentInTz(now + 86400000, timezone).dateStr;
  }, [now, timezone]);

  const weekBounds = useMemo(() => {
    const nowD = new Date(now);
    const dayOfWeek = nowD.getUTCDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const thisMonStr = getCurrentInTz(now + diffToMon * 86400000, timezone).dateStr;
    const thisSunStr = getCurrentInTz(now + (diffToMon + 6) * 86400000, timezone).dateStr;

    const nextMonStr = getCurrentInTz(now + (diffToMon + 7) * 86400000, timezone).dateStr;
    const nextSunStr = getCurrentInTz(now + (diffToMon + 13) * 86400000, timezone).dateStr;

    return { thisMonStr, thisSunStr, nextMonStr, nextSunStr };
  }, [now, timezone]);

  // Active Market Sessions (London, New York, Tokyo, Sydney)
  const marketSessions = useMemo(() => {
    return getActiveMarketSessions(now);
  }, [now]);

  // Live Sync Elapsed Seconds
  const syncElapsedSec = Math.max(0, Math.floor((now - lastSyncedTimestamp) / 1000));
  const syncStatusText = useMemo(() => {
    if (isRefreshing) return "Syncing...";
    if (syncElapsedSec < 5) return "Synced just now";
    if (syncElapsedSec < 60) return `Synced ${syncElapsedSec}s ago`;
    const mins = Math.floor(syncElapsedSec / 60);
    return `Synced ${mins}m ago`;
  }, [syncElapsedSec, isRefreshing]);

  // Sound Notification trigger when high-impact event reaches 0 seconds
  useEffect(() => {
    if (!soundEnabled || !mounted) return;
    events.forEach((ev: EconomicEvent) => {
      if (ev.impact === "High") {
        const diffMs = new Date(ev.datetimeUtc).getTime() - now;
        if (diffMs <= 1000 && diffMs >= -2000 && !chimeTrackerRef.current.has(ev.id)) {
          chimeTrackerRef.current.add(ev.id);
          playChimeSound();
          toast.info(`🔔 High Impact Release: ${ev.title} (${ev.currency})`, {
            duration: 6000,
          });
        }
      }
    });
  }, [now, soundEnabled, mounted, events]);

  // Filtered & Sorted Events
  const filteredEvents = useMemo(() => {
    let result = [...events];

    // Currency Filter
    if (selectedCurrency !== "ALL") {
      result = result.filter((e: EconomicEvent) => e.currency === selectedCurrency);
    }

    // Impact Filter
    if (selectedImpact !== "All") {
      result = result.filter((e: EconomicEvent) => e.impact === selectedImpact);
    }

    // Status Filter (Upcoming vs Released)
    if (statusFilter === "Upcoming") {
      result = result.filter((e: EconomicEvent) => {
        const diffMs = new Date(e.datetimeUtc).getTime() - now;
        return diffMs >= -60000 || e.actual === null;
      });
    } else if (statusFilter === "Released") {
      result = result.filter((e: EconomicEvent) => {
        const diffMs = new Date(e.datetimeUtc).getTime() - now;
        return diffMs < -60000 || e.actual !== null;
      });
    }

    // Date Horizon Filter (Using accurate date in the selected timezone)
    if (dateHorizon === "yesterday") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate === yesterdayTzDateStr;
      });
    } else if (dateHorizon === "today") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate === currentTzInfo.dateStr;
      });
    } else if (dateHorizon === "tomorrow") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate === tomorrowTzDateStr;
      });
    } else if (dateHorizon === "this_week") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate >= weekBounds.thisMonStr && evDate <= weekBounds.thisSunStr;
      });
    } else if (dateHorizon === "next_week") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate >= weekBounds.nextMonStr && evDate <= weekBounds.nextSunStr;
      });
    } else if (dateHorizon === "custom") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate >= customRange.startDate && evDate <= customRange.endDate;
      });
    } else if (dateHorizon === "previous") {
      result = result.filter((e: EconomicEvent) => {
        const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
        return evDate < currentTzInfo.dateStr;
      });
    }

    // Search Query Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (e: EconomicEvent) =>
          e.title.toLowerCase().includes(q) ||
          e.currency.toLowerCase().includes(q) ||
          e.country.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q)
      );
    }

    // Sorting
    result.sort((a: EconomicEvent, b: EconomicEvent) => {
      let comparison = 0;
      if (sortField === "datetimeUtc") {
        comparison = new Date(a.datetimeUtc).getTime() - new Date(b.datetimeUtc).getTime();
      } else if (sortField === "currency") {
        comparison = a.currency.localeCompare(b.currency);
      } else if (sortField === "impact") {
        const rank: Record<string, number> = { High: 3, Medium: 2, Low: 1 };
        comparison = (rank[b.impact] ?? 0) - (rank[a.impact] ?? 0);
      }
      return sortAsc ? comparison : -comparison;
    });

    return result;
  }, [
    events,
    selectedCurrency,
    selectedImpact,
    statusFilter,
    dateHorizon,
    customRange,
    searchQuery,
    sortField,
    sortAsc,
    timezone,
    yesterdayTzDateStr,
    currentTzInfo.dateStr,
    tomorrowTzDateStr,
    weekBounds,
    now,
  ]);

  // Tab Badge Counts
  const tabCounts = useMemo(() => {
    let yesterdayCount = 0;
    let todayCount = 0;
    let tomorrowCount = 0;
    let thisWeekCount = 0;
    let nextWeekCount = 0;
    let customCount = 0;
    let previousCount = 0;

    events.forEach((e: EconomicEvent) => {
      const evDate = formatDateInTz(e.datetimeUtc, timezone).dateStr;
      if (evDate === yesterdayTzDateStr) yesterdayCount++;
      if (evDate === currentTzInfo.dateStr) todayCount++;
      if (evDate === tomorrowTzDateStr) tomorrowCount++;
      if (evDate >= weekBounds.thisMonStr && evDate <= weekBounds.thisSunStr) thisWeekCount++;
      if (evDate >= weekBounds.nextMonStr && evDate <= weekBounds.nextSunStr) nextWeekCount++;
      if (evDate >= customRange.startDate && evDate <= customRange.endDate) customCount++;
      if (evDate < currentTzInfo.dateStr) previousCount++;
    });

    return {
      yesterday: yesterdayCount,
      today: todayCount,
      tomorrow: tomorrowCount,
      thisWeek: thisWeekCount,
      nextWeek: nextWeekCount,
      custom: customCount,
      previous: previousCount,
      all: events.length,
    };
  }, [events, timezone, yesterdayTzDateStr, currentTzInfo.dateStr, tomorrowTzDateStr, weekBounds, customRange]);

  // Next Major Upcoming High-Impact Event
  const nextMajorEvent = useMemo(() => {
    const upcomingHigh = events
      .filter((e: EconomicEvent) => e.impact === "High" && new Date(e.datetimeUtc).getTime() > now)
      .sort((a: EconomicEvent, b: EconomicEvent) => new Date(a.datetimeUtc).getTime() - new Date(b.datetimeUtc).getTime());
    return upcomingHigh[0] ?? null;
  }, [events, now]);

  // Next Major Countdown
  const nextMajorCountdown = useMemo(() => {
    if (!nextMajorEvent) return null;
    return computeCountdown(nextMajorEvent.datetimeUtc, now);
  }, [nextMajorEvent, now]);

  const toggleSort = (field: "datetimeUtc" | "currency" | "impact") => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleSoundToggle = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    if (nextState) {
      playChimeSound();
      toast.success("Sound alerts enabled! Testing audio chime...", { duration: 3000 });
    } else {
      toast.info("Sound alerts muted");
    }
  };

  return (
    <div className="dfx-cal-page">
      {/* ========================================================
          1. TOP HEADER & REAL-TIME CONTROLS BAR
          ======================================================== */}
      <header className="dfx-cal-header-bar">
        <div className="dfx-cal-header-title-box">
          <div className="dfx-cal-title-row">
            <h1 className="dfx-cal-title">Economic Calendar</h1>
            <div className="dfx-cal-session-chip">
              <CalendarIcon size={13} />
              <span>Session: {currentTzInfo.fullDate}</span>
            </div>
          </div>
          <p className="dfx-cal-subtitle">
            Track high-impact macroeconomic events, interest rate decisions, and global economic data in real time.
          </p>
        </div>

        {/* Right Action Controls: Live Clock, Sync Badge, Refresh, Sound */}
        <div className="dfx-cal-header-actions">
          {/* Live Digital Clock */}
          <div className="dfx-cal-live-clock" title={`Current time in ${currentTzInfo.tzLabel}`}>
            <Clock size={14} className="dfx-cal-clock-icon" />
            <span className="dfx-cal-clock-time">{currentTzInfo.timeStr}</span>
            <span className="dfx-cal-clock-tz">{currentTzInfo.tzLabel}</span>
          </div>

          {/* Live Sync Status */}
          <div className="dfx-cal-sync-pill" title="Automatic real-time background sync">
            <div className={`dfx-cal-pulse-dot ${isRefreshing ? "syncing" : ""}`} />
            <span>{syncStatusText}</span>
          </div>

          {/* Manual Refresh Button */}
          <button
            type="button"
            className="dfx-cal-btn-icon"
            onClick={() => loadData(true)}
            title="Refresh Economic Data Now"
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? "animate-spin text-cyan" : ""} />
          </button>

          {/* Sound Alert Toggle */}
          <button
            type="button"
            className={`dfx-cal-btn-icon ${soundEnabled ? "active" : ""}`}
            onClick={handleSoundToggle}
            title={soundEnabled ? "Mute audio alerts" : "Enable sound alerts for high-impact releases"}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
      </header>

      {/* ========================================================
          2. LARGE CALENDAR HEADING & LIVE SESSION STRIP (RyzeLog Style)
          ======================================================== */}
      <section className="dfx-cal-session-banner">
        <div className="dfx-cal-session-banner-left">
          <div className="dfx-cal-session-tag">
            <Activity size={12} className="dfx-pulse-icon" />
            <span>LIVE MARKET SESSION</span>
          </div>
          <h2 className="dfx-cal-session-date-display">
            {dateHorizon === "yesterday"
              ? "Yesterday's Economic Releases"
              : dateHorizon === "today"
              ? currentTzInfo.fullDate
              : dateHorizon === "tomorrow"
              ? "Tomorrow's Schedule"
              : dateHorizon === "this_week"
              ? "This Week's Economic Horizon"
              : dateHorizon === "next_week"
              ? "Next Week's Macro Outlook"
              : dateHorizon === "custom"
              ? `Custom Range: ${customRange.startDate} to ${customRange.endDate}`
              : dateHorizon === "previous"
              ? "Historical / Completed Releases"
              : "All Economic Events"}
          </h2>
          <div className="dfx-cal-market-status">
            <span className="dfx-cal-status-label">Active Sessions:</span>
            <span className="dfx-cal-status-value">{marketSessions.sessionLabel}</span>
          </div>
        </div>

        {/* Quick Highlights / Stats Strip */}
        <div className="dfx-cal-session-banner-right">
          <div className="dfx-cal-banner-stat">
            <span className="dfx-cal-banner-stat-label">Events In View</span>
            <span className="dfx-cal-banner-stat-value">{loading ? "—" : filteredEvents.length}</span>
          </div>
          <div className="dfx-cal-banner-stat high-impact">
            <span className="dfx-cal-banner-stat-label">High Impact</span>
            <span className="dfx-cal-banner-stat-value">
              <Flame size={14} />
              {loading ? "—" : filteredEvents.filter((e: EconomicEvent) => e.impact === "High").length}
            </span>
          </div>
          {nextMajorEvent && nextMajorCountdown && (
            <div className="dfx-cal-banner-stat next-major">
              <span className="dfx-cal-banner-stat-label">Next Major Event</span>
              <div className="dfx-cal-banner-next-box">
                <span className="dfx-cal-banner-next-title">
                  {nextMajorEvent.flag} {nextMajorEvent.title}
                </span>
                <span className="dfx-cal-banner-next-cd">{nextMajorCountdown.label}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ========================================================
          3. NAVIGATION TABS & SEARCH BAR
          ======================================================== */}
      <section className="dfx-cal-controls-card">
        {/* Row 1: Time Horizon Tabs + Search Input */}
        <div className="dfx-cal-tabs-search-row">
          <div className="dfx-cal-horizon-tabs">
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "yesterday" ? "active" : ""}`}
              onClick={() => setDateHorizon("yesterday")}
            >
              <span>Yesterday</span>
              <span className="dfx-cal-tab-count">{tabCounts.yesterday}</span>
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "today" ? "active" : ""}`}
              onClick={() => setDateHorizon("today")}
            >
              <span>Today</span>
              <span className="dfx-cal-tab-count">{tabCounts.today}</span>
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "tomorrow" ? "active" : ""}`}
              onClick={() => setDateHorizon("tomorrow")}
            >
              <span>Tomorrow</span>
              <span className="dfx-cal-tab-count">{tabCounts.tomorrow}</span>
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "this_week" ? "active" : ""}`}
              onClick={() => setDateHorizon("this_week")}
            >
              <span>This Week</span>
              <span className="dfx-cal-tab-count">{tabCounts.thisWeek}</span>
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "next_week" ? "active" : ""}`}
              onClick={() => setDateHorizon("next_week")}
            >
              <span>Next Week</span>
              <span className="dfx-cal-tab-count">{tabCounts.nextWeek}</span>
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "custom" ? "active" : ""}`}
              onClick={() => {
                setDateHorizon("custom");
                setIsRangeModalOpen(true);
              }}
            >
              <span>Custom Range</span>
              {dateHorizon === "custom" && <span className="dfx-cal-tab-count">{tabCounts.custom}</span>}
            </button>
            <button
              type="button"
              className={`dfx-cal-btn-icon ${isRangeModalOpen || dateHorizon === "custom" ? "active" : ""}`}
              onClick={() => setIsRangeModalOpen(true)}
              title="Open Advanced Date Range Picker"
              style={{
                marginLeft: 2,
                borderRadius: 8,
                height: 33,
                width: 36,
                background: dateHorizon === "custom" ? "linear-gradient(110deg, #FF5A00 0%, #FF006E 100%)" : undefined,
                color: dateHorizon === "custom" ? "#FFFFFF" : undefined,
              }}
            >
              <CalendarIcon size={15} />
            </button>
          </div>

          {/* Search Box with Clear Button */}
          <div className="dfx-cal-search-wrap">
            <Search size={15} className="dfx-cal-search-icon" />
            <input
              type="text"
              className="dfx-cal-search-input"
              placeholder="Search event, currency, CPI, NFP..."
              value={searchQuery}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="dfx-cal-search-clear"
                onClick={() => setSearchQuery("")}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Currency Filter Pills */}
        <div className="dfx-cal-filters-row">
          <div className="dfx-cal-filter-block">
            <span className="dfx-cal-filter-label">Currencies:</span>
            <div className="dfx-cal-currency-pills">
              {CURRENCIES.map((cur: CurrencyCode) => (
                <button
                  key={cur}
                  type="button"
                  className={`dfx-cal-cur-btn ${selectedCurrency === cur ? "active" : ""}`}
                  onClick={() => setSelectedCurrency(cur)}
                >
                  <span className="dfx-cal-cur-flag">{CURRENCY_FLAGS[cur] || "🌐"}</span>
                  <span className="dfx-cal-cur-name">{cur}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Row 3: Impact Pills, Status Filter & Timezone Selector */}
        <div className="dfx-cal-filters-row sub-row">
          {/* Impact Filter */}
          <div className="dfx-cal-filter-block">
            <span className="dfx-cal-filter-label">Impact:</span>
            <div className="dfx-cal-impact-pills">
              <button
                type="button"
                className={`dfx-cal-impact-btn ${selectedImpact === "All" ? "active" : ""}`}
                onClick={() => setSelectedImpact("All")}
              >
                All
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn high ${selectedImpact === "High" ? "active" : ""}`}
                onClick={() => setSelectedImpact("High")}
              >
                <span className="dfx-cal-impact-dot high" />
                <span>High Impact</span>
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn medium ${selectedImpact === "Medium" ? "active" : ""}`}
                onClick={() => setSelectedImpact("Medium")}
              >
                <span className="dfx-cal-impact-dot medium" />
                <span>Medium</span>
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn low ${selectedImpact === "Low" ? "active" : ""}`}
                onClick={() => setSelectedImpact("Low")}
              >
                <span className="dfx-cal-impact-dot low" />
                <span>Low</span>
              </button>
            </div>
          </div>

          {/* Status Filter */}
          <div className="dfx-cal-filter-block">
            <span className="dfx-cal-filter-label">Status:</span>
            <div className="dfx-cal-impact-pills">
              <button
                type="button"
                className={`dfx-cal-impact-btn ${statusFilter === "All" ? "active" : ""}`}
                onClick={() => setStatusFilter("All")}
              >
                All
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn ${statusFilter === "Upcoming" ? "active" : ""}`}
                onClick={() => setStatusFilter("Upcoming")}
              >
                Upcoming
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn ${statusFilter === "Released" ? "active" : ""}`}
                onClick={() => setStatusFilter("Released")}
              >
                Released
              </button>
            </div>
          </div>

          {/* Timezone Selector Dropdown */}
          <div className="dfx-cal-tz-block">
            <span className="dfx-cal-filter-label">
              <Globe size={13} /> Timezone:
            </span>
            <div className="dfx-cal-select-wrap">
              <select
                className="dfx-cal-tz-select"
                value={timezone}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => setTimezone(e.target.value)}
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {tz.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={13} className="dfx-cal-select-arrow" />
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          4. FULL-WIDTH ECONOMIC EVENTS TABLE (9 COLUMNS)
          ======================================================== */}
      <section className="dfx-cal-table-card">
        <div className="dfx-cal-table-scroll">
          <table className="dfx-cal-table">
            <thead>
              <tr>
                {/* 1. Date */}
                <th className="sortable col-date" onClick={() => toggleSort("datetimeUtc")}>
                  <div className="th-flex">
                    <span>Date</span>
                    <ArrowUpDown size={12} />
                  </div>
                </th>

                {/* 2. Time */}
                <th className="col-time">Time ({currentTzInfo.tzLabel})</th>

                {/* 3. Time Left (Live Ticking Countdown) */}
                <th className="col-countdown">Time Left</th>

                {/* 4. Currency */}
                <th className="sortable col-currency" onClick={() => toggleSort("currency")}>
                  <div className="th-flex">
                    <span>Currency</span>
                    <ArrowUpDown size={12} />
                  </div>
                </th>

                {/* 5. Event Name */}
                <th className="col-event">Event Name</th>

                {/* 6. Impact */}
                <th className="sortable col-impact" onClick={() => toggleSort("impact")}>
                  <div className="th-flex">
                    <span>Impact</span>
                    <ArrowUpDown size={12} />
                  </div>
                </th>

                {/* 7. Previous */}
                <th className="col-num">Previous</th>

                {/* 8. Consensus / Forecast */}
                <th className="col-num">Consensus / Forecast</th>

                {/* 9. Actual */}
                <th className="col-actual">Actual</th>
              </tr>
            </thead>

            <tbody>
              {loading && events.length === 0 ? (
                <tr>
                  <td colSpan={9} className="dfx-cal-empty-cell">
                    <div className="dfx-cal-empty-state">
                      <RefreshCw size={28} className="animate-spin text-cyan" />
                      <h4 className="dfx-cal-empty-title">Loading live economic schedule...</h4>
                      <p className="dfx-cal-empty-desc">Synchronizing high-impact macroeconomic data and release feeds.</p>
                    </div>
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="dfx-cal-empty-cell">
                    <div className="dfx-cal-empty-state">
                      <AlertTriangle size={32} className="dfx-cal-empty-icon" />
                      <h4 className="dfx-cal-empty-title">No economic events match your filters</h4>
                      <p className="dfx-cal-empty-desc">
                        Try resetting your currency or impact selections to view upcoming global releases.
                      </p>
                      <button
                        type="button"
                        className="dfx-cal-reset-btn"
                        onClick={() => {
                          setSelectedCurrency("ALL");
                          setSelectedImpact("All");
                          setDateHorizon("all");
                          setSearchQuery("");
                        }}
                      >
                        Reset All Filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev: EconomicEvent) => {
                  const countdown = computeCountdown(ev.datetimeUtc, now);
                  const isExpanded = expandedId === ev.id;
                  const displayTime = formatTimeInTz(ev.datetimeUtc, timezone);
                  const { shortDate } = formatDateInTz(ev.datetimeUtc, timezone);

                  return (
                    <Fragment key={ev.id}>
                      <tr
                        className={`dfx-cal-table-row ${isExpanded ? "expanded" : ""} ${countdown.status === "live" ? "row-live" : ""}`}
                        onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                      >
                        {/* 1. Date */}
                        <td className="dfx-cal-cell-date">
                          <span>{shortDate}</span>
                        </td>

                        {/* 2. Time */}
                        <td className="dfx-cal-cell-time">{displayTime}</td>

                        {/* 3. Time Left */}
                        <td className="dfx-cal-cell-countdown">
                          <span className={`dfx-cal-cd-pill ${countdown.status}`}>
                            {countdown.status === "live" && <span className="dfx-live-beacon" />}
                            <Clock size={11} />
                            <span>{countdown.label}</span>
                          </span>
                        </td>

                        {/* 4. Currency */}
                        <td className="dfx-cal-cell-currency">
                          <div className="dfx-cal-cur-badge">
                            <span className="dfx-cal-flag">{ev.flag}</span>
                            <span className="dfx-cal-code">{ev.currency}</span>
                          </div>
                        </td>

                        {/* 5. Event Name */}
                        <td className="dfx-cal-cell-name">
                          <div className="dfx-cal-name-flex">
                            <span className="dfx-cal-name-text">{ev.title}</span>
                            <span className="dfx-cal-expand-icon">
                              {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </span>
                          </div>
                        </td>

                        {/* 6. Impact */}
                        <td className="dfx-cal-cell-impact">
                          <span
                            className={`dfx-cal-impact-tag ${
                              ev.impact === "High" ? "high" : ev.impact === "Medium" ? "medium" : "low"
                            }`}
                          >
                            <span className="tag-dot" />
                            {ev.impact}
                          </span>
                        </td>

                        {/* 7. Previous */}
                        <td className="dfx-cal-cell-prev">{ev.previous}</td>

                        {/* 8. Consensus / Forecast */}
                        <td className="dfx-cal-cell-fore">{ev.forecast}</td>

                        {/* 9. Actual */}
                        <td className="dfx-cal-cell-act">
                          {ev.actual ? (
                            <span
                              className={`dfx-cal-actual-badge ${
                                ev.surprise === "positive"
                                  ? "pos"
                                  : ev.surprise === "negative"
                                  ? "neg"
                                  : "neutral"
                              }`}
                            >
                              {ev.actual}
                            </span>
                          ) : (
                            <span className="dfx-cal-pending-dot" title="Pending release">
                              —
                            </span>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Details Accordion */}
                      {isExpanded && (
                        <tr className="dfx-cal-details-row">
                          <td colSpan={9}>
                            <div className="dfx-cal-expanded-content">
                              <div className="dfx-cal-details-grid">
                                {/* Left Box: Fundamental Rationale */}
                                <div className="dfx-cal-detail-card">
                                  <h4 className="dfx-cal-detail-heading">
                                    <Zap size={14} className="text-cyan" />
                                    Economic Context & Institutional Rationale
                                  </h4>
                                  <p className="dfx-cal-detail-p">{ev.description}</p>

                                  <h5 className="dfx-cal-detail-subheading">Why Forex Traders Watch This:</h5>
                                  <p className="dfx-cal-detail-p">{ev.whyItMatters}</p>

                                  {/* Metric Summary Comparison */}
                                  <div className="dfx-cal-metrics-row">
                                    <div className="dfx-cal-metric-box">
                                      <span className="metric-lbl">Previous</span>
                                      <span className="metric-val">{ev.previous}</span>
                                    </div>
                                    <div className="dfx-cal-metric-box">
                                      <span className="metric-lbl">Consensus Forecast</span>
                                      <span className="metric-val">{ev.forecast}</span>
                                    </div>
                                    <div className="dfx-cal-metric-box highlight">
                                      <span className="metric-lbl">Actual Result</span>
                                      <span
                                        className={`metric-val ${
                                          ev.surprise === "positive"
                                            ? "text-pos"
                                            : ev.surprise === "negative"
                                            ? "text-neg"
                                            : ""
                                        }`}
                                      >
                                        {ev.actual || "Pending release"}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Right Box: Retail Community Sentiment (Myfxbook Style) */}
                                {ev.sentiment && (
                                  <div className="dfx-cal-sentiment-card">
                                    <div className="dfx-cal-sentiment-head">
                                      <span className="sentiment-title">
                                        Retail Sentiment ({ev.sentiment.pair})
                                      </span>
                                      <span className="sentiment-vol">
                                        {ev.sentiment.totalPositions} live positions
                                      </span>
                                    </div>

                                    <div className="dfx-cal-sentiment-track">
                                      <div
                                        className="dfx-cal-sentiment-fill long"
                                        style={{ width: `${ev.sentiment.longPct}%` }}
                                      />
                                      <div
                                        className="dfx-cal-sentiment-fill short"
                                        style={{ width: `${ev.sentiment.shortPct}%` }}
                                      />
                                    </div>

                                    <div className="dfx-cal-sentiment-labels">
                                      <span className="lbl-long">Long: {ev.sentiment.longPct}%</span>
                                      <span className="lbl-short">Short: {ev.sentiment.shortPct}%</span>
                                    </div>

                                    <p className="sentiment-hint">
                                      Retail crowd positioning often serves as a contrarian indicator during high-volatility news events.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Advanced Date Range Picker Modal */}
      <AdvancedDatePickerModal
        isOpen={isRangeModalOpen}
        onClose={() => setIsRangeModalOpen(false)}
        startDate={customRange.startDate}
        endDate={customRange.endDate}
        onApply={(range) => {
          setCustomRange({ startDate: range.startDate, endDate: range.endDate });
          if (range.label === "Today") setDateHorizon("today");
          else if (range.label === "Yesterday") setDateHorizon("yesterday");
          else if (range.label === "Tomorrow") setDateHorizon("tomorrow");
          else if (range.label === "This Week") setDateHorizon("this_week");
          else if (range.label === "Next Week") setDateHorizon("next_week");
          else setDateHorizon("custom");
        }}
      />
    </div>
  );
}
