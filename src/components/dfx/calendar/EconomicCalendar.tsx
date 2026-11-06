import React, { useState, useEffect, useMemo, useCallback } from "react";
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
  Filter,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CurrencyCode, ImpactLevel, DateHorizon, EconomicEvent } from "./types";
import {
  CURRENCY_FLAGS,
  COMMON_TIMEZONES,
  fetchEconomicEvents,
  formatTimeInTz,
  computeCountdown,
} from "./data";
import { toast } from "sonner";
import "./calendar.css";

const CURRENCIES: CurrencyCode[] = ["ALL", "CHF", "EUR", "GBP", "USD", "JPY", "AUD", "NZD", "CAD"];

export function EconomicCalendar() {
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState<string>("");
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Filters
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("ALL");
  const [selectedImpact, setSelectedImpact] = useState<ImpactLevel>("All");
  const [dateHorizon, setDateHorizon] = useState<DateHorizon>("this_week");
  const [highImpactOnly, setHighImpactOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [timezone, setTimezone] = useState("local");

  // Sorting
  const [sortField, setSortField] = useState<"datetimeUtc" | "currency" | "impact">("datetimeUtc");
  const [sortAsc, setSortAsc] = useState(true);

  // Expanded Event Details
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Seconds Ticker for Live Countdown and Clock
  const [currentSec, setCurrentSec] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSec(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Events from API with Cache
  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setLoading(true);
    try {
      const res = await fetchEconomicEvents();
      setEvents(res.events);
      setLastSynced(res.lastSynced);
      if (isManual) toast.success("Economic Calendar synchronized");
    } catch {
      toast.error("Failed to update economic data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Today and Tomorrow string references (YYYY-MM-DD)
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0]!, [currentSec]);
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0]!;
  }, [currentSec]);

  // Filtered & Sorted Events
  const filteredEvents = useMemo(() => {
    let result = [...events];

    // Currency Filter
    if (selectedCurrency !== "ALL") {
      result = result.filter((e) => e.currency === selectedCurrency);
    }

    // Impact Filter
    if (highImpactOnly) {
      result = result.filter((e) => e.impact === "High");
    } else if (selectedImpact !== "All") {
      result = result.filter((e) => e.impact === selectedImpact);
    }

    // Date Horizon Filter
    if (dateHorizon === "today") {
      result = result.filter((e) => e.dateStr === todayStr);
    } else if (dateHorizon === "tomorrow") {
      result = result.filter((e) => e.dateStr === tomorrowStr);
    } else if (dateHorizon === "previous") {
      result = result.filter((e) => e.dateStr < todayStr);
    }

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.currency.toLowerCase().includes(q) ||
          e.country.toLowerCase().includes(q),
      );
    }

    // Sorting
    result.sort((a, b) => {
      let comparison = 0;
      if (sortField === "datetimeUtc") {
        comparison = a.datetimeUtc.localeCompare(b.datetimeUtc);
      } else if (sortField === "currency") {
        comparison = a.currency.localeCompare(b.currency);
      } else if (sortField === "impact") {
        const order = { High: 3, Medium: 2, Low: 1 };
        comparison = order[b.impact] - order[a.impact];
      }
      return sortAsc ? comparison : -comparison;
    });

    return result;
  }, [events, selectedCurrency, selectedImpact, highImpactOnly, dateHorizon, searchQuery, sortField, sortAsc, todayStr, tomorrowStr]);

  const toggleSort = (field: "datetimeUtc" | "currency" | "impact") => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const todayFormatted = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="dfx-cal-container">
      {/* 1. Header Row */}
      <div className="dfx-cal-header-wrap">
        <div className="dfx-cal-header-left">
          <div className="dfx-cal-title-row">
            <h1 className="dfx-cal-title">Economic Calendar</h1>
            <div className="dfx-cal-session-chip">
              <CalendarIcon size={13} />
              <span>Session: {todayFormatted}</span>
            </div>
          </div>
          <p className="dfx-cal-desc">
            Focus on the events that can move your sessions and liquidity.
          </p>
        </div>

        <div className="dfx-cal-header-right">
          <div className="dfx-cal-sync-badge">
            <div className="dfx-cal-live-dot" />
            <span>Synced {lastSynced || "Live"}</span>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={() => loadData(true)}
            title="Refresh Economic Calendar"
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            type="button"
            className={`icon-btn ${soundEnabled ? "active" : ""}`}
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              toast.info(soundEnabled ? "Audio alerts disabled" : "Audio alerts enabled for High-Impact news");
            }}
            title={soundEnabled ? "Mute alerts" : "Enable sound notifications for high-impact releases"}
          >
            {soundEnabled ? <Volume2 size={16} style={{ color: "var(--flame-1)" }} /> : <VolumeX size={16} />}
          </button>
        </div>
      </div>

      {/* 2. Event Risk Dashboard Card */}
      <div className="dfx-cal-dashboard-card">
        {/* Top Filter Row: Time Horizon Tabs & Search */}
        <div className="dfx-cal-filters-top">
          <div className="dfx-cal-horizon-tabs">
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "today" ? "active" : ""}`}
              onClick={() => setDateHorizon("today")}
            >
              Today's Events
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "tomorrow" ? "active" : ""}`}
              onClick={() => setDateHorizon("tomorrow")}
            >
              Tomorrow
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "this_week" ? "active" : ""}`}
              onClick={() => setDateHorizon("this_week")}
            >
              This Week
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "previous" ? "active" : ""}`}
              onClick={() => setDateHorizon("previous")}
            >
              Previous
            </button>
            <button
              type="button"
              className={`dfx-cal-tab-btn ${dateHorizon === "all" ? "active" : ""}`}
              onClick={() => setDateHorizon("all")}
            >
              All Events
            </button>
          </div>

          {/* Search Box */}
          <div className="dfx-cal-search-box">
            <Search size={15} className="dfx-cal-search-icon" />
            <input
              type="text"
              className="dfx-cal-search-input"
              placeholder="Search event, currency, CPI, NFP…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Currency Pair Filters */}
        <div className="dfx-cal-filters-mid">
          <div className="dfx-cal-filter-group">
            <span className="dfx-cal-filter-label">Currencies:</span>
            <div className="dfx-cal-cur-pills">
              {CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  className={`dfx-cal-cur-btn ${selectedCurrency === cur ? "active" : ""}`}
                  onClick={() => setSelectedCurrency(cur)}
                >
                  <span>{CURRENCY_FLAGS[cur] || "🌐"}</span>
                  <span>{cur}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Impact Filters, High Impact Toggle & Timezone Selector */}
        <div className="dfx-cal-filters-mid" style={{ paddingTop: 4 }}>
          <div className="dfx-cal-filter-group">
            <span className="dfx-cal-filter-label">Impact:</span>
            <div className="dfx-cal-impact-pills">
              <button
                type="button"
                className={`dfx-cal-impact-btn ${selectedImpact === "All" && !highImpactOnly ? "active" : ""}`}
                onClick={() => {
                  setSelectedImpact("All");
                  setHighImpactOnly(false);
                }}
              >
                All
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn ${selectedImpact === "High" || highImpactOnly ? "active" : ""}`}
                onClick={() => {
                  setSelectedImpact("High");
                  setHighImpactOnly(true);
                }}
              >
                <div className="dfx-cal-dot-high" />
                <span>High Impact</span>
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn ${selectedImpact === "Medium" && !highImpactOnly ? "active" : ""}`}
                onClick={() => {
                  setSelectedImpact("Medium");
                  setHighImpactOnly(false);
                }}
              >
                <div className="dfx-cal-dot-med" />
                <span>Medium</span>
              </button>
              <button
                type="button"
                className={`dfx-cal-impact-btn ${selectedImpact === "Low" && !highImpactOnly ? "active" : ""}`}
                onClick={() => {
                  setSelectedImpact("Low");
                  setHighImpactOnly(false);
                }}
              >
                <div className="dfx-cal-dot-low" />
                <span>Low</span>
              </button>
            </div>
          </div>

          {/* Timezone Selector */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="dfx-cal-filter-label" style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Globe size={13} /> Timezone:
            </span>
            <select
              className="dfx-cal-tz-select"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.id} value={tz.id}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3. Economic Calendar Table (9 Columns Exactly) */}
      <div className="dfx-cal-table-card">
        <div className="dfx-cal-table-scroll">
          <table className="dfx-cal-table">
            <thead>
              <tr>
                <th className="sortable" onClick={() => toggleSort("datetimeUtc")}>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span>Date</span>
                    <ArrowUpDown size={12} />
                  </div>
                </th>
                <th>Time</th>
                <th>Time Left</th>
                <th className="sortable" onClick={() => toggleSort("currency")}>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span>Currency</span>
                    <ArrowUpDown size={12} />
                  </div>
                </th>
                <th>Event Name</th>
                <th className="sortable" onClick={() => toggleSort("impact")}>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span>Impact</span>
                    <ArrowUpDown size={12} />
                  </div>
                </th>
                <th>Previous</th>
                <th>Consensus / Forecast</th>
                <th>Actual</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "48px 20px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                      <AlertTriangle size={28} style={{ color: "var(--warning)", opacity: 0.8 }} />
                      <span style={{ fontSize: 15, fontWeight: 700 }}>No matching economic events</span>
                      <span className="faint" style={{ fontSize: 13 }}>
                        Try broadening your currency or impact filters.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const countdown = computeCountdown(ev.datetimeUtc);
                  const isExpanded = expandedId === ev.id;
                  const displayTime = formatTimeInTz(ev.datetimeUtc, ev.timeUtc, timezone);

                  const evDate = new Date(ev.datetimeUtc);
                  const dateLabel = isNaN(evDate.getTime())
                    ? ev.dateStr
                    : evDate.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

                  return (
                    <React.Fragment key={ev.id}>
                      <tr
                        className={`dfx-cal-row ${isExpanded ? "expanded" : ""}`}
                        onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                      >
                        {/* 1. Date */}
                        <td style={{ fontWeight: 600 }}>{dateLabel}</td>

                        {/* 2. Time */}
                        <td className="dfx-cal-time-cell">{displayTime}</td>

                        {/* 3. Time Left (Live Countdown) */}
                        <td>
                          <span className={`dfx-cal-countdown-pill ${countdown.status}`}>
                            <Clock size={11} />
                            <span>{countdown.label}</span>
                          </span>
                        </td>

                        {/* 4. Currency / Country Flag */}
                        <td>
                          <div className="dfx-cal-currency-cell">
                            <span className="dfx-cal-flag">{ev.flag}</span>
                            <span>{ev.currency}</span>
                          </div>
                        </td>

                        {/* 5. Event Name */}
                        <td>
                          <div className="dfx-cal-event-cell">
                            <span>{ev.title}</span>
                            {isExpanded ? <ChevronUp size={14} style={{ color: "var(--hover-primary)" }} /> : <ChevronDown size={14} style={{ color: "var(--text-3)" }} />}
                          </div>
                        </td>

                        {/* 6. Impact */}
                        <td>
                          <span
                            className={`dfx-cal-impact-badge ${
                              ev.impact === "High" ? "high" : ev.impact === "Medium" ? "medium" : "low"
                            }`}
                          >
                            {ev.impact}
                          </span>
                        </td>

                        {/* 7. Previous */}
                        <td className="dfx-cal-num-cell" style={{ color: "var(--text-2)" }}>
                          {ev.previous}
                        </td>

                        {/* 8. Consensus / Forecast */}
                        <td className="dfx-cal-num-cell" style={{ color: "var(--text-1)" }}>
                          {ev.forecast}
                        </td>

                        {/* 9. Actual */}
                        <td>
                          {ev.actual ? (
                            <span
                              className={`dfx-cal-actual-cell ${
                                ev.surprise === "positive" ? "pos" : ev.surprise === "negative" ? "neg" : ""
                              }`}
                            >
                              {ev.actual}
                            </span>
                          ) : (
                            <span className="faint">—</span>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Details Row */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={9} style={{ padding: 0 }}>
                            <div className="dfx-cal-details-row">
                              <div className="dfx-cal-details-grid">
                                {/* Left: Fundamental Insights */}
                                <div className="dfx-cal-details-box">
                                  <h5>What is this report?</h5>
                                  <p>{ev.description}</p>

                                  <h5>Why Forex traders watch it:</h5>
                                  <p>{ev.whyItMatters}</p>

                                  <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
                                    <div>
                                      <span className="faint" style={{ fontSize: 11 }}>PREVIOUS</span>
                                      <div style={{ fontWeight: 700, fontSize: 14 }}>{ev.previous}</div>
                                    </div>
                                    <div>
                                      <span className="faint" style={{ fontSize: 11 }}>FORECAST</span>
                                      <div style={{ fontWeight: 700, fontSize: 14 }}>{ev.forecast}</div>
                                    </div>
                                    <div>
                                      <span className="faint" style={{ fontSize: 11 }}>ACTUAL RELEASE</span>
                                      <div
                                        style={{
                                          fontWeight: 800,
                                          fontSize: 14,
                                          color:
                                            ev.surprise === "positive"
                                              ? "#16A34A"
                                              : ev.surprise === "negative"
                                                ? "#EF4444"
                                                : "var(--text-1)",
                                        }}
                                      >
                                        {ev.actual || "Pending release"}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Right: Community Sentiment (Myfxbook-style) */}
                                {ev.sentiment && (
                                  <div className="dfx-cal-sentiment-card">
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                      <span style={{ fontSize: 12, fontWeight: 700 }}>
                                        Myfxbook Community Sentiment ({ev.sentiment.pair})
                                      </span>
                                      <span className="faint" style={{ fontSize: 11 }}>
                                        {ev.sentiment.totalPositions} positions
                                      </span>
                                    </div>

                                    <div className="dfx-cal-sentiment-bar-wrap">
                                      <div
                                        className="dfx-cal-sentiment-bar-long"
                                        style={{ width: `${ev.sentiment.longPct}%` }}
                                      />
                                    </div>

                                    <div className="dfx-cal-sentiment-labels">
                                      <span style={{ color: "#16A34A" }}>
                                        Long: {ev.sentiment.longPct}%
                                      </span>
                                      <span style={{ color: "#EF4444" }}>
                                        Short: {ev.sentiment.shortPct}%
                                      </span>
                                    </div>

                                    <p className="faint" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.4 }}>
                                      Institutional positioning indicator derived from live retail trader sentiment on Myfxbook.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

